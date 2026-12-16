
function renderMe() {
  const p = state.profile;
  $("#me").innerHTML = `<div class="avatar">${esc(p.name[0]?.toUpperCase() || "U")}</div>
    <div><b>${esc(p.name)}</b><small>@${esc(p.username)}</small></div>`;
}

async function refreshBadge() {
  const d = await api("/api/dashboard");
  const set = (id, n) => { const b = $(id); b.textContent = n; b.classList.toggle("hidden", !n); };
  set("#apps-badge", d.new_applications);
  set("#hw-badge", d.unchecked);
  set("#pay-badge", d.pay_pending);
  set("#more-badge", d.new_applications);   // telefonda "Yana" tugmasida
  return d;
}

// ---------- router ----------
const PAGES = { dashboard, attendance, payments, students, applications, homework, announcements, materials, quizzes, calendar, profile, settings, help: helpPage };
const route = createRouter(PAGES, "dashboard");



// ================== PAGES ==================

function passwordBanner() {
  if (state.profile.default_password)
    return `<a class="card warn-banner" href="#profile">${icon("lock")}<div><b>${t("default_pw_title")}</b><small>${t("default_pw_text")}</small></div></a>`;
  if (!state.profile.passkeys && passkeySupported())
    return `<a class="card warn-banner" href="#profile">${icon("face")}<div><b>${t("passkey_banner_title")}</b><small>${t("passkey_banner_text")}</small></div></a>`;
  return "";
}

async function dashboard() {
  const [d, stats] = await Promise.all([refreshBadge(), api("/api/attendance/stats")]);
  const nl = nextLesson();
  const wd = t("weekdays");
  // bugundan boshlab 7 kun
  const week = [...Array(7)].map((_, i) => {
    const x = today(); x.setDate(x.getDate() + i);
    const cls = [isLesson(x) && "les", i === 0 && "today", iso(x) === iso(nl.date) && "next"].filter(Boolean).join(" ");
    return `<div class="${cls}">${wd[(x.getDay() + 6) % 7]}<b>${x.getDate()}</b></div>`;
  }).join("");
  const paidPct = d.students ? Math.round((100 * d.paid) / d.students) : 0;
  const daysHtml = nl.days === 0
    ? `<div class="hero-days today"><span class="count">${t("today")}</span></div>`
    : `<div class="hero-days"><span class="count" data-count="${nl.days}">0</span><small>${nl.days === 1 ? t("tomorrow") : t("days_word")}</small></div>`;

  view().innerHTML = `${passwordBanner()}
    <div class="dash">
      <section class="card hero">
        <div>
          <p class="label">${t("next_lesson")}</p>
          ${daysHtml}
          <p class="hero-date">${nl.days === 0 ? t("lesson_today") : fmtDate(iso(nl.date))}</p>
          <div class="week">${week}</div>
        </div>
        <svg class="orbit" viewBox="0 0 200 200" aria-hidden="true">
          <defs><radialGradient id="coreGlow"><stop offset="0" stop-color="#A855F7" stop-opacity=".55"/><stop offset="1" stop-color="#A855F7" stop-opacity="0"/></radialGradient></defs>
          <circle class="r r1" cx="100" cy="100" r="92"/>
          <circle class="r r2" cx="100" cy="100" r="70"/>
          <circle class="r r3" cx="100" cy="100" r="48"/>
          <circle cx="100" cy="100" r="44" fill="url(#coreGlow)"/>
          <g class="sat s1"><circle cx="100" cy="8" r="5" fill="#22D3EE"/></g>
          <g class="sat s2"><circle cx="170" cy="100" r="4" fill="#C084FC"/></g>
          <g class="sat s3"><circle cx="100" cy="148" r="3" fill="#8B7CFF"/></g>
          <path class="core" d="M100 78 C101.8 94 104 96.2 120 98 C104 99.8 101.8 102 100 118 C98.2 102 96 99.8 80 98 C96 96.2 98.2 94 100 78 Z" fill="#fff"/>
        </svg>
      </section>
      <div class="card tile">
        <div class="label">${icon("users")}${t("students_in_group")}</div>
        <div class="value" data-count="${d.students}">0</div>
        <div class="sub">${t("active_homework")}: ${d.active_homework}${d.unchecked ? ` &nbsp;<span class="pill amber">${t("unchecked")}: ${d.unchecked}</span>` : ""}</div>
      </div>
      <div class="card tile">
        <div class="label">${icon("wallet")}${t("paid_this_month")}</div>
        <div class="value"><span data-count="${d.paid}">0</span><small> / ${d.students}</small></div>
        <div class="bar"><i data-w="${paidPct}"></i></div>
        ${d.pay_pending ? `<a class="sub" href="#payments" style="color:var(--amber)">${t("pay_pending_n", { n: d.pay_pending })}</a>` : ""}
      </div>
      <div class="card tile">
        <div class="label">${icon("target")}${t("attendance_rate")}</div>
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 70 70"><defs><linearGradient id="ringGrad"><stop offset="0" stop-color="#8B7CFF"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs>
            <circle class="bg" cx="35" cy="35" r="30"/><circle class="fg" cx="35" cy="35" r="30" data-pct="${d.attendance_rate}"/></svg>
          <div class="value" style="margin:0"><span data-count="${d.attendance_rate}">0</span><small>%</small></div>
        </div>
      </div>
      <a class="card tile" href="#applications" style="text-decoration:none;color:inherit">
        <div class="label">${icon("inbox")}${t("new_applications")}</div>
        <div class="value" data-count="${d.new_applications}">0</div>
        <div class="sub">${d.new_applications ? t("open_applications") : t("no_applications")}</div>
      </a>
      <section class="card chart-card"><h3>${icon("pulse")}${t("attendance_chart")}</h3><div class="chart-box"><canvas id="chart"></canvas></div></section>
    </div>`;
  countUp(view());
  requestAnimationFrame(() => {
    view().querySelectorAll(".bar i").forEach((el) => (el.style.width = el.dataset.w + "%"));
    view().querySelectorAll(".ring .fg").forEach((el) => (el.style.strokeDashoffset = 188.5 * (1 - el.dataset.pct / 100)));
  });
  drawChart(stats);
}

