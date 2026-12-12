"""AI O'rganamiz — bir tugma bilan ishga tushirish.

Antigravity / VS Code: shu faylni oching va yuqori o'ngdagi ▶ (Run Python File) tugmasini bosing.
Terminal:              python3 run.py            (Chrome ham ochiladi)
                       python3 run.py --no-browser

Nima qiladi: venv yaratadi (bo'lmasa), paketlarni o'rnatadi, baza bo'lmasa demo
ma'lumot qo'shadi, serverni ishga tushiradi va Chrome'da ustoz hamda o'quvchi
kirish sahifalarini ochadi. Faqat standart kutubxonadan foydalanadi.
"""
import os
import platform
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = 8000
URLS = [f"http://127.0.0.1:{PORT}/login", f"http://127.0.0.1:{PORT}/login?role=student"]
WIN = platform.system() == "Windows"
VENV_PY = ROOT / "venv" / ("Scripts/python.exe" if WIN else "bin/python")


def server_up() -> bool:
    try:
        urllib.request.urlopen(URLS[0], timeout=1)
        return True
    except Exception:
        return False


def open_chrome() -> None:
    for _ in range(60):
        if server_up():
            break
        time.sleep(0.5)
    if platform.system() == "Darwin":
        if subprocess.call(["open", "-a", "Google Chrome", *URLS]) == 0:
            return
    for url in URLS:
        webbrowser.open_new_tab(url)


def main() -> None:
    os.chdir(ROOT)
    want_browser = "--no-browser" not in sys.argv

    if server_up():
        print("Server allaqachon ishlayapti.")
        if want_browser:
            open_chrome()
        return

    if not VENV_PY.exists():
        print("venv yaratilmoqda...")
        subprocess.check_call([sys.executable, "-m", "venv", "venv"])
    print("Paketlar tekshirilmoqda...")
    subprocess.check_call([str(VENV_PY), "-m", "pip", "install", "-q", "-r", "requirements.txt"])
    if not (ROOT / "crm.db").exists():
        subprocess.check_call([str(VENV_PY), "seed.py"])

    print(f"\n  Ustoz:     http://127.0.0.1:{PORT}\n  O'quvchi:  http://127.0.0.1:{PORT}/student\n")
    if want_browser:
        threading.Thread(target=open_chrome, daemon=True).start()
    try:
        subprocess.call([str(VENV_PY), "-m", "uvicorn", "main:app", "--reload", "--port", str(PORT)])
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
