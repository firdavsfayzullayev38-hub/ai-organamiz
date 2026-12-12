"""Demo ma'lumotlar: python seed.py  (bazani to'ldiradi, sinab ko'rish uchun)."""
import random
from datetime import date, timedelta

from database import get_conn, hash_password, init_db

NAMES = ["Aziz Karimov", "Madina Yusupova", "Jasur Toshmatov", "Dilnoza Rahimova",
         "Sardor Aliyev", "Malika Ergasheva", "Bekzod Nurmatov", "Kamola Sobirova",
         "Otabek Xolmatov", "Nilufar Qodirova"]

from database import PRODUCTION

if PRODUCTION:
    raise SystemExit("Serverda (CRM_ENV=production) demo ma'lumot qo'shilmaydi.")

init_db()
with get_conn() as c:
    if c.execute("SELECT COUNT(*) FROM students").fetchone()[0]:
        print("Baza bo'sh emas — seed o'tkazib yuborildi.")
        raise SystemExit
    now = date.today().isoformat()
    ids = [c.execute("INSERT INTO students (name, phone, created_at) VALUES (?, ?, ?)",
                     (n, f"+99890{random.randint(1000000, 9999999)}", now)).lastrowid for n in NAMES]
    d, lessons = date.today(), []
    while len(lessons) < 12:
        d -= timedelta(days=1)
        if d.weekday() in (1, 3, 5):
            lessons.append(d)
    for day in lessons:
        for sid in ids:
            c.execute("INSERT INTO attendance (student_id, date, present) VALUES (?, ?, ?)",
                      (sid, day.isoformat(), int(random.random() < 0.82)))
    month = date.today().strftime("%Y-%m")
    for sid in ids[:6]:
        c.execute("INSERT INTO payments (student_id, month, paid) VALUES (?, ?, 1)", (sid, month))
    c.execute("INSERT INTO homework (title, description, due_date, created_at) VALUES (?, ?, ?, ?)",
              ("Unit 5 — mashqlar 1-4", "Kitobdagi mashqlarni bajaring",
               (date.today() + timedelta(days=3)).isoformat(), now))
    hw_old = c.execute("INSERT INTO homework (title, description, due_date, created_at) VALUES (?, ?, ?, ?)",
                       ("Prompt yozish: 5 ta misol", "ChatGPT uchun 5 xil prompt yozing va natijani solishtiring",
                        (date.today() - timedelta(days=2)).isoformat(), now)).lastrowid
    for sid, g in zip(ids[:5], [5, 4, None, 5, None]):
        c.execute("INSERT INTO submissions (homework_id, student_id, answer, submitted_at, grade) VALUES (?, ?, ?, ?, ?)",
                  (hw_old, sid, "1) Rol bering... 2) Misol keltiring... 3) Formatni ayting...", now, g))
    # Demo o'quvchi kirishi: aziz / aziz123
    c.execute("UPDATE students SET login = 'aziz', password_hash = ? WHERE id = ?", (hash_password("aziz123"), ids[0]))
    c.execute("INSERT INTO applications (name, phone, note, created_at) VALUES (?, ?, ?, ?)",
              ("Shoxrux Mirzayev", "+998901112233", "Kechki guruhga yozilmoqchi", now))
print("Demo ma'lumotlar qo'shildi ✅")
print("Ustoz:    ustoz / ustoz123")
print("O'quvchi: aziz / aziz123  ->  http://127.0.0.1:8000/student")