function drawChart(stats) {
  if (!window.Chart) return;
  const css = getComputedStyle(document.documentElement);
  const muted = css.getPropertyValue("--muted").trim();
  const grid = css.getPropertyValue("--border").trim();
  const text = css.getPropertyValue("--text").trim();
  const cv = $("#chart"), ctx = cv.getContext("2d");
  const line = ctx.createLinearGradient(0, 0, cv.clientWidth || 800, 0);
  line.addColorStop(0, "#8B7CFF"); line.addColorStop(.5, "#C084FC"); line.addColorStop(1, "#22D3EE");
  const fill = ctx.createLinearGradient(0, 0, 0, 320);
  fill.addColorStop(0, "rgba(139,124,255,.35)"); fill.addColorStop(1, "rgba(34,211,238,0)");
  state.chart = new Chart(cv, {
    type: "line",
    data: {
      labels: stats.map((s) => { const d = parseISO(s.date); return `${d.getDate()} ${t("months")[d.getMonth()].slice(0, 3)}`; }),
      datasets: [{
        label: t("present_pct"),
        data: stats.map((s) => Math.round((100 * s.present) / s.total)),
        borderColor: line, backgroundColor: fill, fill: true, tension: .4, borderWidth: 3,
        pointRadius: 4, pointHoverRadius: 7, pointBackgroundColor: "#22D3EE", pointBorderColor: "rgba(255,255,255,.9)", pointBorderWidth: 2,
      }],
    },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      animations: { y: { duration: 1200, easing: "easeOutCubic", from: (c) => c.chart.scales.y.getPixelForValue(0) } },
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: "rgba(17,23,53,.92)", borderColor: "rgba(139,124,255,.4)", borderWidth: 1, padding: 12, displayColors: false,
          titleColor: "#E6E9FF", bodyColor: "#E6E9FF",
          callbacks: { label: (c) => `${c.parsed.y}%  ·  ${stats[c.dataIndex].present} / ${stats[c.dataIndex].total}` } },
      },
      scales: {
        y: { min: 0, max: 100, border: { display: false }, ticks: { color: muted, stepSize: 25, callback: (v) => v + "%" }, grid: { color: grid } },
        x: { border: { display: false }, ticks: { color: muted }, grid: { display: false } },
      },
    },
  });
  if (!stats.length) cv.parentElement.innerHTML = `<div class="empty">${t("no_attendance")}</div>`;
}

