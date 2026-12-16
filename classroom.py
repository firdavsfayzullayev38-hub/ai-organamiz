"""Guruh uchun: e'lonlar, dars materiallari (havola/fayl) va testlar."""
import base64
import json
import re
import secrets
from datetime import date, datetime
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from database import UPLOADS, get_conn
from main import require_student, require_teacher, rows, student_session, teacher_session

router = APIRouter()
t_dep = [Depends(require_teacher)]
MAX_FILE = 8 * 1024 * 1024
FILE_EXT = {"pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "jpg", "jpeg", "png", "webp", "zip", "mp3"}
MAT_DIR = UPLOADS / "materials"


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


# ================== E'lonlar ==================
class AnnouncementIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    body: str = Field("", max_length=2000)
    pinned: bool = False


class PinIn(BaseModel):
    pinned: bool


@router.get("/api/announcements", dependencies=t_dep)
def list_announcements():
    with get_conn() as c:
        return rows(c.execute("SELECT * FROM announcements ORDER BY pinned DESC, id DESC"))


@router.post("/api/announcements", status_code=201, dependencies=t_dep)
def add_announcement(a: AnnouncementIn):
    with get_conn() as c:
        cur = c.execute("INSERT INTO announcements (title, body, pinned, created_at) VALUES (?, ?, ?, ?)",
                        (a.title.strip(), a.body.strip(), int(a.pinned), now()))
    return {"id": cur.lastrowid}


@router.put("/api/announcements/{aid}/pin", dependencies=t_dep)
def pin_announcement(aid: int, p: PinIn):
    with get_conn() as c:
        if not c.execute("UPDATE announcements SET pinned = ? WHERE id = ?", (int(p.pinned), aid)).rowcount:
            raise HTTPException(404, "Not found")
    return {"ok": True}


@router.delete("/api/announcements/{aid}", dependencies=t_dep)
def del_announcement(aid: int):
    with get_conn() as c:
        c.execute("DELETE FROM announcements WHERE id = ?", (aid,))
    return {"ok": True}


@router.get("/api/me/announcements")
def my_announcements(sid: int = Depends(require_student)):
    with get_conn() as c:
        return rows(c.execute("SELECT id, title, body, pinned, created_at FROM announcements ORDER BY pinned DESC, id DESC LIMIT 50"))


# ================== Materiallar ==================
class FileIn(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    data: str                       # data:...;base64,....


class MaterialIn(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    note: str = Field("", max_length=1000)
    url: str = Field("", max_length=500)
    lesson_date: Optional[date] = None
    file: Optional[FileIn] = None


MAT_COLS = "id, title, note, url, file_name, file_size, lesson_date, created_at"


@router.get("/api/materials", dependencies=t_dep)
def list_materials():
    with get_conn() as c:
        return rows(c.execute(f"SELECT {MAT_COLS} FROM materials ORDER BY COALESCE(lesson_date, substr(created_at,1,10)) DESC, id DESC"))


@router.post("/api/materials", status_code=201, dependencies=t_dep)
def add_material(m: MaterialIn):
    url = m.url.strip()
    if url and not re.match(r"^https?://\S+$", url, re.I):
        raise HTTPException(400, "Bad link")
    if not url and not m.file:
        raise HTTPException(400, "Link or file required")
    path = name = None
    size = None
    if m.file:
        ext = m.file.name.rsplit(".", 1)[-1].lower() if "." in m.file.name else ""
        if ext not in FILE_EXT:
            raise HTTPException(400, "File type not allowed")
        mm = re.match(r"^data:[\w/+.-]*;base64,(.+)$", m.file.data, re.S)
        if not mm:
            raise HTTPException(400, "Bad file")
        data = base64.b64decode(mm.group(1), validate=False)
        if len(data) > MAX_FILE:
            raise HTTPException(400, "File too large")
        MAT_DIR.mkdir(parents=True, exist_ok=True)
        path = f"materials/{secrets.token_hex(10)}.{ext}"
        (UPLOADS / path).write_bytes(data)
        name = re.sub(r"[\\/\x00-\x1f]", "_", m.file.name)[:150]
        size = len(data)
    with get_conn() as c:
        cur = c.execute(
            "INSERT INTO materials (title, note, url, file_path, file_name, file_size, lesson_date, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (m.title.strip(), m.note.strip(), url, path, name, size,
             m.lesson_date.isoformat() if m.lesson_date else None, now()))
    return {"id": cur.lastrowid}


@router.delete("/api/materials/{mid}", dependencies=t_dep)
def del_material(mid: int):
    with get_conn() as c:
        r = c.execute("SELECT file_path FROM materials WHERE id = ?", (mid,)).fetchone()
        c.execute("DELETE FROM materials WHERE id = ?", (mid,))
    if r and r["file_path"]:
        (UPLOADS / r["file_path"]).unlink(missing_ok=True)
    return {"ok": True}


@router.get("/api/me/materials")
def my_materials(sid: int = Depends(require_student)):
    return list_materials()


@router.get("/api/materials/{mid}/file")
def material_file(mid: int, t: Optional[dict] = Depends(teacher_session), s: Optional[dict] = Depends(student_session)):
    if not t and not s:
        raise HTTPException(401, "Login required")
    with get_conn() as c:
        r = c.execute("SELECT file_path, file_name FROM materials WHERE id = ?", (mid,)).fetchone()
    if not r or not r["file_path"]:
        raise HTTPException(404, "Not found")
    path = UPLOADS / r["file_path"]
    if not path.is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(path, headers={
        "Content-Disposition": f"attachment; filename*=UTF-8''{quote(r['file_name'] or path.name)}",
        "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff"})


# ================== Testlar ==================
class QuestionIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    options: list[str] = Field(min_length=2, max_length=6)
    correct: int = Field(ge=0)


class QuizIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field("", max_length=1000)
    due_date: Optional[date] = None
    published: bool = True
    questions: list[QuestionIn] = Field(min_length=1, max_length=50)


class PublishIn(BaseModel):
    published: bool


class AnswersIn(BaseModel):
    answers: list[Optional[int]] = Field(max_length=50)


@router.get("/api/quizzes", dependencies=t_dep)
def list_quizzes():
    with get_conn() as c:
        return rows(c.execute("""
            SELECT q.*, (SELECT COUNT(*) FROM quiz_questions WHERE quiz_id = q.id) AS questions,
                   (SELECT COUNT(*) FROM quiz_attempts WHERE quiz_id = q.id) AS attempts,
                   (SELECT ROUND(AVG(100.0 * score / total)) FROM quiz_attempts WHERE quiz_id = q.id) AS avg_pct,
                   (SELECT COUNT(*) FROM students) AS students
            FROM quizzes q ORDER BY q.id DESC"""))


@router.post("/api/quizzes", status_code=201, dependencies=t_dep)
def add_quiz(q: QuizIn):
    for qq in q.questions:
        opts = [o.strip() for o in qq.options]
        if any(not o or len(o) > 200 for o in opts):
            raise HTTPException(400, "Bad option")
        if qq.correct >= len(opts):
            raise HTTPException(400, "Bad correct answer")
    with get_conn() as c:
        cur = c.execute("INSERT INTO quizzes (title, description, due_date, published, created_at) VALUES (?,?,?,?,?)",
                        (q.title.strip(), q.description.strip(), q.due_date.isoformat() if q.due_date else None, int(q.published), now()))
        qid = cur.lastrowid
        for i, qq in enumerate(q.questions):
            c.execute("INSERT INTO quiz_questions (quiz_id, position, text, options, correct) VALUES (?,?,?,?,?)",
                      (qid, i, qq.text.strip(), json.dumps([o.strip() for o in qq.options], ensure_ascii=False), qq.correct))
    return {"id": qid}


def load_questions(c, qid: int, with_correct: bool) -> list[dict]:
    out = []
    for r in c.execute("SELECT id, text, options, correct FROM quiz_questions WHERE quiz_id = ? ORDER BY position", (qid,)):
        d = {"id": r["id"], "text": r["text"], "options": json.loads(r["options"])}
        if with_correct:
            d["correct"] = r["correct"]
        out.append(d)
    return out


@router.get("/api/quizzes/{qid}", dependencies=t_dep)
def quiz_detail(qid: int):
    with get_conn() as c:
        q = c.execute("SELECT * FROM quizzes WHERE id = ?", (qid,)).fetchone()
        if not q:
            raise HTTPException(404, "Not found")
        results = rows(c.execute("""
            SELECT s.id AS student_id, s.name, a.score, a.total, a.submitted_at
            FROM students s LEFT JOIN quiz_attempts a ON a.student_id = s.id AND a.quiz_id = ?
            ORDER BY a.score IS NULL, a.score DESC, s.name""", (qid,)))
        return {**dict(q), "questions": load_questions(c, qid, True), "results": results}


@router.put("/api/quizzes/{qid}/publish", dependencies=t_dep)
def publish_quiz(qid: int, p: PublishIn):
    with get_conn() as c:
        if not c.execute("UPDATE quizzes SET published = ? WHERE id = ?", (int(p.published), qid)).rowcount:
            raise HTTPException(404, "Not found")
    return {"ok": True}


@router.delete("/api/quizzes/{qid}", dependencies=t_dep)
def del_quiz(qid: int):
    with get_conn() as c:
        c.execute("DELETE FROM quizzes WHERE id = ?", (qid,))
    return {"ok": True}


@router.delete("/api/quizzes/{qid}/attempts/{sid}", dependencies=t_dep)
def reset_attempt(qid: int, sid: int):
    with get_conn() as c:
        c.execute("DELETE FROM quiz_attempts WHERE quiz_id = ? AND student_id = ?", (qid, sid))
    return {"ok": True}


@router.get("/api/me/quizzes")
def my_quizzes(sid: int = Depends(require_student)):
    with get_conn() as c:
        return rows(c.execute("""
            SELECT q.id, q.title, q.description, q.due_date, q.created_at,
                   (SELECT COUNT(*) FROM quiz_questions WHERE quiz_id = q.id) AS questions,
                   a.score, a.total, a.submitted_at
            FROM quizzes q LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.student_id = ?
            WHERE q.published = 1 ORDER BY q.id DESC""", (sid,)))


def open_quiz(c, qid: int):
    q = c.execute("SELECT * FROM quizzes WHERE id = ? AND published = 1", (qid,)).fetchone()
    if not q:
        raise HTTPException(404, "Not found")
    return q


@router.get("/api/me/quizzes/{qid}")
def my_quiz(qid: int, sid: int = Depends(require_student)):
    with get_conn() as c:
        q = open_quiz(c, qid)
        a = c.execute("SELECT answers, score, total, submitted_at FROM quiz_attempts WHERE quiz_id = ? AND student_id = ?", (qid, sid)).fetchone()
        base = {"id": q["id"], "title": q["title"], "description": q["description"], "due_date": q["due_date"]}
        if a:   # topshirilgan: to'g'ri javoblarni ko'rsatamiz
            return {**base, "questions": load_questions(c, qid, True), "attempt": {**dict(a), "answers": json.loads(a["answers"])}}
        return {**base, "questions": load_questions(c, qid, False), "attempt": None}   # javoblar oldindan berilmaydi


@router.post("/api/me/quizzes/{qid}/submit")
def submit_quiz(qid: int, body: AnswersIn, sid: int = Depends(require_student)):
    with get_conn() as c:
        q = open_quiz(c, qid)
        if q["due_date"] and q["due_date"] < date.today().isoformat():
            raise HTTPException(400, "Quiz closed")
        qs = load_questions(c, qid, True)
        answers = (body.answers + [None] * len(qs))[: len(qs)]
        score = sum(1 for qq, ans in zip(qs, answers) if ans is not None and ans == qq["correct"])
        try:
            c.execute("INSERT INTO quiz_attempts (quiz_id, student_id, answers, score, total, submitted_at) VALUES (?,?,?,?,?,?)",
                      (qid, sid, json.dumps(answers), score, len(qs), now()))
        except Exception:
            raise HTTPException(400, "Already submitted")
    return {"score": score, "total": len(qs)}
