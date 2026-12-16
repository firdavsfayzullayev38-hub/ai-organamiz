// ================== AI O'rganamiz — umumiy kod (ustoz + o'quvchi) ==================
const LESSON_DAYS = [2, 4, 6]; // JS: 0=Yakshanba -> seshanba, payshanba, shanba
const state = { profile: null, fonts: [], lang: "uz", chart: null, settingsDraft: null };
const PORTAL = document.documentElement.dataset.portal || "teacher"; // teacher | student

// ---------- helpers ----------
const $ = (s, root = document) => root.querySelector(s);
const view = () => $("#view");
const t = (k, vars = {}, fallback) => {
  let s = (I18N[state.lang] || I18N.uz)[k] ?? fallback ?? k;
  for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, b);
  return s;
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const fmtDate = (s) => { const d = parseISO(s.slice(0, 10)); return `${d.getDate()} ${t("months")[d.getMonth()]} ${d.getFullYear()}`; };
const isLesson = (d) => LESSON_DAYS.includes(d.getDay());
const money = (n) => Number(n || 0).toLocaleString("ru-RU").replace(/\u00a0/g, " ") + " " + t("sum");
const monthName = (m) => { const [y, mm] = m.split("-").map(Number); return `${t("months")[mm - 1]} ${y}`; };
const formatCard = (v) => v.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401 && !path.startsWith("/api/auth")) { location.href = "/login?role=" + PORTAL; throw new Error("401"); }
  if (!res.ok) {
    let msg = t("error");
    try { const j = await res.json(); if (typeof j.detail === "string") msg = t("err_" + j.detail.replace(/\W+/g, "_").toLowerCase(), {}, msg); } catch {}
    toast(msg, "bad"); throw new Error(msg);
  }
  return res.json();
}

function toast(msg, kind = "") {
  const el = $("#toast");
  el.textContent = msg;
  el.className = "toast " + kind;
  void el.offsetWidth;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2200);
}

function nextLesson() {
  const d = today();
  for (let i = 0; i < 8; i++) {
    if (isLesson(d)) return { date: new Date(d), days: i };
    d.setDate(d.getDate() + 1);
  }
}

function recentLessonDates(count = 16) {
  const out = [], d = today();
  while (out.length < count) {
    if (isLesson(d)) out.push(iso(d));
    d.setDate(d.getDate() - 1);
  }
  return out;
}

// ---------- icons (chiziqli SVG) ----------
const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  check: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  card: "M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20M6 15h4",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  calendar: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM16 2v4M8 2v4M3 10h18",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  sliders: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  plus: "M12 5v14M5 12h14",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  pulse: "M22 12h-4l-3 9L9 3l-3 9H2",
  wallet: "M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15v14H5a2 2 0 0 1-2-2V5M16 14h.01",
  target: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  x: "M18 6 6 18M6 6l12 12",
  download: "M12 3v12M7 10l5 5 5-5M5 21h14",
  megaphone: "M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  quiz: "M9 11l2 2 4-4M5 4h14v16H5zM9 17h6",
  pin: "M12 17v5M8 3h8l-1 6 3 3H6l3-3z",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  ok: "M20 6 9 17l-5-5",
  lock: "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4",
  key: "M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zM15.5 7.5l3 3L22 7l-3-3",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  star: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z",
  copy: "M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  chevron: "M6 9l6 6 6-6",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  face: "M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10v1M15 10v1M12 10v3h-1M9 16c1.7 1.3 4.3 1.3 6 0",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01",
};
const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

