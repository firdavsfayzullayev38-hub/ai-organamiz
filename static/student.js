// ================== AI O'rganamiz — o'quvchi kabineti ==================
const me = () => state.profile;

function renderMe() {
  const p = me();
  $("#me").innerHTML = `<div class="avatar">${esc(p.name[0]?.toUpperCase() || "U")}</div>
    <div><b>${esc(p.name.split(" ")[0])}</b><small>@${esc(p.login || "")}</small></div>`;
}

async function refreshBadge() {
  const [d, qs] = await Promise.all([api("/api/me/dashboard"), api("/api/me/quizzes")]);
  const set = (id, n) => { const b = $(id); b.textContent = n; b.classList.toggle("hidden", !n); };
  set("#hw-badge", d.homework_todo);
  d.quiz_todo = qs.filter((q) => q.score === null && !(q.due_date && q.due_date < iso(today()))).length;
  set("#quiz-badge", d.quiz_todo);
  return d;
}

const PAGES = { dashboard, homework, quizzes, attendance, payments, materials, calendar, profile, settings, help: helpPage };
const route = createRouter(PAGES, "dashboard", { dashboard: "nav_overview" });

const firstName = () => esc(me().name.split(" ")[0]);

// ---------- Umumiy ko'rinish ----------
async function dashboard() {
  const [d, anns] = await Promise.all([refreshBadge(), api("/api/me/announcements")]);
  const nl = nextLesson();
  const bars = d.recent.map((r, i) => `<i class="${r.present ? "y" : ""}" style="animation-delay:${i * 40}ms" title="${shortDate(r.date)}"></i>`).join("");
  const big = nl.days === 0
    ? `<span class="big word">${t("today")}</span>`
    : `<span class="big" data-count="${nl.days}">0</span>`;
  const annHtml = anns.length ? `<section class="card ann-tile"><h3>${icon("megaphone")}${t("ann_card")}</h3>
      ${anns.slice(0, 3).map((a) => `<article class="ann${a.pinned ? " pinned" : ""}"><div class="ann-head"><b>${esc(a.title)}</b>
        ${a.pinned ? `<span class="pill amber">${t("ann_pinned")}</span>` : ""}<small class="muted">${fmtDate(a.created_at)}</small></div>
        ${a.body ? `<p>${esc(a.body)}</p>` : ""}</article>`).join("")}</section>` : "";
  view().innerHTML = `
    <div class="dash">
      ${annHtml}
      <section class="card s-hero">
        <div>
          <h2>${t("hello", { name: firstName() })}</h2>
          <div class="teacher">${t("your_teacher")}: ${esc(me().teacher)} · ${t("group_members", { n: me().group_size })}</div>
        </div>
        <div class="countdown">
          ${big}
          <div><div class="muted" style="font-size:13px">${t("next_lesson")}</div>
            <b>${nl.days === 0 ? t("lesson_today") : nl.days === 1 ? t("tomorrow") : t("in_days", { n: nl.days })}</b>
            <div class="muted" style="font-size:13px">${fmtDate(iso(nl.date))}</div></div>
        </div>
        ${d.recent.length ? `<div><div class="muted" style="font-size:13px;margin-bottom:8px">${t("last_lessons")}</div><div class="dots">${bars}</div></div>` : ""}
      </section>

      <div class="card tile">
        <div class="label">${icon("target")}${t("my_attendance")}</div>
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 70 70"><defs><linearGradient id="ringGrad"><stop offset="0" stop-color="#2DD4BF"/><stop offset="1" stop-color="#38BDF8"/></linearGradient></defs>
            <circle class="bg" cx="35" cy="35" r="30"/><circle class="fg" cx="35" cy="35" r="30" data-pct="${d.attendance_rate}"/></svg>
          <div class="value" style="margin:0"><span data-count="${d.attendance_rate}">0</span><small>%</small></div>
        </div>
        <div class="sub">${t("group_avg")}: ${d.group_rate}%</div>
      </div>

      <div class="card tile pay-tile ${d.paid ? "" : "unpaid"}">
        <div class="label">${icon("wallet")}${t("payment_month")}</div>
        <div class="big-status" style="color:var(--${d.paid ? "green" : "red"})"><span class="dot"></span>${d.paid ? t("paid") : t("unpaid")}</div>
        <div class="sub">${d.paid ? t("months")[today().getMonth()] : t("pay_remind")}</div>
        ${d.paid ? "" : `<a class="primary sm btn-link" href="#payments">${t("pay_btn")}</a>`}
      </div>

      <a class="card tile" href="#homework" style="text-decoration:none;color:inherit">
        <div class="label">${icon("book")}${t("homework_todo")}</div>
        <div class="value" data-count="${d.homework_todo}">0</div>
        <div class="sub">${d.homework_todo ? t("open_tasks") : t("all_done")}</div>
      </a>

      ${d.quiz_todo ? `<a class="card tile" href="#quizzes" style="text-decoration:none;color:inherit">
        <div class="label">${icon("quiz")}${t("nav_quizzes")}</div>
        <div class="value" data-count="${d.quiz_todo}">0</div>
        <div class="sub">${t("quiz_todo", { n: d.quiz_todo })}</div></a>` : ""}

      <div class="card tile">
        <div class="label">${icon("star")}${t("avg_grade")}</div>
        <div class="value">${d.avg_grade ?? "—"}${d.avg_grade ? "<small> / 5</small>" : ""}</div>
        <div class="sub">${d.graded ? t("graded_count", { n: d.graded }) : t("no_grades")}</div>
      </div>
    </div>`;
  countUp(view());
  requestAnimationFrame(() => view().querySelectorAll(".ring .fg").forEach((el) => (el.style.strokeDashoffset = 188.5 * (1 - el.dataset.pct / 100))));
}

