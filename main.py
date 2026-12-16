"""AI O'rganamiz — FastAPI backend (ustoz CRM + o'quvchi kabineti).

Ishga tushirish:  uvicorn main:app --reload
Ustoz:     http://127.0.0.1:8000          (login: ustoz / ustoz123 — profilda o'zgartiring)
Ishga tushirish oson yo'li:  ./start.sh
O'quvchi:  http://127.0.0.1:8000/student  (login va parolni ustoz beradi)
"""
import mimetypes
import re
import secrets
import time
from collections import defaultdict, deque
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Cookie, Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from database import PRODUCTION, check_password, get_conn, hash_password, init_db, uses_default_password

BASE = Path(__file__).parent
STATIC = BASE / "static"
LESSON_WEEKDAYS = {1, 3, 5}  # seshanba, payshanba, shanba (Python: Mon=0)
FONTS = [
    "Inter", "Roboto", "Montserrat", "Open Sans", "Nunito", "Rubik", "Manrope",
    "PT Sans", "Fira Sans", "Ubuntu", "Exo 2", "Comfortaa", "Lora",
    "Merriweather", "JetBrains Mono",
]
COOKIES = {"teacher": "sid_t", "student": "sid_s"}  # alohida: bitta brauzerda ikkalasi ham kirishi mumkin

mimetypes.add_type("application/manifest+json", ".webmanifest")
app = FastAPI(title="AI O'rganamiz", docs_url=None if PRODUCTION else "/docs",
              redoc_url=None, openapi_url=None if PRODUCTION else "/openapi.json")

# Parol tanlashdan himoya: 10 daqiqa ichida bitta login uchun 8 ta, bitta IP uchun 40 ta xato
# (o'quv markazida hamma bitta IP orqali kirishi mumkin, shuning uchun IP limiti kattaroq)
FAILS: dict[str, deque] = defaultdict(deque)
FAIL_WINDOW = 600


def _too_many(key: str, limit: int) -> bool:
    q, now_ = FAILS[key], time.time()
    while q and now_ - q[0] > FAIL_WINDOW:
        q.popleft()
    return len(q) >= limit
init_db()


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def rows(cur) -> list[dict]:
    return [dict(r) for r in cur.fetchall()]


STUDENT_COLS = "id, name, phone, created_at, login"


# ================== Sessiyalar ==================
def _session(token: Optional[str], role: str) -> Optional[dict]:
    if not token:
        return None
    with get_conn() as c:
        r = c.execute("SELECT role, user_id FROM sessions WHERE token = ? AND role = ?", (token, role)).fetchone()
    return dict(r) if r else None


def teacher_session(token: Optional[str] = Cookie(None, alias=COOKIES["teacher"])) -> Optional[dict]:
    return _session(token, "teacher")


def student_session(token: Optional[str] = Cookie(None, alias=COOKIES["student"])) -> Optional[dict]:
    return _session(token, "student")


def require_teacher(s: Optional[dict] = Depends(teacher_session)) -> dict:
    if not s:
        raise HTTPException(401, "Login required")
    return s


def require_student(s: Optional[dict] = Depends(student_session)) -> int:
    if not s:
        raise HTTPException(401, "Login required")
    return s["user_id"]


# ================== Schemas ==================
class LoginIn(BaseModel):
    role: str = Field(pattern="^(teacher|student)$")
    login: str
    password: str


class PasswordIn(BaseModel):
    old: str
    new: str = Field(min_length=6, max_length=64)


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    username: str = Field(min_length=1, max_length=40)


class SettingsIn(BaseModel):
    theme: str = Field(pattern="^(light|dark)$")
    lang: str = Field(pattern="^(uz|ru|en)$")
    font: str


class StudentIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    phone: Optional[str] = ""


class AttendanceRecord(BaseModel):
    student_id: int
    present: bool


class AttendanceIn(BaseModel):
    date: date
    records: list[AttendanceRecord]