// ---------- Davomat (oylik jadval) ----------
const ATT_SVG = {
  yes: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  no: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>`,
};
function academicYearOf(d) { return d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1; } // sentyabr–avgust

async function attendance() {
  const now = today();
  const st = { year: academicYearOf(now), month: iso(now).slice(0, 7), students: [], dates: [], marks: {} };
  view().innerHTML = `
    <div class="card att-card">
      <div class="att-top">
        <div class="att-year">
          <button class="sm icon-btn" id="att-prev" aria-label="${t("att_prev_year")}">‹</button>
          <b id="att-year-label"></b>
          <button class="sm icon-btn" id="att-next" aria-label="${t("att_next_year")}">›</button>
        </div>
        <div class="att-months" id="att-months"></div>
        <button class="sm att-export" id="att-export">${icon("download")}Excel</button>
      </div>
      <div class="att-legend">
        <span><i class="att-dot yes">${ATT_SVG.yes}</i>${t("present")}</span>
        <span><i class="att-dot no">${ATT_SVG.no}</i>${t("absent")}</span>
        <span><i class="att-dot"></i>${t("att_unmarked")}</span>
        <span class="muted att-hint">${t("att_hint")}</span>
      </div>
      <div class="att-scroll" id="att-grid"></div>
    </div>`;

  const monthKey = (y, m) => `${y}-${pad(m + 1)}`;
  const yearMonths = () => Array.from({ length: 12 }, (_, i) => { const m = (8 + i) % 12; return monthKey(m >= 8 ? st.year : st.year + 1, m); });
  const drawMonths = () => {
    $("#att-year-label").textContent = `${st.year}–${st.year + 1}`;
    const cur = iso(now).slice(0, 7);
    $("#att-months").innerHTML = yearMonths().map((k) => {
      const [y, m] = k.split("-").map(Number);
      const name = t("months_short")[m - 1];
      return `<button class="att-m${k === st.month ? " on" : ""}${k === cur ? " now" : ""}" data-m="${k}" ${k > cur ? "disabled" : ""}>${name}<small>${String(y).slice(2)}</small></button>`;
    }).join("");
    $("#att-next").disabled = st.year >= academicYearOf(now);
  };

  const key = (sid, d) => `${sid}|${d}`;
  const cellHtml = (sid, d) => {
    const v = st.marks[key(sid, d)];
    const future = d > iso(now);
    const cls = v === true ? "yes" : v === false ? "no" : "";
    const label = v === true ? t("present") : v === false ? t("absent") : t("att_unmarked");
    return `<td class="att-td${d === iso(now) ? " today" : ""}"><button class="att-cell ${cls}" data-s="${sid}" data-d="${d}" ${future ? "disabled" : ""} title="${label}" aria-label="${label}">${v === true ? ATT_SVG.yes : v === false ? ATT_SVG.no : ""}</button></td>`;
  };
  const rowStats = (sid) => {
    let yes = 0, marked = 0;
    for (const d of st.dates) { const v = st.marks[key(sid, d)]; if (v !== undefined) { marked++; if (v) yes++; } }
    return { yes, marked, pct: marked ? Math.round((yes / marked) * 100) : null };
  };
  const statsHtml = (sid) => {
    const r = rowStats(sid);
    const tone = r.pct === null ? "" : r.pct >= 85 ? "good" : r.pct >= 60 ? "mid" : "bad";
    return `<td class="att-sum"><b>${r.yes}</b><span class="muted">/${r.marked}</span></td>
      <td class="att-pct ${tone}">${r.pct === null ? "—" : r.pct + "%"}<i style="--p:${r.pct ?? 0}%"></i></td>`;
  };
  const colStat = (d) => {
    let yes = 0, marked = 0;
    for (const s of st.students) { const v = st.marks[key(s.id, d)]; if (v !== undefined) { marked++; if (v) yes++; } }
    return marked ? `${yes}/${marked}` : "—";
  };

  const drawGrid = () => {
    const g = $("#att-grid");
    if (!st.students.length) { g.innerHTML = `<div class="empty">${t("no_students")}</div>`; return; }
    if (!st.dates.length) { g.innerHTML = `<div class="empty">${t("no_attendance")}</div>`; return; }
    const wd = t("weekdays");
    g.innerHTML = `<table class="att-table"><thead><tr>
        <th class="att-name">${t("student")}</th>
        ${st.dates.map((d) => {
          const dd = parseISO(d); const past = d <= iso(now);
          return `<th class="att-th${d === iso(now) ? " today" : ""}"><span class="att-date">${pad(dd.getDate())}.${pad(dd.getMonth() + 1)}</span><span class="att-wd">${wd[(dd.getDay() + 6) % 7]}</span>
            ${past ? `<button class="att-all" data-all="${d}" title="${t("all_present")}" aria-label="${t("all_present")} — ${fmtDate(d)}">${ATT_SVG.yes}</button>` : ""}</th>`;
        }).join("")}
        <th class="att-sum">${t("present")}</th><th class="att-pct">%</th>
      </tr></thead><tbody>
      ${st.students.map((s, i) => `<tr data-row="${s.id}"><td class="att-name"><span class="att-n">${i + 1}</span>${esc(s.name)}</td>
        ${st.dates.map((d) => cellHtml(s.id, d)).join("")}${statsHtml(s.id)}</tr>`).join("")}
      </tbody><tfoot><tr><td class="att-name muted">${t("att_came")}</td>
        ${st.dates.map((d) => `<td class="att-foot" data-foot="${d}">${colStat(d)}</td>`).join("")}<td></td><td></td></tr></tfoot></table>`;
    // bugungi kun ko'rinsin: undan oldingi 2 ta dars ham chap tomonda qolsin
    const ths = [...g.querySelectorAll(".att-th")];
    let idx = ths.findIndex((th) => th.classList.contains("today"));
    if (idx < 0) idx = st.dates.filter((d) => d <= iso(now)).length - 1;
    if (idx > 0 && ths[idx]) {
      const nameW = $("thead .att-name", g).offsetWidth;
      g.scrollLeft = Math.max(0, ths[Math.max(0, idx - 2)].offsetLeft - nameW);
    }
  };
  const refreshRow = (sid, d) => {
    const tr = $(`tr[data-row="${sid}"]`);
    const btn = $(`.att-cell[data-s="${sid}"][data-d="${d}"]`, tr);
    btn.parentElement.outerHTML = cellHtml(sid, d);
    tr.querySelectorAll(".att-sum, .att-pct").forEach((el) => el.remove());
    tr.insertAdjacentHTML("beforeend", statsHtml(sid));
    $(`[data-foot="${d}"]`).textContent = colStat(d);
    const nb = $(`.att-cell[data-s="${sid}"][data-d="${d}"]`, tr); nb.classList.add("pop");
  };

  const load = async () => {
    drawMonths();
    $("#att-grid").innerHTML = `<div class="empty">…</div>`;
    const [students, data] = await Promise.all([api("/api/students"), api(`/api/attendance/month?month=${st.month}`)]);
    st.students = students; st.dates = data.dates;
    st.marks = Object.fromEntries(data.records.map((r) => [key(r.student_id, r.date), !!r.present]));
    drawGrid();
  };

  $("#att-grid").onclick = async (e) => {
    const all = e.target.closest(".att-all");
    if (all) {
      const d = all.dataset.all;
      const todo = st.students.filter((s) => st.marks[key(s.id, d)] === undefined);
      if (!todo.length) { toast(t("att_all_marked")); return; }
      await api("/api/attendance", { method: "POST", body: { date: d, records: todo.map((s) => ({ student_id: s.id, present: true })) } });
      todo.forEach((s) => { st.marks[key(s.id, d)] = true; refreshRow(s.id, d); });
      toast(t("saved"));
      return;
    }
    const b = e.target.closest(".att-cell");
    if (!b || b.disabled) return;
    const sid = +b.dataset.s, d = b.dataset.d, k = key(sid, d);
    const old = st.marks[k];
    const next = old === undefined ? true : old === true ? false : undefined;   // bo'sh → keldi → kelmadi → bo'sh
    if (next === undefined) delete st.marks[k]; else st.marks[k] = next;
    refreshRow(sid, d);
    try {
      await api("/api/attendance/cell", { method: "PUT", body: { student_id: sid, date: d, present: next ?? null } });
    } catch (err) {
      if (old === undefined) delete st.marks[k]; else st.marks[k] = old;
      refreshRow(sid, d);
    }
  };
  $("#att-months").onclick = (e) => { const b = e.target.closest(".att-m"); if (!b || b.disabled) return; st.month = b.dataset.m; load(); };
  const jumpYear = (dy) => {
    st.year += dy;
    const ms = yearMonths(), cur = iso(now).slice(0, 7);
    st.month = ms.includes(cur) ? cur : ms.filter((m) => m <= cur).pop() || ms[0];
    load();
  };
  $("#att-export").onclick = () => {
    if (!st.students.length || !st.dates.length) return;
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const head = [t("student"), ...st.dates.map((d) => d.slice(8, 10) + "." + d.slice(5, 7)), t("present"), "%"];
    const lines = st.students.map((s) => {
      const r = rowStats(s.id);
      return [s.name, ...st.dates.map((d) => { const v = st.marks[key(s.id, d)]; return v === true ? "+" : v === false ? "-" : ""; }), `${r.yes}/${r.marked}`, r.pct ?? ""];
    });
    const csv = "\ufeff" + [head, ...lines].map((row) => row.map(q).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `davomat-${st.month}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#att-prev").onclick = () => jumpYear(-1);
  $("#att-next").onclick = () => jumpYear(1);
  load();
}

