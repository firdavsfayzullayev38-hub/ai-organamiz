#!/bin/bash
# AI O'rganamiz — bir buyruq bilan ishga tushirish (macOS / Linux)
#   bash start.sh          -> serverni ishga tushiradi
#   bash start.sh --open   -> + Chrome'da ustoz va o'quvchi kirish sahifalarini ochadi
cd "$(dirname "$0")"
[ -d venv ] || python3 -m venv venv
source venv/bin/activate
pip install -q -r requirements.txt
[ -f crm.db ] || python seed.py

if [ "$1" = "--open" ]; then
  (
    for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8000/login && break; sleep 0.5; done
    open -a "Google Chrome" "http://127.0.0.1:8000/login" "http://127.0.0.1:8000/login?role=student"
  ) &
fi

echo ""
echo "  Ustoz:     http://127.0.0.1:8000"
echo "  O'quvchi:  http://127.0.0.1:8000/student"
echo ""
exec uvicorn main:app --reload --port 8000