// ---------- jonli neyron tarmoq foni ----------
function startNetwork() {
  const cv = $("#net"), ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W, H, nodes = [];
  const resize = () => {
    W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio;
    cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
    const n = Math.min(70, Math.round((innerWidth * innerHeight) / 22000));
    nodes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - .5) * .25 * devicePixelRatio, vy: (Math.random() - .5) * .25 * devicePixelRatio, r: (Math.random() * 1.6 + .8) * devicePixelRatio }));
  };
  const draw = () => {
    const rgb = getComputedStyle(document.documentElement).getPropertyValue("--net").trim();
    const max = 150 * devicePixelRatio;
    ctx.clearRect(0, 0, W, H);
    for (const p of nodes) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
    }
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < max) {
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - d / max) * .22})`; ctx.lineWidth = devicePixelRatio * .8;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    ctx.fillStyle = `rgba(${rgb}, .55)`;
    for (const p of nodes) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    if (!reduce && !document.hidden) requestAnimationFrame(draw);
  };
  resize(); draw();
  addEventListener("resize", () => { resize(); if (reduce) draw(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !reduce) draw(); });
  startNetwork.redraw = () => { if (reduce) draw(); };
}

// ---------- sarlavha "dekodlash" effekti ----------
function scramble(el, text) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = text; return; }
  const chars = "01<>/{}#_=+AIX", start = performance.now(), dur = 420;
  cancelAnimationFrame(el._raf);
  const tick = (now) => {
    const k = Math.min(1, (now - start) / dur), shown = Math.floor(text.length * k);
    el.textContent = text.slice(0, shown) + [...text.slice(shown)].map((c) => (c === " " ? " " : chars[Math.random() * chars.length | 0])).join("");
    if (k < 1) el._raf = requestAnimationFrame(tick);
  };
  el._raf = requestAnimationFrame(tick);
}

// ---------- raqamlarni sanab chiqarish ----------
function countUp(root = document) {
  root.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, start = performance.now(), dur = 1100;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to; return; }
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// ---------- appearance ----------
function applyAppearance({ theme, lang, font }) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.lang = lang;
  state.lang = lang;
  const fam = font.replace(/ /g, "+");
  if ($("#font-link")) $("#font-link").href = `https://fonts.googleapis.com/css2?family=${fam}:wght@400;500;600;700&display=swap`;
  document.documentElement.style.setProperty("--font", `"${font}", system-ui, sans-serif`);
  document.querySelectorAll("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  document.querySelectorAll("[data-t-title]").forEach((el) => { el.title = t(el.dataset.tTitle); el.setAttribute("aria-label", el.title); });
  document.querySelectorAll("[data-t-ph]").forEach((el) => (el.placeholder = t(el.dataset.tPh)));
  document.title = t("appName");
  startNetwork.redraw && startNetwork.redraw();
}

// ---------- modal oyna ----------
function showModal(html) {
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `<div class="modal card" role="dialog" aria-modal="true"><button class="modal-x" aria-label="close">${icon("x")}</button>${html}</div>`;
  const close = () => { wrap.classList.add("out"); setTimeout(() => wrap.remove(), 200); removeEventListener("keydown", onKey); };
  const onKey = (e) => e.key === "Escape" && close();
  wrap.addEventListener("click", (e) => { if (e.target === wrap || e.target.closest(".modal-x")) close(); });
  addEventListener("keydown", onKey);
  document.body.appendChild(wrap);
  wrap.close = close;
  return wrap;
}

// ---------- router ----------
function createRouter(PAGES, fallback, titles = {}) {
  const route = async () => {
    if (state.settingsDraft) { applyAppearance(state.profile); state.settingsDraft = null; }
    const page = (location.hash.slice(1) || fallback).split("/")[0];
    const key = PAGES[page] ? page : fallback;
    document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.page === key));
    scramble($("#page-title"), t(titles[key] || "nav_" + key));
    if (state.chart) { state.chart.destroy(); state.chart = null; }
    view().onclick = null;
    await PAGES[key]();
    const v = view(); v.classList.remove("enter"); void v.offsetWidth; v.classList.add("enter");
  };
  addEventListener("hashchange", route);
  return route;
}