class PaymentIn(BaseModel):
    student_id: int
    month: str = Field(pattern=r"^\d{4}-\d{2}$")
    paid: bool


class HomeworkIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: Optional[str] = ""
    due_date: date


class ApplicationIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    phone: Optional[str] = ""
    note: Optional[str] = ""


class SubmitIn(BaseModel):
    answer: str = Field(min_length=1, max_length=5000)


class GradeIn(BaseModel):
    grade: Optional[int] = Field(None, ge=1, le=5)
    comment: Optional[str] = ""


# ================== Auth ==================
@app.post("/api/auth/login")
def login(body: LoginIn, request: Request, response: Response):
    login_ = body.login.strip().lstrip("@")
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0].strip()
    key = f"{ip}|{body.role}|{login_.lower()}"
    if _too_many(key, 8) or _too_many("ip|" + ip, 40):
        raise HTTPException(429, "Too many attempts")
    with get_conn() as c:
        if body.role == "teacher":
            r = c.execute("SELECT id, password_hash FROM teacher WHERE username = ? COLLATE NOCASE",
                          (login_,)).fetchone()
        else:
            digits = re.sub(r"\D", "", login_)
            r = c.execute("SELECT id, password_hash FROM students WHERE login = ? OR login = ?",
                          (login_.lower(), digits or "-")).fetchone()
        if not r or not check_password(body.password, r["password_hash"]):
            FAILS[key].append(time.time()); FAILS["ip|" + ip].append(time.time())
            raise HTTPException(401, "Wrong login or password")
        FAILS.pop(key, None)
        # Ustozda Face ID kaliti bo'lsa — parol yetarli emas, ikkinchi qadam talab qilinadi
        if body.role == "teacher" and c.execute(
                "SELECT 1 FROM passkeys WHERE role = 'teacher' AND user_id = ?", (r["id"],)).fetchone():
            mfa = secrets.token_urlsafe(32)
            c.execute("""INSERT INTO wa_challenges (token, challenge, role, user_id, purpose, created_at)
                         VALUES (?, '', 'teacher', ?, 'mfa-pending', ?)""", (mfa, r["id"], int(time.time())))
            response.set_cookie("mfa", mfa, httponly=True, samesite="strict", secure=PRODUCTION, max_age=300)
            return {"ok": True, "mfa": True}
    start_session(response, body.role, r["id"])
    return {"ok": True, "redirect": "/" if body.role == "teacher" else "/student"}


def start_session(response: Response, role: str, user_id: int) -> None:
    with get_conn() as c:
        old = (datetime.now() - timedelta(days=30)).isoformat(timespec="seconds")
        c.execute("DELETE FROM sessions WHERE created_at < ?", (old,))
        token = secrets.token_urlsafe(32)
        c.execute("INSERT INTO sessions (token, role, user_id, created_at) VALUES (?, ?, ?, ?)",
                  (token, role, user_id, now()))
    response.set_cookie(COOKIES[role], token, httponly=True, samesite="lax", secure=PRODUCTION,
                        max_age=60 * 60 * 24 * 30)


class LogoutIn(BaseModel):
    role: str = Field(pattern="^(teacher|student)$")


@app.post("/api/auth/logout")
def logout(body: LogoutIn, request: Request, response: Response):
    token = request.cookies.get(COOKIES[body.role])
    if token:
        with get_conn() as c:
            c.execute("DELETE FROM sessions WHERE token = ?", (token,))
    response.delete_cookie(COOKIES[body.role])
    return {"ok": True}


# ================== USTOZ API (faqat ustoz uchun) ==================
t_api = APIRouter(prefix="/api", dependencies=[Depends(require_teacher)])


@t_api.get("/profile")
def get_profile():
    with get_conn() as c:
        r = dict(c.execute("SELECT * FROM teacher WHERE id = 1").fetchone())
    r.pop("password_hash", None)
    r["default_password"] = uses_default_password()
    with get_conn() as c:
        r["passkeys"] = c.execute("SELECT COUNT(*) FROM passkeys WHERE role = 'teacher' AND user_id = 1").fetchone()[0]
    return r