// ---------- To'lovlar ----------
async function payments() {
  const m = iso(today()).slice(0, 7);
  view().innerHTML = `
    <div class="grid two-col">
      <div class="grid" style="gap:16px">
        <div class="card hidden" id="req-card"><h3>${icon("inbox")}${t("pay_requests_title")}</h3><div id="req-list"></div></div>
        <div class="card">
          <div class="toolbar"><label class="muted">${t("month")}:</label><input type="month" id="pay-month" value="${m}" />
            <span style="flex:1"></span><span id="pay-sum" class="muted"></span></div>
          <div id="pay-list"></div>
        </div>
      </div>
      <div class="card">
        <h3>${icon("wallet")}${t("billing_title")}</h3>
        <form id="bill-form">
          <div class="field"><label>${t("price_label")}</label><input name="price" type="number" min="0" step="1000" placeholder="300000" required /></div>
          <div class="field"><label>${t("card_label")}</label><input name="card_number" inputmode="numeric" placeholder="8600 1234 5678 9012" maxlength="23" /></div>
          <div class="field"><label>${t("card_holder_label")}</label><input name="card_holder" placeholder="ISM FAMILIYA" maxlength="80" /></div>
          <div class="save-bar"><button class="primary" type="submit">${t("save")}</button></div>
        </form>
        <h3 style="margin-top:22px">${icon("card")}${t("online_title")}</h3>
        <div id="providers" class="prov-list"></div>
        <p class="muted" style="font-size:13px;margin-bottom:0">${t("online_hint")}</p>
      </div>
    </div>`;

  const loadBilling = async () => {
    const b = await api("/api/billing");
    const f = $("#bill-form");
    f.price.value = b.price || ""; f.card_number.value = b.card_number; f.card_holder.value = b.card_holder;
    $("#providers").innerHTML = [["click", "Click"], ["payme", "Payme"], ["uzum", "Uzum Bank"]].map(([k, n]) =>
      `<div class="prov"><span class="prov-logo ${k}">${n[0]}</span><b>${n}</b>
        <span class="pill ${b.providers[k] ? "green" : "amber"}">${b.providers[k] ? t("prov_on") : t("prov_off")}</span></div>`).join("");
  };
  const loadRequests = async () => {
    const list = await api("/api/pay-requests?status=pending");
    $("#req-card").classList.toggle("hidden", !list.length);
    $("#req-list").innerHTML = list.map((r) => `
      <div class="subm" data-req="${r.id}">
        <div class="sub-head"><b>${esc(r.name)}</b><small class="muted">${fmtDate(r.created_at)}</small></div>
        <div class="req-row">
          <span class="pill amber">${monthName(r.month)}</span><b>${money(r.amount)}</b>
          ${r.receipt ? `<a class="receipt" href="/api/receipts/${r.id}" target="_blank" rel="noopener"><img src="/api/receipts/${r.id}" alt="${t("receipt")}" loading="lazy" /></a>` : `<small class="muted">${t("no_receipt")}</small>`}
        </div>
        ${r.note ? `<div class="answer" style="margin-top:8px">${esc(r.note)}</div>` : ""}
        <div class="actions" style="justify-content:flex-start;margin-top:10px">
          <button class="sm primary" data-ok="${r.id}">${icon("ok")}${t("confirm_pay")}</button>
          <button class="sm danger" data-no="${r.id}">${icon("x")}${t("reject")}</button>
        </div>
      </div>`).join("");
  };
  const load = async () => {
    const list = await api(`/api/payments?month=${$("#pay-month").value}`);
    const paid = list.filter((x) => x.paid).length;
    $("#pay-sum").innerHTML = `<span class="pill green">${t("paid")}: ${paid}</span> <span class="pill red">${t("unpaid")}: ${list.length - paid}</span>`;
    $("#pay-list").innerHTML = list.length ? `<table><thead><tr><th>#</th><th>${t("student")}</th><th>${t("status")}</th><th style="text-align:right">${t("paid")}</th></tr></thead><tbody>
      ${list.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.name)}</td>
        <td>${s.paid ? `<span class="pill green">${t("paid")}</span>` : `<span class="pill red">${t("unpaid")}</span>`}</td>
        <td style="text-align:right"><label class="switch"><input type="checkbox" data-id="${s.student_id}" ${s.paid ? "checked" : ""}/><span></span></label></td></tr>`).join("")}
      </tbody></table>` : `<div class="empty">${t("no_students")}</div>`;
  };
  $("#pay-month").onchange = load;
  $("#pay-list").onchange = async (e) => {
    if (!e.target.dataset.id) return;
    await api("/api/payments", { method: "POST", body: { student_id: +e.target.dataset.id, month: $("#pay-month").value, paid: e.target.checked } });
    load();
  };
  $("#req-list").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.ok) {
      await api(`/api/pay-requests/${b.dataset.ok}/approve`, { method: "POST" });
      toast(t("pay_confirmed"));
    } else if (b.dataset.no) {
      const reason = prompt(t("reject_reason"), t("reject_default"));
      if (reason === null) return;
      await api(`/api/pay-requests/${b.dataset.no}/reject`, { method: "POST", body: { reason } });
      toast(t("saved"));
    } else return;
    loadRequests(); load(); refreshBadge();
  };
  $("#bill-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    await api("/api/billing", { method: "PUT", body: { price: +f.price.value || 0, card_number: f.card_number.value, card_holder: f.card_holder.value } });
    toast(t("saved")); loadBilling();
  };
  $("#bill-form").card_number.oninput = (e) => { e.target.value = formatCard(e.target.value); };
  loadBilling(); loadRequests(); load();
}

// ---------- O'quvchilar (admin) ----------
async function students() {
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card">
        <div class="toolbar"><label class="search">${icon("search")}<input id="q" placeholder="${t("search_placeholder")}" /></label>
          <span class="pill amber" id="count"></span></div>
        <div id="st-list"></div>
      </div>
      <div class="card"><h3>${icon("plus")}${t("add_student")}</h3>
        <form id="st-form">
          <div class="field"><label>${t("name")}</label><input name="name" required maxlength="80" /></div>
          <div class="field"><label>${t("phone")}</label><input name="phone" placeholder="+998..." /></div>
          <button class="primary" type="submit">${t("add")}</button>
        </form>
      </div>
    </div>`;
  let timer;
  const load = async () => {
    const list = await api(`/api/students?q=${encodeURIComponent($("#q").value)}`);
    $("#count").textContent = list.length;
    $("#st-list").innerHTML = list.length ? `<table><thead><tr><th>#</th><th>${t("name")}</th><th>${t("phone")}</th><th>${t("cabinet")}</th><th style="text-align:right">${t("actions")}</th></tr></thead><tbody>
      ${list.map((s, i) => `<tr><td>${i + 1}</td><td><b>${esc(s.name)}</b></td><td class="muted">${esc(s.phone)}</td>
        <td>${s.has_access ? `<span class="pill green">${esc(s.login)}</span>` : `<span class="pill amber">${t("no_access")}</span>`}</td>
        <td><div class="actions"><button class="sm" data-access="${s.id}" data-name="${esc(s.name)}" data-has="${s.has_access}">${icon("key")}${s.has_access ? t("new_password_btn") : t("give_access")}</button>
        <button class="sm" data-rename="${s.id}" data-name="${esc(s.name)}" data-phone="${esc(s.phone)}" title="${t("rename")}" aria-label="${t("rename")}">${icon("edit")}</button>
        <button class="sm danger" data-del="${s.id}" title="${t("delete")}" aria-label="${t("delete")}">${icon("trash")}</button></div></td></tr>`).join("")}
      </tbody></table>` : `<div class="empty">${t("no_students")}</div>`;
  };
  $("#q").oninput = () => { clearTimeout(timer); timer = setTimeout(load, 200); };
  $("#st-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    await api("/api/students", { method: "POST", body: { name: f.get("name"), phone: f.get("phone") } });
    e.target.reset(); toast(t("saved")); load();
  };
  $("#st-list").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.access) {
      if (b.dataset.has === "1" && !confirm(t("confirm_new_password"))) return;
      const r = await api(`/api/students/${b.dataset.access}/access`, { method: "POST" });
      const link = `${location.origin}/student`;
      const m = showModal(`<h3>${icon("key")}${t("access_title")}</h3>
        <p class="muted" style="margin-top:0">${esc(b.dataset.name)} — ${t("access_hint")}</p>
        <div class="cred"><span>${t("site")}</span><b>${esc(link)}</b></div>
        <div class="cred"><span>${t("login_word")}</span><b>${esc(r.login)}</b></div>
        <div class="cred"><span>${t("password")}</span><b class="mono">${esc(r.password)}</b></div>
        <div class="save-bar"><button class="primary" id="copy-cred">${icon("copy")}${t("copy")}</button></div>`);
      $("#copy-cred", m).onclick = async () => {
        try { await navigator.clipboard.writeText(`${t("appName")}
${link}
${t("login_word")}: ${r.login}
${t("password")}: ${r.password}`); toast(t("copied")); }
        catch { toast(t("error"), "bad"); }
      };
      load();
      return;
    }
    if (b.dataset.del && confirm(t("confirm_delete"))) {
      await api(`/api/students/${b.dataset.del}`, { method: "DELETE" }); load();
    }
    if (b.dataset.rename) {
      const name = prompt(t("new_name"), b.dataset.name);
      if (name && name.trim()) {
        await api(`/api/students/${b.dataset.rename}`, { method: "PUT", body: { name, phone: b.dataset.phone } });
        toast(t("saved")); load();
      }
    }
  };
  load();
}