// ---------- umumiy start ----------
async function bootPortal(profileUrl) {
  [state.profile, state.fonts] = await Promise.all([api(profileUrl), api("/api/fonts")]);
  document.querySelectorAll("i[data-icon]").forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
  startNetwork();
  applyAppearance(state.profile);
  const lo = $("#logout");
  if (lo) lo.onclick = async () => { await api("/api/auth/logout", { method: "POST", body: { role: PORTAL } }); location.href = "/login?role=" + PORTAL; };
}

// ---------- chiziqli grafik ----------
function drawLineChart(canvas, labels, values, extra = {}) {
  if (!window.Chart) return;
  const css = getComputedStyle(document.documentElement);
  const muted = css.getPropertyValue("--muted").trim();
  const grid = css.getPropertyValue("--border").trim();
  const [c1, c2, c3] = extra.colors || ["#8B7CFF", "#C084FC", "#22D3EE"];
  const ctx = canvas.getContext("2d");
  const line = ctx.createLinearGradient(0, 0, canvas.clientWidth || 800, 0);
  line.addColorStop(0, c1); line.addColorStop(.5, c2); line.addColorStop(1, c3);
  const fill = ctx.createLinearGradient(0, 0, 0, canvas.clientHeight || 300);
  fill.addColorStop(0, c1 + "55"); fill.addColorStop(1, c3 + "00");
  state.chart = new Chart(canvas, {
    type: extra.type || "line",
    data: { labels, datasets: [{
      label: extra.label || "", data: values, borderColor: line, backgroundColor: extra.type === "bar" ? extra.barColors : fill,
      fill: true, tension: .4, borderWidth: extra.type === "bar" ? 0 : 3, borderRadius: 8, maxBarThickness: 26,
      pointRadius: 4, pointHoverRadius: 7, pointBackgroundColor: c3, pointBorderColor: "rgba(255,255,255,.9)", pointBorderWidth: 2,
    }] },
    options: {
      maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      animations: { y: { duration: 1200, easing: "easeOutCubic", from: (c) => c.chart.scales.y.getPixelForValue(0) } },
      plugins: { legend: { display: false },
        tooltip: { backgroundColor: "rgba(17,23,53,.92)", borderColor: "rgba(139,124,255,.4)", borderWidth: 1, padding: 12, displayColors: false,
          titleColor: "#E6E9FF", bodyColor: "#E6E9FF", callbacks: { label: extra.tooltip || ((c) => c.parsed.y) } } },
      scales: {
        y: { min: 0, max: extra.max ?? 100, border: { display: false }, grid: { color: grid },
          ticks: { color: muted, stepSize: extra.step ?? 25, callback: extra.yTick || ((v) => v + "%") } },
        x: { border: { display: false }, ticks: { color: muted }, grid: { display: false } },
      },
    },
  });
}
const shortDate = (s) => { const d = parseISO(s); return `${d.getDate()} ${t("months")[d.getMonth()].slice(0, 3)}`; };

// ---------- Kalendar (ikkalasi uchun) ----------
function calendarPage(hw) {
  let cur = new Date(today().getFullYear(), today().getMonth(), 1);
  view().innerHTML = `<div class="card">
    <div class="cal-head"><button id="prev" aria-label="prev">‹</button><h3 id="cal-title"></h3><button id="next" aria-label="next">›</button></div>
    <p class="muted" style="margin:0 0 14px">${t("lesson_days")}</p>
    <div class="cal" id="cal"></div></div>`;
  const render = () => {
    $("#cal-title").textContent = `${t("months")[cur.getMonth()]} ${cur.getFullYear()}`;
    const start = new Date(cur);
    start.setDate(1 - ((cur.getDay() + 6) % 7));
    const td = iso(today());
    let html = t("weekdays").map((w) => `<div class="wd">${w}</div>`).join("");
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const ds = iso(d);
      const cls = ["day", d.getMonth() !== cur.getMonth() && "out", isLesson(d) && "lesson", ds === td && "today"].filter(Boolean).join(" ");
      const tasks = hw.filter((h) => h.due_date === ds);
      html += `<div class="${cls}"><span class="num">${d.getDate()}</span>
        ${isLesson(d) ? `<span class="tag">${t("lesson")}</span>` : ""}
        ${tasks.map((h) => `<span class="tag hw${h.done ? " done" : ""}" title="${esc(h.title)}">${esc(h.title)}</span>`).join("")}</div>`;
    }
    $("#cal").innerHTML = html;
  };
  $("#prev").onclick = () => { cur.setMonth(cur.getMonth() - 1); render(); };
  $("#next").onclick = () => { cur.setMonth(cur.getMonth() + 1); render(); };
  render();
}