@t_api.put("/profile")
def update_profile(p: ProfileIn):
    with get_conn() as c:
        c.execute("UPDATE teacher SET name = ?, username = ? WHERE id = 1",
                  (p.name.strip(), p.username.strip().lstrip("@")))
    return get_profile()


@t_api.put("/profile/password")
def teacher_password(p: PasswordIn, s: dict = Depends(require_teacher), token: Optional[str] = Cookie(None, alias=COOKIES["teacher"])):
    with get_conn() as c:
        r = c.execute("SELECT password_hash FROM teacher WHERE id = 1").fetchone()
        if not check_password(p.old, r["password_hash"]):
            raise HTTPException(400, "Wrong current password")
        c.execute("UPDATE teacher SET password_hash = ? WHERE id = 1", (hash_password(p.new),))
        # boshqa qurilmalardagi ustoz sessiyalarini yopamiz (joriysi qoladi)
        c.execute("DELETE FROM sessions WHERE role = 'teacher' AND token != ?", (token or "",))
    return {"ok": True}


@t_api.put("/settings")
def update_settings(s: SettingsIn):
    if s.font not in FONTS:
        raise HTTPException(400, "Unknown font")
    with get_conn() as c:
        c.execute("UPDATE teacher SET theme = ?, lang = ?, font = ? WHERE id = 1",
                  (s.theme, s.lang, s.font))
    return get_profile()


# ---------- Students ----------
@t_api.get("/students")
def list_students(q: str = ""):
    with get_conn() as c:
        return rows(c.execute(
            f"SELECT {STUDENT_COLS}, password_hash IS NOT NULL AS has_access FROM students "
            "WHERE name LIKE ? ORDER BY name COLLATE NOCASE", (f"%{q.strip()}%",)))


@t_api.post("/students", status_code=201)
def add_student(s: StudentIn):
    with get_conn() as c:
        cur = c.execute("INSERT INTO students (name, phone, created_at) VALUES (?, ?, ?)",
                        (s.name.strip(), (s.phone or "").strip(), now()))
        return dict(c.execute(f"SELECT {STUDENT_COLS} FROM students WHERE id = ?", (cur.lastrowid,)).fetchone())


@t_api.put("/students/{sid}")
def update_student(sid: int, s: StudentIn):
    with get_conn() as c:
        cur = c.execute("UPDATE students SET name = ?, phone = ? WHERE id = ?",
                        (s.name.strip(), (s.phone or "").strip(), sid))
        if cur.rowcount == 0:
            raise HTTPException(404, "Student not found")
        return dict(c.execute(f"SELECT {STUDENT_COLS} FROM students WHERE id = ?", (sid,)).fetchone())


@t_api.delete("/students/{sid}")
def delete_student(sid: int):
    with get_conn() as c:
        if c.execute("DELETE FROM students WHERE id = ?", (sid,)).rowcount == 0:
            raise HTTPException(404, "Student not found")
        c.execute("DELETE FROM sessions WHERE role = 'student' AND user_id = ?", (sid,))
        c.execute("DELETE FROM passkeys WHERE role = 'student' AND user_id = ?", (sid,))
    return {"ok": True}


@t_api.post("/students/{sid}/access")
def give_access(sid: int):
    """O'quvchiga login va yangi parol beradi. Parol faqat shu javobda ko'rinadi."""
    with get_conn() as c:
        st = c.execute("SELECT * FROM students WHERE id = ?", (sid,)).fetchone()
        if not st:
            raise HTTPException(404, "Student not found")
        login_ = st["login"]
        if not login_:
            digits = re.sub(r"\D", "", st["phone"] or "")
            taken = digits and c.execute("SELECT 1 FROM students WHERE login = ?", (digits,)).fetchone()
            login_ = digits if digits and not taken else f"student{sid}"
        password = "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(8))
        c.execute("UPDATE students SET login = ?, password_hash = ? WHERE id = ?",
                  (login_, hash_password(password), sid))
        c.execute("DELETE FROM sessions WHERE role = 'student' AND user_id = ?", (sid,))
        c.execute("DELETE FROM passkeys WHERE role = 'student' AND user_id = ?", (sid,))   # yangi parol = to'liq qayta tiklash
    return {"login": login_, "password": password}


