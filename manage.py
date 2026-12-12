"""Boshqaruv buyruqlari (serverda ham, kompyuterda ham).

  python manage.py setpass            — ustoz parolini o'rnatish / almashtirish
  python manage.py setuser <username> — ustoz loginini o'zgartirish
  python manage.py backup             — bazaning zaxira nusxasi (backups/ papkasiga)
  python manage.py reset-passkeys     — ustozning barcha Face ID kalitlarini o'chirish
                                         (telefon yo'qolsa — keyin faqat parol bilan kiriladi)
"""
import getpass
import shutil
import sys
from datetime import datetime
from pathlib import Path

from database import DB_PATH, get_conn, hash_password, init_db


def setpass() -> None:
    p1 = getpass.getpass("Yangi ustoz paroli (kamida 6 belgi): ")
    if len(p1) < 6:
        sys.exit("Parol juda qisqa.")
    if getpass.getpass("Yana bir marta: ") != p1:
        sys.exit("Parollar mos kelmadi.")
    with get_conn() as c:
        c.execute("UPDATE teacher SET password_hash = ? WHERE id = 1", (hash_password(p1),))
        c.execute("DELETE FROM sessions WHERE role = 'teacher'")
        user = c.execute("SELECT username FROM teacher WHERE id = 1").fetchone()["username"]
    print(f"Tayyor. Login: {user}")


def setuser(name: str) -> None:
    with get_conn() as c:
        c.execute("UPDATE teacher SET username = ? WHERE id = 1", (name.strip().lstrip("@"),))
    print(f"Ustoz logini: {name}")


def backup() -> None:
    dst = Path(DB_PATH).parent / "backups"
    dst.mkdir(exist_ok=True)
    out = dst / f"crm-{datetime.now():%Y%m%d-%H%M%S}.db"
    with get_conn() as c:   # SQLite'ning xavfsiz backup API'si
        import sqlite3
        target = sqlite3.connect(out)
        c.backup(target)
        target.close()
    print(f"Zaxira: {out}")


def reset_passkeys() -> None:
    with get_conn() as c:
        n = c.execute("DELETE FROM passkeys WHERE role = 'teacher'").rowcount
        c.execute("DELETE FROM sessions WHERE role = 'teacher'")
    print(f"O'chirildi: {n} ta Face ID kaliti. Endi ustoz parol bilan kiradi va yangi Face ID qo'shadi.")


if __name__ == "__main__":
    init_db()
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "setpass":
        setpass()
    elif cmd == "setuser" and len(sys.argv) > 2:
        setuser(sys.argv[2])
    elif cmd == "backup":
        backup()
    elif cmd == "reset-passkeys":
        reset_passkeys()
    else:
        print(__doc__)