// ---------- Parolni o'zgartirish kartasi ----------
function passwordCardHtml() {
  return `<div class="card" style="max-width:560px"><h3>${icon("lock")}${t("change_password")}</h3>
    <form id="pw">
      <div class="field"><label>${t("current_password")}</label><input type="password" name="old" required autocomplete="current-password" /></div>
      <div class="field"><label>${t("new_password")}</label><input type="password" name="new" required minlength="6" autocomplete="new-password" /></div>
      <div class="save-bar"><button class="primary" type="submit">${t("save")}</button></div>
    </form></div>`;
}
function bindPasswordForm(url, after) {
  $("#pw").onsubmit = async (e) => {
    e.preventDefault();
    await api(url, { method: "PUT", body: Object.fromEntries(new FormData(e.target)) });
    e.target.reset(); toast(t("password_changed"));
    after && after();
  };
}

// ---------- Sozlamalar (ikkalasi uchun) ----------
function settingsPage(saveUrl) {
  const saved = { theme: state.profile.theme, lang: state.profile.lang, font: state.profile.font };
  const draft = { ...saved };
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(saved);
  if (!$("#all-fonts")) {
    const l = document.createElement("link");
    l.id = "all-fonts"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?" + state.fonts.map((f) => "family=" + f.replace(/ /g, "+")).join("&") + "&display=swap";
    document.head.appendChild(l);
  }
  const render = () => {
    view().innerHTML = `<div class="card" style="max-width:820px">
      <div class="settings-row"><b>${t("theme")}</b><div class="choice">
        <button data-k="theme" data-v="light" class="${draft.theme === "light" ? "sel" : ""}">${t("light")}</button>
        <button data-k="theme" data-v="dark" class="${draft.theme === "dark" ? "sel" : ""}">${t("dark")}</button></div></div>
      <div class="settings-row"><b>${t("language")}</b><div class="choice">
        ${[["uz", "O'zbekcha"], ["ru", "Русский"], ["en", "English"]].map(([v, l]) =>
          `<button data-k="lang" data-v="${v}" class="${draft.lang === v ? "sel" : ""}">${l}</button>`).join("")}</div></div>
      <div class="settings-row"><b>${t("font")} · ${state.fonts.length}</b>
        <div class="font-grid">${state.fonts.map((f) =>
          `<button data-k="font" data-v="${f}" class="${draft.font === f ? "sel" : ""}" style="font-family:'${f}'">${f}</button>`).join("")}</div>
        <div class="preview">${t("preview")}</div></div>
      <div class="save-bar"><span class="hint">${dirty() ? t("unsaved") : ""}</span>
        <button id="s-cancel" ${dirty() ? "" : "disabled"}>${t("cancel")}</button>
        <button class="primary" id="s-save" ${dirty() ? "" : "disabled"}>${t("save")}</button></div>
    </div>${pwaCardHtml()}`;
    $("#page-title").textContent = t("nav_settings");
  };
  view().onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) {
      draft[b.dataset.k] = b.dataset.v;
      state.settingsDraft = dirty() ? draft : null;
      applyAppearance(draft); render();
    } else if (b.id === "s-cancel") {
      Object.assign(draft, saved); state.settingsDraft = null;
      applyAppearance(saved); render();
    } else if (b.id === "pwa-install") {
      if (!installEvt) return;
      installEvt.prompt();
      const r = await installEvt.userChoice.catch(() => null);
      if (r && r.outcome === "accepted") { installEvt = null; render(); }
    } else if (b.id === "s-save") {
      state.profile = await api(saveUrl, { method: "PUT", body: draft });
      Object.assign(saved, draft); state.settingsDraft = null;
      applyAppearance(state.profile); render(); toast(t("saved"));
    }
  };
  render();
}