# ---------- Attendance ----------
@t_api.get("/attendance")
def get_attendance(day: date):
    with get_conn() as c:
        return rows(c.execute(
            "SELECT student_id, present FROM attendance WHERE date = ?", (day.isoformat(),)))


@t_api.post("/attendance")
def save_attendance(a: AttendanceIn):
    if a.date.weekday() not in LESSON_WEEKDAYS:
        raise HTTPException(400, "No lesson on this day")
    if a.date > date.today() + timedelta(days=1):   # server UTC, Toshkent +5
        raise HTTPException(400, "Future date")
    with get_conn() as c:
        for r in a.records:
            c.execute(
                """INSERT INTO attendance (student_id, date, present) VALUES (?, ?, ?)
                   ON CONFLICT(student_id, date) DO UPDATE SET present = excluded.present""",
                (r.student_id, a.date.isoformat(), int(r.present)))
    return {"ok": True}


class AttendanceCellIn(BaseModel):
    student_id: int
    date: date
    present: bool | None = None   # None = belgini o'chirish


def lesson_dates_in(month: str) -> list[date]:
    try:
        y, m = map(int, month.split("-"))
        d = date(y, m, 1)
    except ValueError:
        raise HTTPException(400, "Bad month")
    out = []
    while d.month == m:
        if d.weekday() in LESSON_WEEKDAYS:
            out.append(d)
        d += timedelta(days=1)
    return out


@t_api.get("/attendance/month")
def attendance_month(month: str):
    dates = lesson_dates_in(month)
    with get_conn() as c:
        recs = rows(c.execute(
            "SELECT student_id, date, present FROM attendance WHERE date LIKE ? ORDER BY date",
            (month + "-%",)))
    return {"month": month, "dates": [d.isoformat() for d in dates], "records": recs}


@t_api.put("/attendance/cell")
def attendance_cell(a: AttendanceCellIn):
    if a.date.weekday() not in LESSON_WEEKDAYS:
        raise HTTPException(400, "No lesson on this day")
    if a.date > date.today() + timedelta(days=1):   # server UTC, Toshkent +5
        raise HTTPException(400, "Future date")
    with get_conn() as c:
        if not c.execute("SELECT 1 FROM students WHERE id = ?", (a.student_id,)).fetchone():
            raise HTTPException(404, "Student not found")
        if a.present is None:
            c.execute("DELETE FROM attendance WHERE student_id = ? AND date = ?",
                      (a.student_id, a.date.isoformat()))
        else:
            c.execute(
                """INSERT INTO attendance (student_id, date, present) VALUES (?, ?, ?)
                   ON CONFLICT(student_id, date) DO UPDATE SET present = excluded.present""",
                (a.student_id, a.date.isoformat(), int(a.present)))
    return {"ok": True}


@t_api.get("/attendance/stats")
def attendance_stats(limit: int = 12):
    with get_conn() as c:
        data = rows(c.execute(
            """SELECT date, SUM(present) AS present, COUNT(*) AS total
               FROM attendance GROUP BY date ORDER BY date DESC LIMIT ?""", (limit,)))
    return list(reversed(data))


# ---------- Payments ----------
@t_api.get("/payments")
def get_payments(month: str):
    with get_conn() as c:
        return rows(c.execute(
            """SELECT s.id AS student_id, s.name, COALESCE(p.paid, 0) AS paid
               FROM students s LEFT JOIN payments p ON p.student_id = s.id AND p.month = ?
               ORDER BY s.name COLLATE NOCASE""", (month,)))


