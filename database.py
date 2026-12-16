"""SQLite ma'lumotlar bazasi: jadvallar, migratsiyalar va parollar."""
import hashlib
import os
import secrets
import sqlite3
from datetime import date
from pathlib import Path

# CRM_ENV=production  -> haqiqiy ishlatish: demo yo'q, standart parol yo'q
PRODUCTION = os.environ.get("CRM_ENV", "").lower() == "production"
DB_PATH = Path(os.environ.get("CRM_DB") or Path(__file__).parent / "crm.db")
UPLOADS = DB_PATH.parent / "uploads"     # to'lov cheklari rasmlari
DEFAULT_TEACHER_PASSWORD = "ustoz123"   # faqat kompyuterda sinash uchun


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


# ---------- parollar (pbkdf2, qo'shimcha kutubxonasiz) ----------
def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000).hex()
    return f"{salt}${h}"


def check_password(password: str, stored: str | None) -> bool:
    if not stored or "$" not in stored:
        return False
    salt, h = stored.split("$", 1)
    test = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000).hex()
    return secrets.compare_digest(test, h)


SCHEMA = """
CREATE TABLE IF NOT EXISTS teacher (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL,
    username TEXT NOT NULL,
    registered_at TEXT NOT NULL,
    theme TEXT NOT NULL DEFAULT 'dark',
    lang TEXT NOT NULL DEFAULT 'uz',
    font TEXT NOT NULL DEFAULT 'Inter'
);

CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    present INTEGER NOT NULL,
    UNIQUE (student_id, date)
);

CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    month TEXT NOT NULL,           -- 'YYYY-MM'
    paid INTEGER NOT NULL,
    UNIQUE (student_id, month)
);

CREATE TABLE IF NOT EXISTS homework (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    due_date TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    note TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new',   -- new / accepted / rejected
    created_at TEXT NOT NULL
);

-- o'quvchi topshirgan uy vazifalari
CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    homework_id INTEGER NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    answer TEXT NOT NULL,
    submitted_at TEXT NOT NULL,
    grade INTEGER,                 -- 1..5, ustoz qo'yadi
    comment TEXT DEFAULT '',
    UNIQUE (homework_id, student_id)
);

-- "Men to'ladim" arizalari (kartaga o'tkazma, ustoz tasdiqlaydi)
CREATE TABLE IF NOT EXISTS pay_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    month TEXT NOT NULL,
    amount INTEGER NOT NULL,          -- so'm
    note TEXT DEFAULT '',
    receipt TEXT,                     -- chek rasmi fayl nomi (uploads/ ichida)
    status TEXT NOT NULL DEFAULT 'pending',   -- pending / approved / rejected
    reason TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    decided_at TEXT
);

-- Onlayn to'lovlar (Click / Payme / Uzum)
CREATE TABLE IF NOT EXISTS online_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    month TEXT NOT NULL,
    amount INTEGER NOT NULL,          -- so'm
    provider TEXT NOT NULL,           -- payme / click / uzum
    status TEXT NOT NULL DEFAULT 'new',   -- new / pending / paid / cancelled
    ext_id TEXT,                      -- to'lov tizimidagi tranzaksiya ID
    state INTEGER DEFAULT 0,          -- Payme holati: 1, 2, -1, -2
    create_time INTEGER DEFAULT 0,    -- ms (Payme)
    perform_time INTEGER DEFAULT 0,
    cancel_time INTEGER DEFAULT 0,
    reason INTEGER,
    created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_online_ext ON online_orders(provider, ext_id);

-- Face ID / barmoq izi kalitlari (WebAuthn passkeys). Yuz rasmi saqlanmaydi —
-- faqat qurilma bergan ochiq kalit.
CREATE TABLE IF NOT EXISTS passkeys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,               -- teacher / student
    user_id INTEGER NOT NULL,
    cred_id TEXT NOT NULL UNIQUE,     -- base64url
    public_key BLOB NOT NULL,
    sign_count INTEGER NOT NULL DEFAULT 0,
    transports TEXT DEFAULT '',
    name TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    last_used TEXT
);

-- WebAuthn bir martalik "challenge"lari (5 daqiqa amal qiladi)
CREATE TABLE IF NOT EXISTS wa_challenges (
    token TEXT PRIMARY KEY,
    challenge TEXT NOT NULL,
    role TEXT NOT NULL,
    user_id INTEGER,
    purpose TEXT NOT NULL,            -- register / login / mfa
    created_at INTEGER NOT NULL
);

-- e'lonlar guruhga
CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

-- dars materiallari: havola yoki fayl
CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    file_path TEXT,                -- uploads/materials/... (tasodifiy nom)
    file_name TEXT,                -- asl nomi (yuklab olishda)
    file_size INTEGER,
    lesson_date TEXT,
    created_at TEXT NOT NULL
);

-- testlar
CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    due_date TEXT,
    published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    text TEXT NOT NULL,
    options TEXT NOT NULL,         -- JSON ro'yxat
    correct INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    answers TEXT NOT NULL,         -- JSON ro'yxat
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    submitted_at TEXT NOT NULL,
    UNIQUE (quiz_id, student_id)
);

-- kirish sessiyalari (ustoz va o'quvchilar)
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    role TEXT NOT NULL,            -- teacher / student
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL
);
"""

# Eski bazaga yangi ustunlarni qo'shish (ma'lumotlar saqlanib qoladi)
MIGRATIONS = {
    "teacher": {
        "password_hash": "TEXT",
        "price": "INTEGER NOT NULL DEFAULT 0",      # oylik to'lov, so'm
        "card_number": "TEXT NOT NULL DEFAULT ''",
        "card_holder": "TEXT NOT NULL DEFAULT ''",
    },
    "students": {
        "login": "TEXT",
        "password_hash": "TEXT",
        "theme": "TEXT NOT NULL DEFAULT 'dark'",
        "lang": "TEXT NOT NULL DEFAULT 'uz'",
        "font": "TEXT NOT NULL DEFAULT 'Inter'",
    },
}


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(SCHEMA)
        for table, cols in MIGRATIONS.items():
            have = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})")}
            for col, typ in cols.items():
                if col not in have:
                    conn.execute(f"ALTER TABLE {table} ADD COLUMN {col} {typ}")
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_students_login ON students(login)")
        if not conn.execute("SELECT 1 FROM teacher WHERE id = 1").fetchone():
            conn.execute(
                "INSERT INTO teacher (id, name, username, registered_at) VALUES (1, ?, ?, ?)",
                ("Ustoz", "ustoz", date.today().isoformat()),
            )
        row = conn.execute("SELECT password_hash FROM teacher WHERE id = 1").fetchone()
        # Serverda (production) standart parol qo'yilmaydi: `python manage.py setpass` bilan o'rnatiladi
        if not row["password_hash"] and not PRODUCTION:
            conn.execute("UPDATE teacher SET password_hash = ? WHERE id = 1",
                         (hash_password(DEFAULT_TEACHER_PASSWORD),))


def uses_default_password() -> bool:
    with get_conn() as conn:
        row = conn.execute("SELECT password_hash FROM teacher WHERE id = 1").fetchone()
    return check_password(DEFAULT_TEACHER_PASSWORD, row["password_hash"])