// ================== Face ID / barmoq izi (WebAuthn passkeys) ==================
const b64uToBuf = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); const b = atob(s + "===".slice((s.length + 3) % 4)); return Uint8Array.from(b, (ch) => ch.charCodeAt(0)).buffer; };
const bufToB64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const passkeySupported = () => !!(window.PublicKeyCredential && navigator.credentials);
const deviceName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Mac/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : "Face ID"; };

async function postJSON(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : "error");
  return j;
}
const passkeyErr = (e) => e && e.name === "NotAllowedError" ? t("passkey_cancelled")
  : t("err_" + String(e && e.message || "").replace(/\W+/g, "_").toLowerCase(), {}, t("error"));

async function createPasskey(role) {
  const o = await postJSON("/api/passkeys/register/options", { role });
  const cred = await navigator.credentials.create({ publicKey: {
    ...o, challenge: b64uToBuf(o.challenge), user: { ...o.user, id: b64uToBuf(o.user.id) },
    excludeCredentials: (o.excludeCredentials || []).map((x) => ({ ...x, id: b64uToBuf(x.id) })) } });
  const credential = { id: cred.id, rawId: bufToB64u(cred.rawId), type: cred.type,
    authenticatorAttachment: cred.authenticatorAttachment || undefined,
    clientExtensionResults: cred.getClientExtensionResults ? cred.getClientExtensionResults() : {},
    response: { clientDataJSON: bufToB64u(cred.response.clientDataJSON), attestationObject: bufToB64u(cred.response.attestationObject),
      transports: cred.response.getTransports ? cred.response.getTransports() : [] } };
  return postJSON("/api/passkeys/register/verify", { role, credential, name: deviceName() });
}

async function passkeyLogin(role, mfa = false) {
  const o = await postJSON("/api/auth/passkey/options", { role, mfa });
  const a = await navigator.credentials.get({ publicKey: {
    ...o, challenge: b64uToBuf(o.challenge), allowCredentials: (o.allowCredentials || []).map((x) => ({ ...x, id: b64uToBuf(x.id) })) } });
  const credential = { id: a.id, rawId: bufToB64u(a.rawId), type: a.type,
    clientExtensionResults: a.getClientExtensionResults ? a.getClientExtensionResults() : {},
    response: { clientDataJSON: bufToB64u(a.response.clientDataJSON), authenticatorData: bufToB64u(a.response.authenticatorData),
      signature: bufToB64u(a.response.signature), userHandle: a.response.userHandle ? bufToB64u(a.response.userHandle) : null } };
  return postJSON("/api/auth/passkey/verify", { role, mfa, credential });
}