@t_api.post("/payments")
def set_payment(p: PaymentIn):
    with get_conn() as c:
        c.execute(
            """INSERT INTO payments (student_id, month, paid) VALUES (?, ?, ?)
               ON CONFLICT(student_id, month) DO UPDATE SET paid = excluded.paid""",
            (p.student_id, p.month, int(p.paid)))
    return {"ok": True}


# ---------- Homework ----------
@t_api.get("/homework")
def list_homework():
    with get_conn() as c:
        return rows(c.execute(
            """SELECT h.*, (SELECT COUNT(*) FROM submissions s WHERE s.homework_id = h.id) AS submitted,
                      (SELECT COUNT(*) FROM submissions s WHERE s.homework_id = h.id AND s.grade IS NULL) AS unchecked,
                      (SELECT COUNT(*) FROM students) AS total
               FROM homework h ORDER BY due_date DESC, id DESC"""))


@t_api.post("/homework", status_code=201)
def add_homework(h: HomeworkIn):
    with get_conn() as c:
        c.execute("INSERT INTO homework (title, description, due_date, created_at) VALUES (?, ?, ?, ?)",
                  (h.title.strip(), (h.description or "").strip(), h.due_date.isoformat(), now()))
    return {"ok": True}


@t_api.delete("/homework/{hid}")
def delete_homework(hid: int):
    with get_conn() as c:
        c.execute("DELETE FROM homework WHERE id = ?", (hid,))
    return {"ok": True}


@t_api.get("/homework/{hid}/submissions")
def homework_submissions(hid: int):
    with get_conn() as c:
        return rows(c.execute(
            """SELECT sub.*, st.name FROM submissions sub JOIN students st ON st.id = sub.student_id
               WHERE sub.homework_id = ? ORDER BY sub.submitted_at""", (hid,)))


@t_api.put("/submissions/{sub_id}")
def grade_submission(sub_id: int, g: GradeIn):
    with get_conn() as c:
        if c.execute("UPDATE submissions SET grade = ?, comment = ? WHERE id = ?",
                     (g.grade, (g.comment or "").strip(), sub_id)).rowcount == 0:
            raise HTTPException(404, "Submission not found")
    return {"ok": True}


# ---------- Applications ----------
@t_api.get("/applications")
def list_applications():
    with get_conn() as c:
        return rows(c.execute(
            "SELECT * FROM applications ORDER BY status = 'new' DESC, created_at DESC"))


@t_api.post("/applications/{aid}/accept")
def accept_application(aid: int):
    with get_conn() as c:
        app_row = c.execute("SELECT * FROM applications WHERE id = ?", (aid,)).fetchone()
        if not app_row:
            raise HTTPException(404, "Application not found")
        if app_row["status"] != "accepted":
            c.execute("INSERT INTO students (name, phone, created_at) VALUES (?, ?, ?)",
                      (app_row["name"], app_row["phone"], now()))
            c.execute("UPDATE applications SET status = 'accepted' WHERE id = ?", (aid,))
    return {"ok": True}


@t_api.post("/applications/{aid}/reject")
def reject_application(aid: int):
    with get_conn() as c:
        c.execute("UPDATE applications SET status = 'rejected' WHERE id = ?", (aid,))
    return {"ok": True}


@t_api.delete("/applications/{aid}")
def delete_application(aid: int):
    with get_conn() as c:
        c.execute("DELETE FROM applications WHERE id = ?", (aid,))
    return {"ok": True}