// ---------- Arizalar ----------
async function applications() {
  const link = `${location.origin}/apply`;
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card"><div id="app-list"></div></div>
      <div class="card">
        <p class="muted" style="margin-top:0">${t("applications_hint")}</p>
        <div class="link-box">${icon("link")} <a href="/apply" target="_blank">${esc(link)}</a></div>
        <h3 style="margin-top:22px">${icon("plus")}${t("add_application")}</h3>
        <form id="app-form">
          <div class="field"><label>${t("name")}</label><input name="name" required /></div>
          <div class="field"><label>${t("phone")}</label><input name="phone" /></div>
          <div class="field"><label>${t("note")}</label><textarea name="note"></textarea></div>
          <button class="primary" type="submit">${t("add")}</button>
        </form>
      </div>
    </div>`;
  const pill = { new: "amber", accepted: "green", rejected: "red" };
  const load = async () => {
    const list = await api("/api/applications");
    refreshBadge();
    $("#app-list").innerHTML = list.length ? `<table><thead><tr><th>${t("name")}</th><th>${t("phone")}</th><th>${t("note")}</th><th>${t("status")}</th><th></th></tr></thead><tbody>
      ${list.map((a) => `<tr><td><b>${esc(a.name)}</b><br><small class="muted">${fmtDate(a.created_at)}</small></td>
        <td class="muted">${esc(a.phone)}</td><td>${esc(a.note)}</td>
        <td><span class="pill ${pill[a.status]}">${t("st_" + a.status)}</span></td>
        <td><div class="actions">${a.status === "new" ? `<button class="sm primary" data-act="accept" data-id="${a.id}">${icon("ok")}${t("accept")}</button>
          <button class="sm" data-act="reject" data-id="${a.id}">${icon("x")}${t("reject")}</button>` : ""}
          <button class="sm danger" data-act="del" data-id="${a.id}" aria-label="${t("delete")}">${icon("trash")}</button></div></td></tr>`).join("")}
      </tbody></table>` : `<div class="empty">${t("no_applications")}</div>`;
  };
  $("#app-list").onclick = async (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    if (b.dataset.act === "del") {
      if (!confirm(t("confirm_delete"))) return;
      await api(`/api/applications/${b.dataset.id}`, { method: "DELETE" });
    } else {
      await api(`/api/applications/${b.dataset.id}/${b.dataset.act}`, { method: "POST" });
      toast(t("saved"));
    }
    load();
  };
  $("#app-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    await api("/api/applications", { method: "POST", body: f });
    e.target.reset(); load();
  };
  load();
}

// ---------- Uy vazifalari ----------
async function homework() {
  const nl = nextLesson();
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card"><div id="hw-list"></div></div>
      <div class="card"><h3>${icon("plus")}${t("add_homework")}</h3>
        <form id="hw-form">
          <div class="field"><label>${t("hw_title")}</label><input name="title" required maxlength="120" /></div>
          <div class="field"><label>${t("hw_desc")}</label><textarea name="description"></textarea></div>
          <div class="field"><label>${t("hw_due")}</label><input type="date" name="due_date" required value="${iso(nl.days === 0 ? new Date(today().getTime() + 86400000 * 2) : nl.date)}" /></div>
          <button class="primary" type="submit">${t("add")}</button>
        </form>
      </div>
    </div>`;
  const load = async () => {
    const list = await api("/api/homework");
    refreshBadge();
    const td = iso(today());
    $("#hw-list").innerHTML = list.length ? list.map((h) => `
      <div class="hw-item" data-hw="${h.id}">
        <div style="flex:1;min-width:0">
          <div class="hw-top"><b>${esc(h.title)}</b>
            <span class="pill ${h.due_date < td ? "red" : "green"}">${h.due_date < td ? t("overdue") : t("active")}</span>
            ${h.unchecked ? `<span class="pill amber">${t("unchecked")}: ${h.unchecked}</span>` : ""}</div>
          ${h.description ? `<div class="muted" style="margin:6px 0;white-space:pre-wrap">${esc(h.description)}</div>` : ""}
          <div class="hw-meta"><small class="muted">${t("hw_due")}: ${fmtDate(h.due_date)}</small>
            <div class="bar mini"><i style="width:${h.total ? (100 * h.submitted) / h.total : 0}%"></i></div>
            <small class="muted">${t("submitted")}: ${h.submitted} / ${h.total}</small></div>
          <div class="subs hidden"></div>
        </div>
        <div class="actions" style="flex-direction:column">
          <button class="sm" data-subs="${h.id}" ${h.submitted ? "" : "disabled"}>${icon("chevron")}${t("answers")}</button>
          <button class="sm danger" data-del="${h.id}" aria-label="${t("delete")}">${icon("trash")}</button>
        </div></div>`).join("") : `<div class="empty">${t("no_homework")}</div>`;
  };
  const loadSubs = async (item, hid) => {
    const subs = await api(`/api/homework/${hid}/submissions`);
    item.querySelector(".subs").innerHTML = subs.map((s) => `
      <div class="subm" data-sub="${s.id}">
        <div class="sub-head"><b>${esc(s.name)}</b><small class="muted">${fmtDate(s.submitted_at)}</small></div>
        <div class="answer">${esc(s.answer)}</div>
        <div class="grade-row">
          <div class="grades">${[1, 2, 3, 4, 5].map((g) => `<button class="sm${s.grade === g ? " sel" : ""}" data-grade="${g}">${g}</button>`).join("")}</div>
          <input class="comment" placeholder="${t("comment_ph")}" value="${esc(s.comment)}" maxlength="300" />
        </div>
      </div>`).join("");
  };
  $("#hw-form").onsubmit = async (e) => {
    e.preventDefault();
    await api("/api/homework", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
    e.target.title.value = ""; e.target.description.value = ""; toast(t("saved")); load();
  };
  $("#hw-list").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const item = b.closest(".hw-item");
    if (b.dataset.del && confirm(t("confirm_delete"))) { await api(`/api/homework/${b.dataset.del}`, { method: "DELETE" }); load(); }
    if (b.dataset.subs) {
      const box = item.querySelector(".subs");
      b.classList.toggle("open", box.classList.toggle("hidden") === false);
      if (!box.classList.contains("hidden")) await loadSubs(item, b.dataset.subs);
    }
    if (b.dataset.grade) {
      const sub = b.closest(".subm");
      sub.querySelectorAll("[data-grade]").forEach((x) => x.classList.toggle("sel", x === b));
      await saveGrade(sub);
      toast(t("graded")); refreshBadge();
    }
  };
  // Baho va izoh bitta navbat orqali saqlanadi — bir vaqtda ikki so'rov bir-birini bosib ketmaydi
  const saveGrade = (sub) => {
    sub._q = (sub._q || Promise.resolve()).then(() => {
      const sel = sub.querySelector("[data-grade].sel");
      return api(`/api/submissions/${sub.dataset.sub}`, { method: "PUT",
        body: { grade: sel ? +sel.dataset.grade : null, comment: sub.querySelector(".comment").value } });
    });
    return sub._q;
  };
  $("#hw-list").onchange = (e) => {
    if (!e.target.classList.contains("comment")) return;
    const sub = e.target.closest(".subm");
    setTimeout(async () => { await saveGrade(sub); toast(t("saved")); }, 150);
  };
  load();
}

