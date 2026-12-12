// ================== AI O'rganamiz — o'quvchi kabineti ==================
const me = () => state.profile;

function renderMe() {
  const p = me();
  $("#me").innerHTML = `<div class="avatar">${esc(p.name[0]?.toUpperCase() || "U")}</div>
    <div><b>${esc(p.name.split(" ")[0])}</b><small>@${esc(p.login || "")}</small></div>`;
}

async function refreshBadge() {
  const d = await api("/api/me/dashboard");
  const b = $("#hw-badge");
  b.textContent = d.homework_todo;
  b.classList.toggle("hidden", !d.homework_todo);
  return d;
}

const PAGES = { dashboard, homework, attendance, payments, calendar, profile, settings, help: helpPage };
const route = createRouter(PAGES, "dashboard", { dashboard: "nav_overview" });

const firstName = () => esc(me().name.split(" ")[0]);

// ---------- Umumiy ko'rinish ----------
async function dashboard() {
  const d = await refreshBadge();
  const nl = nextLesson();
  const bars = d.recent.map((r, i) => `<i class="${r.present ? "y" : ""}" style="animation-delay:${i * 40}ms" title="${shortDate(r.date)}"></i>`).join("");
  const big = nl.days === 0
    ? `<span class="big word">${t("today")}</span>`
    : `<span class="big" data-count="${nl.days}">0</span>`;
  view().innerHTML = `
    <div class="dash">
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
      </div>

      <a class="card tile" href="#homework" style="text-decoration:none;color:inherit">
        <div class="label">${icon("book")}${t("homework_todo")}</div>
        <div class="value" data-count="${d.homework_todo}">0</div>
        <div class="sub">${d.homework_todo ? t("open_tasks") : t("all_done")}</div>
      </a>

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
async function attendance() {
  const [list, d] = await Promise.all([api("/api/me/attendance"), api("/api/me/dashboard")]);
  view().innerHTML = `
    <div class="grid two-col">
      <div class="card"><h3>${icon("pulse")}${t("attendance_history")}</h3>
        ${list.length ? `<div class="history">${list.map((r) => `<div class="${r.present ? "y" : "n"}"><b>${shortDate(r.date)}</b>
          <span class="pill ${r.present ? "green" : "red"}">${r.present ? t("present") : t("absent")}</span></div>`).join("")}</div>`
          : `<div class="empty">${t("no_attendance")}</div>`}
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
  const list = await api("/api/me/payments");
  const map = Object.fromEntries(list.map((p) => [p.month, p.paid]));
  // ro'yxatdan o'tgan oydan hozirgacha (eng ko'pi 12 oy)
  const months = [], cur = today(); cur.setDate(1);
  const start = me().created_at.slice(0, 7);
  for (let i = 0; i < 12; i++) {
    const m = `${cur.getFullYear()}-${pad(cur.getMonth() + 1)}`;
    if (m < start && months.length) break;
    months.push(m); cur.setMonth(cur.getMonth() - 1);
  }
  view().innerHTML = `<div class="card"><h3>${icon("wallet")}${t("payments_history")}</h3>
    <div class="history">${months.map((m) => {
      const [y, mm] = m.split("-").map(Number), ok = !!map[m];
      return `<div class="${ok ? "y" : "n"}"><b>${t("months")[mm - 1]}</b><small class="muted">${y}</small><br>
        <span class="pill ${ok ? "green" : "red"}" style="margin-top:8px">${ok ? t("paid") : t("unpaid")}</span></div>`;
    }).join("")}</div></div>`;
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
    ${passwordCardHtml()}</div>`;
  bindPasswordForm("/api/me/password");
}

// ---------- Sozlamalar ----------
function settings() { settingsPage("/api/me/settings"); }

// ================== START ==================
(async function init() {
  await bootPortal("/api/me");
  renderMe();
  route();
})();