# ---------- Dashboard ----------
@t_api.get("/dashboard")
def dashboard():
    month = date.today().strftime("%Y-%m")
    with get_conn() as c:
        students = c.execute("SELECT COUNT(*) FROM students").fetchone()[0]
        paid = c.execute("SELECT COUNT(*) FROM payments WHERE month = ? AND paid = 1", (month,)).fetchone()[0]
        new_apps = c.execute("SELECT COUNT(*) FROM applications WHERE status = 'new'").fetchone()[0]
        att = c.execute("SELECT SUM(present), COUNT(*) FROM attendance").fetchone()
        homework = c.execute("SELECT COUNT(*) FROM homework WHERE due_date >= ?",
                             (date.today().isoformat(),)).fetchone()[0]
        unchecked = c.execute("SELECT COUNT(*) FROM submissions WHERE grade IS NULL").fetchone()[0]
        pay_pending = c.execute("SELECT COUNT(*) FROM pay_requests WHERE status = 'pending'").fetchone()[0]
    rate = round(100 * (att[0] or 0) / att[1]) if att[1] else 0
    return {"students": students, "paid": paid, "unpaid": max(students - paid, 0),
            "new_applications": new_apps, "attendance_rate": rate, "active_homework": homework,
            "unchecked": unchecked, "pay_pending": pay_pending}


app.include_router(t_api)


# ---------- Shared / public ----------
@app.get("/api/fonts")
def get_fonts():
    return FONTS


@app.post("/api/applications", status_code=201)
def add_application(a: ApplicationIn):
    """Ommaviy: /apply sahifasidan yoki ustoz tomonidan."""
    with get_conn() as c:
        c.execute("INSERT INTO applications (name, phone, note, created_at) VALUES (?, ?, ?, ?)",
                  (a.name.strip(), (a.phone or "").strip(), (a.note or "").strip(), now()))
    return {"ok": True}


# ================== O'QUVCHI API ==================
s_api = APIRouter(prefix="/api/me")


@s_api.get("")
def me(sid: int = Depends(require_student)):
    with get_conn() as c:
        st = dict(c.execute(f"SELECT {STUDENT_COLS}, theme, lang, font FROM students WHERE id = ?",
                            (sid,)).fetchone())
        st["teacher"] = c.execute("SELECT name FROM teacher WHERE id = 1").fetchone()["name"]
        st["group_size"] = c.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    return st


@s_api.put("/settings")
def my_settings(s: SettingsIn, sid: int = Depends(require_student)):
    if s.font not in FONTS:
        raise HTTPException(400, "Unknown font")
    with get_conn() as c:
        c.execute("UPDATE students SET theme = ?, lang = ?, font = ? WHERE id = ?", (s.theme, s.lang, s.font, sid))
    return me(sid)


@s_api.put("/password")
def my_password(p: PasswordIn, sid: int = Depends(require_student)):
    with get_conn() as c:
        r = c.execute("SELECT password_hash FROM students WHERE id = ?", (sid,)).fetchone()
        if not check_password(p.old, r["password_hash"]):
            raise HTTPException(400, "Wrong current password")
        c.execute("UPDATE students SET password_hash = ? WHERE id = ?", (hash_password(p.new), sid))
    return {"ok": True}


@app.get("/healthz")
def healthz():
    return {"ok": True}


@s_api.get("/dashboard")
def my_dashboard(sid: int = Depends(require_student)):
    today_ = date.today().isoformat()
    with get_conn() as c:
        att = c.execute("SELECT SUM(present), COUNT(*) FROM attendance WHERE student_id = ?", (sid,)).fetchone()
        group = c.execute("SELECT SUM(present), COUNT(*) FROM attendance").fetchone()
        paid = c.execute("SELECT paid FROM payments WHERE student_id = ? AND month = ?",
                         (sid, today_[:7])).fetchone()
        todo = c.execute(
            """SELECT COUNT(*) FROM homework h WHERE h.due_date >= ? AND NOT EXISTS
               (SELECT 1 FROM submissions s WHERE s.homework_id = h.id AND s.student_id = ?)""",
            (today_, sid)).fetchone()[0]
        grades = c.execute("SELECT AVG(grade), COUNT(grade) FROM submissions WHERE student_id = ? AND grade IS NOT NULL",
                           (sid,)).fetchone()
        recent = rows(c.execute(
            "SELECT date, present FROM attendance WHERE student_id = ? ORDER BY date DESC LIMIT 12", (sid,)))
    pct = lambda a: round(100 * (a[0] or 0) / a[1]) if a[1] else 0
    return {"attendance_rate": pct(att), "lessons_attended": att[0] or 0, "lessons_total": att[1],
            "group_rate": pct(group), "paid": bool(paid and paid["paid"]), "homework_todo": todo,
            "avg_grade": round(grades[0], 1) if grades[0] else None, "graded": grades[1],
            "recent": list(reversed(recent))}