// ---------- E'lonlar ----------
async function announcements() {
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card"><div id="ann-list"></div></div>
      <div class="card"><h3>${icon("plus")}${t("ann_add")}</h3>
        <form id="ann-form">
          <div class="field"><label>${t("ann_title")}</label><input name="title" required maxlength="120" /></div>
          <div class="field"><label>${t("ann_body")}</label><textarea name="body" maxlength="2000" rows="5"></textarea></div>
          <label class="check-row"><input type="checkbox" name="pinned" /> ${t("ann_pin")}</label>
          <button class="primary" type="submit">${icon("megaphone")}${t("ann_publish")}</button>
        </form>
      </div>
    </div>`;
  const load = async () => {
    const list = await api("/api/announcements");
    $("#ann-list").innerHTML = list.length ? list.map((a) => `
      <article class="ann${a.pinned ? " pinned" : ""}">
        <div class="ann-head"><b>${esc(a.title)}</b>${a.pinned ? `<span class="pill amber">${t("ann_pinned")}</span>` : ""}
          <small class="muted">${fmtDate(a.created_at)}</small></div>
        ${a.body ? `<p>${esc(a.body)}</p>` : ""}
        <div class="actions" style="justify-content:flex-start">
          <button class="sm" data-pin="${a.id}" data-v="${a.pinned ? 0 : 1}">${icon("pin")}${a.pinned ? t("ann_unpin") : t("ann_pin")}</button>
          <button class="sm danger" data-del="${a.id}" aria-label="${t("delete")}">${icon("trash")}</button>
        </div>
      </article>`).join("") : `<div class="empty">${t("no_announcements")}</div>`;
  };
  $("#ann-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    await api("/api/announcements", { method: "POST", body: { title: f.title.value, body: f.body.value, pinned: f.pinned.checked } });
    f.reset(); toast(t("saved")); load();
  };
  $("#ann-list").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.pin) await api(`/api/announcements/${b.dataset.pin}/pin`, { method: "PUT", body: { pinned: b.dataset.v === "1" } });
    if (b.dataset.del) { if (!confirm(t("confirm_delete"))) return; await api(`/api/announcements/${b.dataset.del}`, { method: "DELETE" }); }
    load();
  };
  load();
}

// ---------- Materiallar ----------
function readAsDataURL(file) {
  return new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = bad; r.readAsDataURL(file); });
}
async function materials() {
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card"><div id="mat-list"></div></div>
      <div class="card"><h3>${icon("plus")}${t("mat_add")}</h3>
        <form id="mat-form">
          <div class="field"><label>${t("mat_title")}</label><input name="title" required maxlength="150" /></div>
          <div class="field"><label>${t("mat_link")}</label><input name="url" type="url" placeholder="https://" maxlength="500" /></div>
          <div class="field"><label>${t("mat_file")}</label><input name="file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp,.zip,.mp3" /></div>
          <div class="field"><label>${t("mat_note")}</label><textarea name="note" maxlength="1000" rows="3"></textarea></div>
          <div class="field"><label>${t("mat_lesson")}</label><input name="lesson_date" type="date" /></div>
          <p class="muted" style="font-size:13px;margin-top:0">${t("mat_hint")}</p>
          <button class="primary" type="submit">${t("add")}</button>
        </form>
      </div>
    </div>`;
  const load = async () => {
    const list = await api("/api/materials");
    $("#mat-list").innerHTML = list.length ? list.map((m) => materialHtml(m, true)).join("") : `<div class="empty">${t("no_materials")}</div>`;
  };
  $("#mat-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, file = f.file.files[0], btn = $("button[type=submit]", f);
    if (!f.url.value.trim() && !file) { toast(t("mat_need"), "bad"); return; }
    if (file && file.size > 8 * 1024 * 1024) { toast(t("err_file_too_large"), "bad"); return; }
    btn.disabled = true; btn.textContent = t("mat_uploading");
    try {
      const body = { title: f.title.value, url: f.url.value.trim(), note: f.note.value, lesson_date: f.lesson_date.value || null };
      if (file) body.file = { name: file.name, data: await readAsDataURL(file) };
      await api("/api/materials", { method: "POST", body });
      f.reset(); toast(t("saved")); load();
    } finally { btn.disabled = false; btn.textContent = t("add"); }
  };
  $("#mat-list").onclick = async (e) => {
    const b = e.target.closest("button[data-del]"); if (!b || !confirm(t("confirm_delete"))) return;
    await api(`/api/materials/${b.dataset.del}`, { method: "DELETE" }); load();
  };
  load();
}