// ---------- Uy vazifalari ----------
async function homework() {
  let filter = "todo";
  view().innerHTML = `<div class="filters" role="tablist">
      <button data-f="todo">${t("homework_todo")}</button><button data-f="done">${t("submitted")}</button><button data-f="all">${t("all_word")}</button>
    </div><div id="tasks"></div>`;
  const td = iso(today());
  const status = (h) => (h.grade != null ? "done" : h.answer ? "sent" : h.due_date < td ? "late" : "todo");
  const load = async () => {
    const list = await api("/api/me/homework");
    view().querySelectorAll("[data-f]").forEach((b) => b.classList.toggle("sel", b.dataset.f === filter));
    const shown = list.filter((h) => filter === "all" || (filter === "todo" ? !h.answer : !!h.answer));
    $("#tasks").innerHTML = shown.length ? shown.map((h) => {
      const st = status(h);
      const pill = { done: `<span class="pill green">${t("grade")}: ${h.grade}</span>`, sent: `<span class="pill amber">${t("waiting_grade")}</span>`,
        late: `<span class="pill red">${t("overdue")}</span>`, todo: `<span class="pill green">${t("active")}</span>` }[st];
      return `<article class="task ${st === "sent" ? "done" : st}" data-id="${h.id}">
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
          <div><h4>${esc(h.title)}</h4>
            <div class="meta">${pill}<small class="muted">${icon("clock")} ${t("hw_due")}: ${fmtDate(h.due_date)}</small></div></div>
          ${h.grade != null ? `<div class="grade-big">${h.grade}</div>` : ""}
        </div>
        ${h.description ? `<div class="muted" style="white-space:pre-wrap">${esc(h.description)}</div>` : ""}
        ${h.answer ? `<div style="margin-top:12px"><small class="muted">${t("your_answer")} · ${t("submitted_on")} ${fmtDate(h.submitted_at)}</small>
          <div class="answer" style="margin-top:6px">${esc(h.answer)}</div></div>` : ""}
        ${h.comment ? `<div class="feedback"><b>${t("teacher_comment")}:</b> ${esc(h.comment)}</div>` : ""}
        ${h.grade == null ? `<form data-submit="${h.id}">
            <textarea name="answer" required maxlength="5000" placeholder="${t("answer_ph")}">${h.answer ? esc(h.answer) : ""}</textarea>
            <div class="save-bar" style="margin-top:10px"><button class="primary" type="submit">${icon("send")}${h.answer ? t("resubmit") : t("submit")}</button></div>
          </form>` : ""}
      </article>`;
    }).join("") : `<div class="card empty">${filter === "todo" ? t("all_done") + " ✓" : t("no_homework")}</div>`;
  };
  view().onclick = (e) => {
    const b = e.target.closest("[data-f]");
    if (b) { filter = b.dataset.f; load(); }
  };
  view().onsubmit = async (e) => {
    const f = e.target.closest("[data-submit]"); if (!f) return;
    e.preventDefault();
    await api(`/api/me/homework/${f.dataset.submit}/submit`, { method: "POST", body: { answer: f.answer.value } });
    toast(t("submitted_on") + " ✓"); refreshBadge(); load();
  };
  load();
}