@s_api.get("/attendance")
def my_attendance(sid: int = Depends(require_student)):
    with get_conn() as c:
        return rows(c.execute("SELECT date, present FROM attendance WHERE student_id = ? ORDER BY date DESC", (sid,)))


@s_api.get("/payments")
def my_payments(sid: int = Depends(require_student)):
    with get_conn() as c:
        return rows(c.execute("SELECT month, paid FROM payments WHERE student_id = ? ORDER BY month DESC", (sid,)))


@s_api.get("/homework")
def my_homework(sid: int = Depends(require_student)):
    with get_conn() as c:
        return rows(c.execute(
            """SELECT h.id, h.title, h.description, h.due_date, s.answer, s.submitted_at, s.grade, s.comment
               FROM homework h LEFT JOIN submissions s ON s.homework_id = h.id AND s.student_id = ?
               ORDER BY h.due_date DESC, h.id DESC""", (sid,)))


@s_api.post("/homework/{hid}/submit")
def submit_homework(hid: int, body: SubmitIn, sid: int = Depends(require_student)):
    with get_conn() as c:
        if not c.execute("SELECT 1 FROM homework WHERE id = ?", (hid,)).fetchone():
            raise HTTPException(404, "Homework not found")
        prev = c.execute("SELECT grade FROM submissions WHERE homework_id = ? AND student_id = ?",
                         (hid, sid)).fetchone()
        if prev and prev["grade"] is not None:
            raise HTTPException(400, "Already graded")
        c.execute(
            """INSERT INTO submissions (homework_id, student_id, answer, submitted_at) VALUES (?, ?, ?, ?)
               ON CONFLICT(homework_id, student_id) DO UPDATE SET answer = excluded.answer,
               submitted_at = excluded.submitted_at""",
            (hid, sid, body.answer.strip(), now()))
    return {"ok": True}


app.include_router(s_api)


# ================== To'lovlar (karta + Click / Payme / Uzum) ==================
from billing import router as billing_router  # noqa: E402  (auth funksiyalari yuqorida aniqlangan)

app.include_router(billing_router)


# ================== Face ID (WebAuthn passkeys) ==================
from passkeys import router as passkeys_router  # noqa: E402

app.include_router(passkeys_router)

# E'lonlar, materiallar, testlar
from classroom import router as classroom_router  # noqa: E402

app.include_router(classroom_router)


# ================== Sahifalar ==================
app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.get("/login")
def login_page(role: str = "teacher", t: Optional[dict] = Depends(teacher_session), s: Optional[dict] = Depends(student_session)):
    if role == "student" and s:
        return RedirectResponse("/student")
    if role != "student" and t:
        return RedirectResponse("/")
    return FileResponse(STATIC / "login.html")


@app.get("/sw.js", include_in_schema=False)
def service_worker():
    # ildizdan berilishi kerak — shunda butun saytni qamraydi
    return FileResponse(STATIC / "sw.js", media_type="application/javascript", headers={"Cache-Control": "no-cache"})


@app.get("/apply")
def apply_page():
    return FileResponse(STATIC / "apply.html")


@app.get("/student")
def student_page(s: Optional[dict] = Depends(student_session)):
    if not s:
        return RedirectResponse("/login?role=student")
    return FileResponse(STATIC / "student.html")


@app.get("/")
def index(t: Optional[dict] = Depends(teacher_session)):
    if not t:
        return RedirectResponse("/login")
    return FileResponse(STATIC / "index.html")