// ---------- Testlar ----------
async function quizzes() {
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card"><div id="qz-list"></div></div>
      <div class="card"><h3>${icon("plus")}${t("quiz_new")}</h3>
        <form id="qz-form">
          <div class="field"><label>${t("quiz_title")}</label><input name="title" required maxlength="120" /></div>
          <div class="field"><label>${t("quiz_desc")}</label><textarea name="description" maxlength="1000" rows="2"></textarea></div>
          <div class="field"><label>${t("quiz_due")}</label><input name="due_date" type="date" /></div>
          <p class="muted" style="font-size:13px">${t("quiz_correct_hint")}</p>
          <div id="qz-qs"></div>
          <button type="button" class="sm" id="qz-addq">${icon("plus")}${t("quiz_add_q")}</button>
          <div class="save-bar"><button class="primary" type="submit">${t("quiz_create")}</button></div>
        </form>
      </div>
    </div>`;
  let seq = 0;
  const optRow = (qn, val = "") => `<div class="qz-opt"><input type="radio" name="c${qn}" aria-label="${t("quiz_right")}" />
    <input class="qz-o" maxlength="200" placeholder="${t("quiz_opt")}" value="${esc(val)}" />
    <button type="button" class="sm icon-only" data-rmopt aria-label="${t("delete")}">${icon("x")}</button></div>`;
  const addQ = () => {
    const qn = ++seq;
    $("#qz-qs").insertAdjacentHTML("beforeend", `<fieldset class="qz-q" data-q="${qn}">
      <div class="qz-q-head"><b>${t("quiz_q")} <span class="qz-num"></span></b>
        <button type="button" class="sm danger" data-rmq aria-label="${t("quiz_delete_q")}">${icon("trash")}</button></div>
      <textarea class="qz-text" rows="2" maxlength="500" placeholder="${t("quiz_q")}"></textarea>
      <div class="qz-opts">${optRow(qn)}${optRow(qn)}</div>
      <button type="button" class="sm" data-addopt>${icon("plus")}${t("quiz_add_opt")}</button></fieldset>`);
    renumber();
  };
  const renumber = () => document.querySelectorAll("#qz-qs .qz-q").forEach((q, i) => ($(".qz-num", q).textContent = i + 1));
  $("#qz-addq").onclick = addQ;
  $("#qz-qs").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const q = b.closest(".qz-q");
    if (b.hasAttribute("data-addopt")) { if (q.querySelectorAll(".qz-opt").length < 6) $(".qz-opts", q).insertAdjacentHTML("beforeend", optRow(q.dataset.q)); }
    if (b.hasAttribute("data-rmopt")) { if (q.querySelectorAll(".qz-opt").length > 2) b.closest(".qz-opt").remove(); }
    if (b.hasAttribute("data-rmq")) { if (document.querySelectorAll("#qz-qs .qz-q").length > 1) { q.remove(); renumber(); } }
  };
  addQ();
  $("#qz-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, questions = [];
    for (const q of document.querySelectorAll("#qz-qs .qz-q")) {
      const text = $(".qz-text", q).value.trim();
      const opts = [...q.querySelectorAll(".qz-opt")];
      const options = opts.map((o) => $(".qz-o", o).value.trim());
      const correct = opts.findIndex((o) => $("input[type=radio]", o).checked);
      if (!text) { $(".qz-text", q).focus(); toast(t("quiz_q") + "?", "bad"); return; }
      if (options.some((o) => !o)) { toast(t("err_bad_option"), "bad"); return; }
      if (correct < 0) { toast(t("quiz_need_correct"), "bad"); q.scrollIntoView({ block: "center" }); return; }
      questions.push({ text, options, correct });
    }
    await api("/api/quizzes", { method: "POST", body: { title: f.title.value, description: f.description.value, due_date: f.due_date.value || null, questions } });
    toast(t("saved")); f.reset(); $("#qz-qs").innerHTML = ""; addQ(); load();
  };
  const load = async () => {
    const list = await api("/api/quizzes");
    $("#qz-list").innerHTML = list.length ? list.map((q) => `
      <article class="qz-item" data-qz="${q.id}">
        <div class="hw-top"><b>${esc(q.title)}</b>
          <span class="pill ${q.published ? "green" : "amber"}">${q.published ? t("quiz_open") : t("quiz_hidden")}</span></div>
        <div class="hw-meta"><small class="muted">${t("quiz_questions", { n: q.questions })}${q.due_date ? ` · ${t("hw_due")}: ${fmtDate(q.due_date)}` : ""}</small>
          <small class="muted">${t("quiz_taken", { a: q.attempts, b: q.students })}${q.avg_pct !== null ? ` · ${t("quiz_avg", { p: q.avg_pct })}` : ""}</small></div>
        <div class="actions" style="justify-content:flex-start;margin-top:8px">
          <button class="sm" data-res="${q.id}" ${q.attempts ? "" : "disabled"}>${icon("chevron")}${t("quiz_results")}</button>
          <button class="sm" data-pub="${q.id}" data-v="${q.published ? 0 : 1}">${q.published ? t("quiz_hide") : t("quiz_show")}</button>
          <button class="sm danger" data-del="${q.id}" aria-label="${t("delete")}">${icon("trash")}</button>
        </div>
        <div class="qz-res hidden"></div>
      </article>`).join("") : `<div class="empty">${t("no_quizzes")}</div>`;
  };
  const loadRes = async (box, id) => {
    const d = await api(`/api/quizzes/${id}`);
    box.innerHTML = `<table><tbody>${d.results.map((r) => `<tr><td>${esc(r.name)}</td>
      <td>${r.score === null ? `<span class="muted">${t("quiz_not_taken")}</span>` : `<b>${r.score}</b><span class="muted">/${r.total}</span> · ${Math.round((100 * r.score) / r.total)}%`}</td>
      <td style="text-align:right">${r.score === null ? "" : `<button class="sm" data-retake="${r.student_id}" data-quiz="${id}">${t("quiz_retake")}</button>`}</td></tr>`).join("")}</tbody></table>`;
  };
  $("#qz-list").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const item = b.closest(".qz-item");
    if (b.dataset.res) { const box = $(".qz-res", item); b.classList.toggle("open", box.classList.toggle("hidden") === false); if (!box.classList.contains("hidden")) await loadRes(box, b.dataset.res); return; }
    if (b.dataset.retake) { if (!confirm(t("quiz_retake_confirm"))) return; await api(`/api/quizzes/${b.dataset.quiz}/attempts/${b.dataset.retake}`, { method: "DELETE" }); toast(t("saved")); load(); return; }
    if (b.dataset.pub) await api(`/api/quizzes/${b.dataset.pub}/publish`, { method: "PUT", body: { published: b.dataset.v === "1" } });
    if (b.dataset.del) { if (!confirm(t("confirm_delete"))) return; await api(`/api/quizzes/${b.dataset.del}`, { method: "DELETE" }); }
    load();
  };
  load();
}

// ---------- Kalendar ----------
async function calendar() { calendarPage(await api("/api/homework")); }

// ---------- Profil ----------
async function profile() {
  const p = state.profile;
  view().innerHTML = `<div class="grid" style="gap:16px">
    <div class="card" style="max-width:560px">
    <div class="profile"><div class="avatar big">${esc(p.name[0]?.toUpperCase() || "U")}</div>
      <div><h2>${esc(p.name)}</h2><div class="muted">@${esc(p.username)}</div>
      <small class="muted">${t("registered")}: ${fmtDate(p.registered_at)}</small></div></div>
    <form id="pf">
      <div class="field"><label>${t("name")}</label><input name="name" value="${esc(p.name)}" required maxlength="80" /></div>
      <div class="field"><label>${t("username")} (${t("login_word")})</label><input name="username" value="${esc(p.username)}" required maxlength="40" /></div>
      <div class="field"><label>${t("registered")}</label><input value="${fmtDate(p.registered_at)}" disabled /></div>
      <div class="save-bar"><button type="button" id="pf-cancel">${t("cancel")}</button><button class="primary" type="submit">${t("save")}</button></div>
    </form></div>
    ${passkeysCardHtml()}
    ${passwordCardHtml()}</div>`;
  $("#pf-cancel").onclick = () => profile();
  $("#pf").onsubmit = async (e) => {
    e.preventDefault();
    state.profile = await api("/api/profile", { method: "PUT", body: Object.fromEntries(new FormData(e.target)) });
    renderMe(); toast(t("saved")); profile();
  };
  bindPasswordForm("/api/profile/password", async () => { state.profile = await api("/api/profile"); });
  bindPasskeys(async () => { state.profile = await api("/api/profile"); });
}

// ---------- Sozlamalar ----------
function settings() { settingsPage("/api/settings"); }

// ================== START ==================
(async function init() {
  await bootPortal("/api/profile");
  renderMe();
  route();
  refreshBadge();
})();