// ---------- Davomat ----------
// Davomat oylar bo'yicha: har oy — kunlar kataklari va foiz
function monthBlocks(list) {
  const by = {};
  for (const r of list) (by[r.date.slice(0, 7)] ||= []).push(r);
  return `<div class="mon-list">${Object.keys(by).sort().reverse().map((m) => {
    const rs = by[m].sort((a, b) => a.date.localeCompare(b.date));
    const yes = rs.filter((r) => r.present).length, pct = Math.round((yes / rs.length) * 100);
    const [y, mm] = m.split("-").map(Number);
    return `<div class="mon"><div class="mon-head"><b>${t("months")[mm - 1]} ${y}</b>
        <span class="mon-pct ${pct >= 85 ? "good" : pct >= 60 ? "mid" : "bad"}">${yes}/${rs.length} · ${pct}%</span></div>
      <div class="mon-days">${rs.map((r) => `<span class="mon-day ${r.present ? "yes" : "no"}" title="${fmtDate(r.date)} — ${r.present ? t("present") : t("absent")}">
        ${+r.date.slice(8)}<i>${r.present ? "✓" : "✕"}</i></span>`).join("")}</div></div>`;
  }).join("")}</div>`;
}

async function attendance() {
  const [list, d] = await Promise.all([api("/api/me/attendance"), api("/api/me/dashboard")]);
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card"><h3>${icon("pulse")}${t("attendance_history")}</h3>
        ${list.length ? monthBlocks(list) : `<div class="empty">${t("no_attendance")}</div>`}
      </div>
      <div class="card">
        <h3>${icon("target")}${t("my_attendance")}</h3>
        <div class="ring-wrap" style="justify-content:center;margin:10px 0 18px">
          <svg class="ring" viewBox="0 0 70 70" style="width:140px;height:140px"><defs><linearGradient id="ringGrad"><stop offset="0" stop-color="#2DD4BF"/><stop offset="1" stop-color="#38BDF8"/></linearGradient></defs>
            <circle class="bg" cx="35" cy="35" r="30"/><circle class="fg" cx="35" cy="35" r="30" data-pct="${d.attendance_rate}"/></svg>
        </div>
        <div class="value" style="text-align:center;font-family:var(--display);font-size:40px;font-weight:600"><span data-count="${d.attendance_rate}">0</span>%</div>
        <p class="muted" style="text-align:center;margin:6px 0 0">${t("lessons_attended", { a: d.lessons_attended, b: d.lessons_total })}</p>
        <p class="muted" style="text-align:center;margin:4px 0 0">${t("group_avg")}: ${d.group_rate}%</p>
      </div>
    </div>`;
  countUp(view());
  requestAnimationFrame(() => view().querySelectorAll(".ring .fg").forEach((el) => (el.style.strokeDashoffset = 188.5 * (1 - el.dataset.pct / 100))));
}

// ---------- To'lovlar ----------
async function payments() {
  const b = await api("/api/me/billing");
  const pillOf = { paid: ["green", "paid"], pending: ["amber", "pay_checking"], rejected: ["red", "pay_rejected"], unpaid: ["red", "unpaid"] };
  view().innerHTML = `
    ${b.price ? `<div class="card pay-hero"><div><div class="muted">${t("monthly_fee")}</div><div class="pay-amount">${money(b.price)}</div></div>
      <div class="prov-mini">${Object.entries(b.providers).filter(([, on]) => on).map(([k]) => `<span class="prov-logo ${k}">${k[0].toUpperCase()}</span>`).join("")}</div></div>`
      : `<div class="card empty">${t("price_not_set")}</div>`}
    <div class="card" style="margin-top:16px"><h3>${icon("wallet")}${t("payments_history")}</h3>
      <div class="pay-months">${b.months.map((m) => {
        const [cls, key] = pillOf[m.status];
        const canPay = b.price && (m.status === "unpaid" || m.status === "rejected");
        return `<div class="pay-month ${m.status}">
          <div><b>${monthName(m.month)}</b><span class="pill ${cls}">${t(key)}</span>
            ${m.reason ? `<small class="muted reason">${esc(m.reason)}</small>` : ""}</div>
          ${canPay ? `<button class="primary sm" data-pay="${m.month}">${icon("wallet")}${t("pay_btn")}</button>` : ""}
        </div>`;
      }).join("")}</div></div>`;
  view().onclick = (e) => {
    const btn = e.target.closest("[data-pay]");
    if (btn) payModal(b, btn.dataset.pay);
  };
}

function payModal(b, month) {
  const online = Object.entries(b.providers).filter(([, on]) => on).map(([k]) => k);
  const names = { click: "Click", payme: "Payme", uzum: "Uzum Bank" };
  const m = showModal(`
    <h3>${icon("wallet")}${t("pay_for", { m: monthName(month) })}</h3>
    <div class="pay-amount" style="margin:4px 0 14px">${money(b.price)}</div>
    ${online.length ? `<div class="muted" style="font-size:13px;margin-bottom:8px">${t("pay_online")}</div>
      <div class="prov-btns">${online.map((k) => `<button class="prov-btn ${k}" data-online="${k}"><span class="prov-logo ${k}">${names[k][0]}</span>${names[k]}</button>`).join("")}</div>
      <div class="or"><span>${t("or_word")}</span></div>` : ""}
    ${b.card_number ? `
      <div class="muted" style="font-size:13px;margin-bottom:8px">${t("pay_card_hint")}</div>
      <div class="card-box"><div><div class="card-num">${esc(formatCard(b.card_number))}</div><small>${esc(b.card_holder)}</small></div>
        <button class="sm" id="copy-card">${icon("copy")}${t("copy")}</button></div>
      <form id="paid-form" style="margin-top:14px">
        <div class="field"><label>${t("receipt_label")}</label><input type="file" name="receipt" accept="image/*" /></div>
        <div class="field"><label>${t("note")}</label><input name="note" maxlength="300" placeholder="${t("pay_note_ph")}" /></div>
        <button class="primary" type="submit" style="width:100%">${icon("ok")}${t("i_paid")}</button>
      </form>` : (online.length ? "" : `<div class="empty">${t("card_not_set")}</div>`)}`);
  const copy = $("#copy-card", m);
  if (copy) copy.onclick = async () => {
    try { await navigator.clipboard.writeText(b.card_number.replace(/\s/g, "")); toast(t("copied")); } catch { toast(t("error"), "bad"); }
  };
  m.querySelectorAll("[data-online]").forEach((btn) => btn.onclick = async () => {
    btn.disabled = true;
    try { const r = await api(`/api/me/pay/${btn.dataset.online}`, { method: "POST", body: { month } }); location.href = r.url; }
    finally { btn.disabled = false; }
  });
  const form = $("#paid-form", m);
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      const file = form.receipt.files[0];
      const receipt = file ? await shrinkImage(file) : null;
      await api("/api/me/pay-requests", { method: "POST", body: { month, note: form.note.value, receipt } });
      m.close(); toast(t("pay_sent")); payments(); refreshBadge();
    } finally { btn.disabled = false; }
  };
}

// Chek rasmini kichraytiramiz (telefon rasmlari katta bo'ladi)
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); toast(t("err_bad_image"), "bad"); };
    img.src = url;
  });
}

// ---------- Kalendar ----------
async function calendar() {
  const hw = await api("/api/me/homework");
  calendarPage(hw.map((h) => ({ ...h, done: !!h.answer })));
}

// ---------- Profil ----------
function profile() {
  const p = me();
  view().innerHTML = `<div class="grid two-col">
    <div class="card">
      <div class="profile"><div class="avatar big">${esc(p.name[0]?.toUpperCase() || "U")}</div>
        <div><h2>${esc(p.name)}</h2><div class="muted">@${esc(p.login || "")}</div>
        <small class="muted">${t("registered")}: ${fmtDate(p.created_at)}</small></div></div>
      <div class="cred"><span>${t("login_word")}</span><b>${esc(p.login || "")}</b></div>
      <div class="cred"><span>${t("phone")}</span><b>${esc(p.phone || "—")}</b></div>
      <div class="cred"><span>${t("your_teacher")}</span><b>${esc(p.teacher)}</b></div>
      <div class="cred"><span>${t("students_in_group")}</span><b>${p.group_size}</b></div>
    </div>
    <div class="grid" style="gap:16px">${passkeysCardHtml()}${passwordCardHtml()}</div></div>`;
  bindPasswordForm("/api/me/password");
  bindPasskeys();
}


// ---------- Materiallar ----------
async function materials() {
  const list = await api("/api/me/materials");
  view().innerHTML = `<div class="card" style="max-width:860px">${list.length ? list.map((m) => materialHtml(m, false)).join("") : `<div class="empty">${t("no_materials")}</div>`}</div>`;
}

// ---------- Testlar ----------
async function quizzes() {
  const list = await api("/api/me/quizzes");
  const td = iso(today());
  view().innerHTML = `<div class="card" style="max-width:860px">${list.length ? list.map((q) => {
    const closed = q.due_date && q.due_date < td && q.score === null;
    const pill = q.score !== null ? `<span class="pill green">${t("quiz_done")}: ${q.score}/${q.total}</span>`
      : closed ? `<span class="pill red">${t("quiz_closed")}</span>` : `<span class="pill amber">${t("quiz_new")}</span>`;
    return `<article class="qz-item"><div class="hw-top"><b>${esc(q.title)}</b>${pill}</div>
      ${q.description ? `<p class="muted" style="margin:6px 0;white-space:pre-wrap">${esc(q.description)}</p>` : ""}
      <div class="hw-meta"><small class="muted">${t("quiz_questions", { n: q.questions })}${q.due_date ? ` · ${t("hw_due")}: ${fmtDate(q.due_date)}` : ""}</small></div>
      ${closed ? "" : `<div class="actions" style="justify-content:flex-start;margin-top:10px"><button class="sm ${q.score === null ? "primary" : ""}" data-open="${q.id}">${q.score === null ? t("quiz_start") : t("quiz_view")}</button></div>`}
    </article>`;
  }).join("") : `<div class="empty">${t("no_quizzes")}</div>`}</div>`;
  view().onclick = (e) => { const b = e.target.closest("button[data-open]"); if (b) { view().onclick = null; quizRun(+b.dataset.open); } };
}

async function quizRun(id) {
  const q = await api(`/api/me/quizzes/${id}`);
  const a = q.attempt;
  const qsHtml = q.questions.map((qq, i) => `<fieldset class="qz-q"><legend class="sr-only">${t("quiz_q")} ${i + 1}</legend>
    <p class="qz-q-title">${i + 1}. ${esc(qq.text)}</p>
    ${qq.options.map((o, j) => {
      if (a) {
        const mine = a.answers[i] === j, right = qq.correct === j;
        const cls = right ? "right" : mine ? "wrong" : "";
        const tag = right ? t("quiz_right") : mine ? t("quiz_your") : "";
        return `<div class="ans ${cls}">${mine ? "●" : "○"} <span>${esc(o)}</span>${tag ? `<span class="tag">${tag}</span>` : ""}</div>`;
      }
      return `<label class="ans"><input type="radio" name="q${i}" value="${j}" /><span>${esc(o)}</span></label>`;
    }).join("")}</fieldset>`).join("");
  view().innerHTML = `<div class="card quiz-run" style="max-width:760px">
    <button class="sm" id="qz-back">‹ ${t("quiz_back")}</button>
    <h2 style="margin:14px 0 4px">${esc(q.title)}</h2>
    ${q.description ? `<p class="muted" style="white-space:pre-wrap">${esc(q.description)}</p>` : ""}
    ${a ? `<div class="quiz-score"><span class="num">${a.score}/${a.total}</span><div><b>${t("quiz_score", { a: a.score, b: a.total })}</b>
      <div class="muted">${Math.round((100 * a.score) / a.total)}% · ${fmtDate(a.submitted_at)}</div></div></div>` : ""}
    <form id="qz-run">${qsHtml}${a ? "" : `<div class="save-bar"><button class="primary" type="submit">${t("quiz_submit")}</button></div>`}</form>
  </div>`;
  $("#qz-back").onclick = () => quizzes();
  if (a) return;
  $("#qz-run").onsubmit = async (e) => {
    e.preventDefault();
    const answers = q.questions.map((_, i) => { const r = document.querySelector(`input[name="q${i}"]:checked`); return r ? +r.value : null; });
    const empty = answers.filter((x) => x === null).length;
    if (!confirm(empty ? t("quiz_unanswered", { n: empty }) : t("quiz_confirm_submit"))) return;
    const r = await api(`/api/me/quizzes/${id}/submit`, { method: "POST", body: { answers } });
    toast(t("quiz_score", { a: r.score, b: r.total }));
    refreshBadge(); quizRun(id);
  };
}

// ---------- Sozlamalar ----------
function settings() { settingsPage("/api/me/settings"); }

// ================== START ==================
(async function init() {
  await bootPortal("/api/me");
  renderMe();
  route();
  refreshBadge();
})();