// Profil kartasi: qo'shilgan Face ID'lar ro'yxati
function passkeysCardHtml() {
  return `<div class="card" style="max-width:560px"><h3>${icon("face")}${t("passkey_title")}</h3>
    <p class="muted" style="margin-top:0;font-size:14px">${t(PORTAL === "teacher" ? "passkey_hint_teacher" : "passkey_hint_student")}</p>
    <div id="pk-list"></div>
    <div class="save-bar"><button class="primary" id="pk-add">${icon("face")}${t("passkey_add")}</button></div></div>`;
}
async function bindPasskeys(after) {
  const load = async () => {
    const list = await api(`/api/passkeys?role=${PORTAL}`);
    $("#pk-list").innerHTML = list.length ? list.map((k) => `<div class="cred"><span>${icon("face")} <b>${esc(k.name)}</b>
        <small class="muted"> · ${fmtDate(k.created_at)}${k.last_used ? ` · ${t("passkey_last_used")}: ${fmtDate(k.last_used)}` : ""}</small></span>
        <button class="sm danger" data-pk="${k.id}" aria-label="${t("delete")}">${icon("trash")}</button></div>`).join("")
      : `<div class="cred"><span class="muted">${t("passkey_none")}</span></div>`;
  };
  $("#pk-add").onclick = async () => {
    if (!passkeySupported()) return toast(t("passkey_unsupported"), "bad");
    const b = $("#pk-add"); b.disabled = true;
    try { await createPasskey(PORTAL); toast(t("passkey_added")); await load(); after && after(); }
    catch (e) { toast(passkeyErr(e), "bad"); }
    finally { b.disabled = false; }
  };
  $("#pk-list").onclick = async (e) => {
    const b = e.target.closest("[data-pk]");
    if (b && confirm(t("passkey_delete_confirm"))) { await api(`/api/passkeys/${b.dataset.pk}?role=${PORTAL}`, { method: "DELETE" }); await load(); after && after(); }
  };
  load();
}

// Telefon: pastki panel + "Yana" menyusi (ustoz va o'quvchi)
(() => {
  const more = document.getElementById("nav-more");
  if (!more) return;
  const box = more.closest(".sidebar, .dock");
  const close = () => { box.classList.remove("open"); more.setAttribute("aria-expanded", "false"); };
  more.onclick = (e) => { e.stopPropagation(); const o = box.classList.toggle("open"); more.setAttribute("aria-expanded", String(o)); };
  document.addEventListener("click", (e) => { if (!box.contains(e.target)) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  addEventListener("hashchange", close);
})();

// Materiallar kartasi (ustoz va o'quvchi)
const fileSize = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
function materialHtml(m, teacher) {
  const when = m.lesson_date ? fmtDate(m.lesson_date) : fmtDate(m.created_at);
  return `<article class="mat">
    <div class="mat-ico">${icon(m.file_name ? "folder" : "link")}</div>
    <div class="mat-body"><b>${esc(m.title)}</b>
      <small class="muted">${when}${m.file_name ? ` · ${esc(m.file_name)} · ${fileSize(m.file_size || 0)}` : ""}</small>
      ${m.note ? `<p>${esc(m.note)}</p>` : ""}
      <div class="actions" style="justify-content:flex-start">
        ${m.url ? `<a class="btn sm" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${icon("link")}${t("mat_open")}</a>` : ""}
        ${m.file_name ? `<a class="btn sm" href="/api/materials/${m.id}/file">${icon("download")}${t("mat_download")}</a>` : ""}
        ${teacher ? `<button class="sm danger" data-del="${m.id}" aria-label="${t("delete")}">${icon("trash")}</button>` : ""}
      </div></div></article>`;
}

// ================== Telefonga o'rnatish (PWA) ==================
let installEvt = null;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); installEvt = e;
  document.querySelectorAll("#pwa-install").forEach((b) => (b.hidden = false));
});
addEventListener("appinstalled", () => { installEvt = null; });
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function pwaCardHtml() {
  const body = isStandalone()
    ? `<span class="pill green">${t("pwa_done")}</span>`
    : `<button class="primary" id="pwa-install" ${installEvt ? "" : "hidden"}>${icon("download")}${t("pwa_install")}</button>
       <p class="muted" style="font-size:13px;margin:10px 0 0">${isIOS() ? t("pwa_ios") : t("pwa_android")}</p>`;
  return `<div class="card pwa-card" style="max-width:820px;margin-top:16px">
    <div class="pwa-row"><img src="/static/icons/icon-192.png" alt="" width="56" height="56" />
      <div><h3 style="margin:0 0 4px">${t("pwa_title")}</h3><p class="muted" style="margin:0">${t("pwa_text")}</p></div></div>
    <div style="margin-top:14px">${body}</div></div>`;
}
