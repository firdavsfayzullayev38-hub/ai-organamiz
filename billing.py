"""To'lovlar: kartaga o'tkazma ("Men to'ladim") + onlayn Click / Payme / Uzum.

Onlayn to'lov tizimlari faqat kalitlar berilganda yoqiladi (muhit o'zgaruvchilari):

  Payme:  PAYME_MERCHANT_ID, PAYME_KEY, [PAYME_TEST=1]
  Click:  CLICK_SERVICE_ID, CLICK_MERCHANT_ID, CLICK_SECRET_KEY
  Uzum:   UZUM_SERVICE_ID, UZUM_LOGIN, UZUM_PASSWORD
  Umumiy: SITE_URL=https://fedyaai.pythonanywhere.com   (to'lovdan keyin qaytish manzili)

Kalitlarni PythonAnywhere'dagi WSGI faylida os.environ[...] orqali qo'ying — GitHub'ga emas.
"""
import base64
import hashlib
import json
import os
import re
import secrets
import time
from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from database import UPLOADS, get_conn
from main import require_student, require_teacher, rows, student_session, teacher_session

router = APIRouter()
MONTH_RE = r"^\d{4}-\d{2}$"
MAX_RECEIPT = 4 * 1024 * 1024
IMAGE_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic"}
TIMEOUT_MS = 12 * 60 * 60 * 1000   # Payme: 12 soatda bajarilmagan tranzaksiya bekor qilinadi


def env(name: str) -> str:
    return os.environ.get(name, "").strip()


def providers() -> dict[str, bool]:
    return {
        "click": all(env(k) for k in ("CLICK_SERVICE_ID", "CLICK_MERCHANT_ID", "CLICK_SECRET_KEY")),
        "payme": all(env(k) for k in ("PAYME_MERCHANT_ID", "PAYME_KEY")),
        "uzum": all(env(k) for k in ("UZUM_SERVICE_ID", "UZUM_LOGIN", "UZUM_PASSWORD")),
    }


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def now_ms() -> int:
    return int(time.time() * 1000)


def teacher_billing() -> dict:
    with get_conn() as c:
        r = c.execute("SELECT price, card_number, card_holder FROM teacher WHERE id = 1").fetchone()
    return dict(r)


def mark_paid(c, student_id: int, month: str) -> None:
    c.execute("""INSERT INTO payments (student_id, month, paid) VALUES (?, ?, 1)
                 ON CONFLICT(student_id, month) DO UPDATE SET paid = 1""", (student_id, month))


def student_months(c, sid: int) -> list[str]:
    created = c.execute("SELECT created_at FROM students WHERE id = ?", (sid,)).fetchone()["created_at"][:7]
    d, out = date.today().replace(day=1), []
    for _ in range(12):
        m = d.strftime("%Y-%m")
        if m < created and out:
            break
        out.append(m)
        d = (d.replace(year=d.year - 1, month=12) if d.month == 1 else d.replace(month=d.month - 1))
    return out


# ======================== Ustoz: sozlamalar va tekshirish ========================
class BillingIn(BaseModel):
    price: int = Field(ge=0, le=100_000_000)
    card_number: str = Field("", max_length=40)
    card_holder: str = Field("", max_length=80)


@router.get("/api/billing", dependencies=[Depends(require_teacher)])
def get_billing():
    return {**teacher_billing(), "providers": providers()}


@router.put("/api/billing", dependencies=[Depends(require_teacher)])
def set_billing(b: BillingIn):
    card = re.sub(r"[^\d ]", "", b.card_number).strip()
    with get_conn() as c:
        c.execute("UPDATE teacher SET price = ?, card_number = ?, card_holder = ? WHERE id = 1",
                  (b.price, card, b.card_holder.strip()))
    return get_billing()


@router.get("/api/pay-requests", dependencies=[Depends(require_teacher)])
def list_requests(status: str = "pending"):
    with get_conn() as c:
        return rows(c.execute(
            """SELECT r.*, s.name FROM pay_requests r JOIN students s ON s.id = r.student_id
               WHERE (? = 'all' OR r.status = ?) ORDER BY r.id DESC LIMIT 100""", (status, status)))


@router.post("/api/pay-requests/{rid}/approve", dependencies=[Depends(require_teacher)])
def approve_request(rid: int):
    with get_conn() as c:
        r = c.execute("SELECT * FROM pay_requests WHERE id = ?", (rid,)).fetchone()
        if not r:
            raise HTTPException(404, "Request not found")
        c.execute("UPDATE pay_requests SET status = 'approved', decided_at = ? WHERE id = ?", (now(), rid))
        mark_paid(c, r["student_id"], r["month"])
    return {"ok": True}


class RejectIn(BaseModel):
    reason: Optional[str] = Field("", max_length=300)


@router.post("/api/pay-requests/{rid}/reject", dependencies=[Depends(require_teacher)])
def reject_request(rid: int, body: RejectIn):
    with get_conn() as c:
        if c.execute("UPDATE pay_requests SET status = 'rejected', reason = ?, decided_at = ? WHERE id = ? AND status = 'pending'",
                     ((body.reason or "").strip(), now(), rid)).rowcount == 0:
            raise HTTPException(404, "Request not found")
    return {"ok": True}


@router.get("/api/online-orders", dependencies=[Depends(require_teacher)])
def list_online():
    with get_conn() as c:
        return rows(c.execute(
            """SELECT o.id, o.month, o.amount, o.provider, o.status, o.created_at, s.name
               FROM online_orders o JOIN students s ON s.id = o.student_id
               WHERE o.status IN ('paid', 'cancelled') ORDER BY o.id DESC LIMIT 50"""))


@router.get("/api/receipts/{rid}")
def receipt(rid: int, t: Optional[dict] = Depends(teacher_session), s: Optional[dict] = Depends(student_session)):
    with get_conn() as c:
        r = c.execute("SELECT student_id, receipt FROM pay_requests WHERE id = ?", (rid,)).fetchone()
    if not r or not r["receipt"]:
        raise HTTPException(404, "Not found")
    if not t and not (s and s["user_id"] == r["student_id"]):
        raise HTTPException(401, "Login required")
    path = UPLOADS / r["receipt"]
    if not path.is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(path, headers={"Cache-Control": "private, max-age=3600"})


# ======================== O'quvchi ========================
@router.get("/api/me/billing")
def my_billing(sid: int = Depends(require_student)):
    b = teacher_billing()
    with get_conn() as c:
        months = student_months(c, sid)
        paid = {r["month"] for r in c.execute("SELECT month FROM payments WHERE student_id = ? AND paid = 1", (sid,))}
        reqs = {}
        for r in c.execute("SELECT id, month, status, reason FROM pay_requests WHERE student_id = ? ORDER BY id", (sid,)):
            reqs[r["month"]] = dict(r)          # eng oxirgisi qoladi
    items = []
    for m in months:
        r = reqs.get(m)
        st = "paid" if m in paid else ("pending" if r and r["status"] == "pending" else
                                      ("rejected" if r and r["status"] == "rejected" else "unpaid"))
        items.append({"month": m, "status": st, "reason": (r or {}).get("reason", "") if st == "rejected" else ""})
    return {"price": b["price"], "card_number": b["card_number"], "card_holder": b["card_holder"],
            "providers": providers(), "months": items}


class PayRequestIn(BaseModel):
    month: str = Field(pattern=MONTH_RE)
    note: Optional[str] = Field("", max_length=300)
    receipt: Optional[str] = None      # data:image/...;base64,....


@router.post("/api/me/pay-requests", status_code=201)
def create_request(body: PayRequestIn, sid: int = Depends(require_student)):
    price = teacher_billing()["price"]
    if price <= 0:
        raise HTTPException(400, "Price not set")
    fname = None
    if body.receipt:
        m = re.match(r"^data:([\w/+.-]+);base64,(.+)$", body.receipt, re.S)
        if not m or m.group(1) not in IMAGE_TYPES:
            raise HTTPException(400, "Bad image")
        data = base64.b64decode(m.group(2), validate=False)
        if len(data) > MAX_RECEIPT:
            raise HTTPException(400, "Image too large")
        UPLOADS.mkdir(parents=True, exist_ok=True)
        fname = f"{sid}-{body.month}-{secrets.token_hex(6)}.{IMAGE_TYPES[m.group(1)]}"
        (UPLOADS / fname).write_bytes(data)
    with get_conn() as c:
        if c.execute("SELECT 1 FROM payments WHERE student_id = ? AND month = ? AND paid = 1", (sid, body.month)).fetchone():
            raise HTTPException(400, "Already paid")
        if c.execute("SELECT 1 FROM pay_requests WHERE student_id = ? AND month = ? AND status = 'pending'",
                     (sid, body.month)).fetchone():
            raise HTTPException(400, "Already pending")
        c.execute("""INSERT INTO pay_requests (student_id, month, amount, note, receipt, created_at)
                     VALUES (?, ?, ?, ?, ?, ?)""", (sid, body.month, price, (body.note or "").strip(), fname, now()))
    return {"ok": True}


class OnlineIn(BaseModel):
    month: str = Field(pattern=MONTH_RE)


def site_url(request: Request) -> str:
    if env("SITE_URL"):
        return env("SITE_URL").rstrip("/")
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return f"{proto}://{request.headers.get('host', request.url.netloc)}"


@router.post("/api/me/pay/{provider}")
def start_online(provider: str, body: OnlineIn, request: Request, sid: int = Depends(require_student)):
    if not providers().get(provider):
        raise HTTPException(400, "Provider disabled")
    price = teacher_billing()["price"]
    if price <= 0:
        raise HTTPException(400, "Price not set")
    with get_conn() as c:
        if c.execute("SELECT 1 FROM payments WHERE student_id = ? AND month = ? AND paid = 1", (sid, body.month)).fetchone():
            raise HTTPException(400, "Already paid")
        oid = c.execute("""INSERT INTO online_orders (student_id, month, amount, provider, created_at)
                           VALUES (?, ?, ?, ?, ?)""", (sid, body.month, price, provider, now())).lastrowid
    back = f"{site_url(request)}/student#payments"
    if provider == "payme":
        params = f"m={env('PAYME_MERCHANT_ID')};ac.order_id={oid};a={price * 100};c={back};l=uz"
        host = "https://test.paycom.uz" if env("PAYME_TEST") else "https://checkout.paycom.uz"
        url = f"{host}/{base64.b64encode(params.encode()).decode()}"
    elif provider == "click":
        from urllib.parse import urlencode
        url = "https://my.click.uz/services/pay?" + urlencode({
            "service_id": env("CLICK_SERVICE_ID"), "merchant_id": env("CLICK_MERCHANT_ID"),
            "amount": price, "transaction_param": oid, "return_url": back})
    else:  # uzum — ilovada to'lov sahifasini ochadi (summa tiyinda)
        url = f"https://www.uzumbank.uz/open-service?serviceId={env('UZUM_SERVICE_ID')}&amount={price * 100}&order_id={oid}"
    return {"url": url, "order_id": oid}


def order_paid(c, order) -> None:
    c.execute("UPDATE online_orders SET status = 'paid' WHERE id = ?", (order["id"],))
    mark_paid(c, order["student_id"], order["month"])


def get_order(c, oid) -> Optional[dict]:
    try:
        oid = int(str(oid))
    except ValueError:
        return None
    r = c.execute("SELECT * FROM online_orders WHERE id = ?", (oid,)).fetchone()
    return dict(r) if r else None


# ======================== PAYME (Merchant API, JSON-RPC) ========================
def payme_error(req_id, code: int, msg: str, data=None):
    err = {"code": code, "message": {"uz": msg, "ru": msg, "en": msg}}
    if data:
        err["data"] = data
    return JSONResponse({"jsonrpc": "2.0", "id": req_id, "error": err})


def payme_ok(req_id, result):
    return JSONResponse({"jsonrpc": "2.0", "id": req_id, "result": result})


def payme_tx(o) -> dict:
    return {"create_time": o["create_time"], "perform_time": o["perform_time"], "cancel_time": o["cancel_time"],
            "transaction": str(o["id"]), "state": o["state"], "reason": o["reason"]}


@router.post("/payments/payme")
async def payme(request: Request):
    key = env("PAYME_KEY")
    try:
        body = await request.json()
    except Exception:
        return payme_error(None, -32700, "Parse error")
    rid, method, p = body.get("id"), body.get("method"), body.get("params") or {}
    auth = request.headers.get("authorization", "")
    expected = "Basic " + base64.b64encode(f"Paycom:{key}".encode()).decode()
    if not key or not secrets.compare_digest(auth, expected):
        return payme_error(rid, -32504, "Insufficient privileges")

    with get_conn() as c:
        def check_order(amount, account):
            o = get_order(c, (account or {}).get("order_id"))
            if not o or o["provider"] != "payme":
                return None, payme_error(rid, -31050, "Order not found", "order_id")
            if o["status"] == "paid" or c.execute(
                    "SELECT 1 FROM payments WHERE student_id = ? AND month = ? AND paid = 1", (o["student_id"], o["month"])).fetchone():
                return None, payme_error(rid, -31051, "Order already paid", "order_id")
            if o["status"] == "cancelled":
                return None, payme_error(rid, -31052, "Order cancelled", "order_id")
            if int(amount or 0) != o["amount"] * 100:
                return None, payme_error(rid, -31001, "Incorrect amount")
            return o, None

        if method == "CheckPerformTransaction":
            o, err = check_order(p.get("amount"), p.get("account"))
            return err or payme_ok(rid, {"allow": True})

        if method == "CreateTransaction":
            o = c.execute("SELECT * FROM online_orders WHERE provider = 'payme' AND ext_id = ?", (p.get("id"),)).fetchone()
            if o:
                o = dict(o)
                if o["state"] != 1:
                    return payme_error(rid, -31008, "Cannot perform operation")
                if now_ms() - o["create_time"] > TIMEOUT_MS:
                    c.execute("UPDATE online_orders SET state = -1, reason = 4, cancel_time = ?, status = 'cancelled' WHERE id = ?",
                              (now_ms(), o["id"]))
                    return payme_error(rid, -31008, "Transaction timed out")
                return payme_ok(rid, {"create_time": o["create_time"], "transaction": str(o["id"]), "state": 1})
            o, err = check_order(p.get("amount"), p.get("account"))
            if err:
                return err
            if o["ext_id"] and o["state"] == 1:          # buyurtma boshqa tranzaksiya bilan band
                return payme_error(rid, -31050, "Order is busy", "order_id")
            ct = now_ms()
            c.execute("UPDATE online_orders SET ext_id = ?, state = 1, create_time = ?, status = 'pending' WHERE id = ?",
                      (p.get("id"), ct, o["id"]))
            return payme_ok(rid, {"create_time": ct, "transaction": str(o["id"]), "state": 1})

        o = c.execute("SELECT * FROM online_orders WHERE provider = 'payme' AND ext_id = ?", (p.get("id"),)).fetchone()
        o = dict(o) if o else None

        if method == "PerformTransaction":
            if not o:
                return payme_error(rid, -31003, "Transaction not found")
            if o["state"] == 1:
                if now_ms() - o["create_time"] > TIMEOUT_MS:
                    c.execute("UPDATE online_orders SET state = -1, reason = 4, cancel_time = ?, status = 'cancelled' WHERE id = ?",
                              (now_ms(), o["id"]))
                    return payme_error(rid, -31008, "Transaction timed out")
                pt = now_ms()
                c.execute("UPDATE online_orders SET state = 2, perform_time = ? WHERE id = ?", (pt, o["id"]))
                order_paid(c, o)
                return payme_ok(rid, {"transaction": str(o["id"]), "perform_time": pt, "state": 2})
            if o["state"] == 2:
                return payme_ok(rid, {"transaction": str(o["id"]), "perform_time": o["perform_time"], "state": 2})
            return payme_error(rid, -31008, "Cannot perform operation")

        if method == "CancelTransaction":
            if not o:
                return payme_error(rid, -31003, "Transaction not found")
            if o["state"] in (1, 2):
                new_state, ctime = (-1 if o["state"] == 1 else -2), now_ms()
                c.execute("UPDATE online_orders SET state = ?, reason = ?, cancel_time = ?, status = 'cancelled' WHERE id = ?",
                          (new_state, p.get("reason"), ctime, o["id"]))
                if new_state == -2:      # pul qaytarildi -> oy yana to'lanmagan
                    c.execute("UPDATE payments SET paid = 0 WHERE student_id = ? AND month = ?", (o["student_id"], o["month"]))
                return payme_ok(rid, {"transaction": str(o["id"]), "cancel_time": ctime, "state": new_state})
            return payme_ok(rid, {"transaction": str(o["id"]), "cancel_time": o["cancel_time"], "state": o["state"]})

        if method == "CheckTransaction":
            if not o:
                return payme_error(rid, -31003, "Transaction not found")
            return payme_ok(rid, payme_tx(o))

        if method == "GetStatement":
            items = c.execute("""SELECT * FROM online_orders WHERE provider = 'payme' AND ext_id IS NOT NULL
                                 AND create_time BETWEEN ? AND ? ORDER BY create_time""", (p.get("from", 0), p.get("to", 0)))
            return payme_ok(rid, {"transactions": [{
                "id": r["ext_id"], "time": r["create_time"], "amount": r["amount"] * 100,
                "account": {"order_id": str(r["id"])}, **payme_tx(dict(r))} for r in items]})

    return payme_error(rid, -32601, "Method not found")


# ======================== CLICK (SHOP-API: prepare / complete) ========================
def click_sign(f: dict, with_prepare: bool) -> str:
    parts = [f.get("click_trans_id", ""), f.get("service_id", ""), env("CLICK_SECRET_KEY"), f.get("merchant_trans_id", "")]
    if with_prepare:
        parts.append(f.get("merchant_prepare_id", ""))
    parts += [f.get("amount", ""), f.get("action", ""), f.get("sign_time", "")]
    return hashlib.md5("".join(str(x) for x in parts).encode()).hexdigest()


def click_resp(f, error: int, note: str, **extra):
    return JSONResponse({"click_trans_id": f.get("click_trans_id"), "merchant_trans_id": f.get("merchant_trans_id"),
                         "error": error, "error_note": note, **extra})


async def click_form(request: Request) -> dict:
    ctype = request.headers.get("content-type", "")
    if "json" in ctype:
        return {k: str(v) for k, v in (await request.json()).items()}
    from urllib.parse import parse_qsl
    return dict(parse_qsl((await request.body()).decode()))


def click_common(c, f, action: str, with_prepare: bool):
    if not providers()["click"]:
        return None, click_resp(f, -8, "Error in request from click")
    if f.get("action") != action:
        return None, click_resp(f, -3, "Action not found")
    if not secrets.compare_digest(click_sign(f, with_prepare), f.get("sign_string", "")):
        return None, click_resp(f, -1, "SIGN CHECK FAILED!")
    if str(f.get("service_id")) != env("CLICK_SERVICE_ID"):
        return None, click_resp(f, -8, "Error in request from click")
    o = get_order(c, f.get("merchant_trans_id"))
    if not o or o["provider"] != "click":
        return None, click_resp(f, -5, "User does not exist")
    try:
        amount_ok = abs(float(f.get("amount", 0)) - o["amount"]) < 0.01
    except ValueError:
        amount_ok = False
    if not amount_ok:
        return None, click_resp(f, -2, "Incorrect parameter amount")
    return o, None


@router.post("/payments/click/prepare")
async def click_prepare(request: Request):
    f = await click_form(request)
    with get_conn() as c:
        o, err = click_common(c, f, "0", with_prepare=False)
        if err:
            return err
        if o["status"] == "paid":
            return click_resp(f, -4, "Already paid")
        if o["status"] == "cancelled":
            return click_resp(f, -9, "Transaction cancelled")
        c.execute("UPDATE online_orders SET ext_id = ?, status = 'pending' WHERE id = ?", (f.get("click_trans_id"), o["id"]))
        return click_resp(f, 0, "Success", merchant_prepare_id=o["id"])


@router.post("/payments/click/complete")
async def click_complete(request: Request):
    f = await click_form(request)
    with get_conn() as c:
        o, err = click_common(c, f, "1", with_prepare=True)
        if err:
            return err
        if str(f.get("merchant_prepare_id")) != str(o["id"]):
            return click_resp(f, -6, "Transaction does not exist")
        if o["status"] == "paid":
            return click_resp(f, -4, "Already paid", merchant_confirm_id=o["id"])
        if o["status"] == "cancelled":
            return click_resp(f, -9, "Transaction cancelled")
        if int(f.get("error", 0) or 0) < 0:          # Click to'lov o'tmaganini xabar qildi
            c.execute("UPDATE online_orders SET status = 'cancelled' WHERE id = ?", (o["id"],))
            return click_resp(f, -9, "Transaction cancelled")
        order_paid(c, o)
        return click_resp(f, 0, "Success", merchant_confirm_id=o["id"])


# ======================== UZUM BANK (Merchant webhooks) ========================
# Eslatma: maydonlar Uzum menejeri bergan hujjat bilan tekshirilishi kerak (hujjat ochiq emas).
def uzum_fail(body: dict, code: str, http: int = 400):
    return JSONResponse({"serviceId": body.get("serviceId"), "transId": body.get("transId"),
                         "status": "FAILED", "errorCode": code}, status_code=http)


def uzum_auth(request: Request) -> bool:
    expected = "Basic " + base64.b64encode(f"{env('UZUM_LOGIN')}:{env('UZUM_PASSWORD')}".encode()).decode()
    return providers()["uzum"] and secrets.compare_digest(request.headers.get("authorization", ""), expected)


@router.post("/payments/uzum/{op}")
async def uzum(op: str, request: Request):
    try:
        body = await request.json()
    except Exception:
        return uzum_fail({}, "10002")
    if not uzum_auth(request):
        return uzum_fail(body, "10001", 401)
    if str(body.get("serviceId")) != env("UZUM_SERVICE_ID"):
        return uzum_fail(body, "10006")
    ts = now_ms()
    with get_conn() as c:
        if op in ("check", "create"):
            params = body.get("params") or {}
            o = get_order(c, params.get("order_id") or params.get("account"))
            if not o or o["provider"] != "uzum":
                return uzum_fail(body, "10007")
            if o["status"] in ("paid", "cancelled"):
                return uzum_fail(body, "10008")
            if op == "check":
                return JSONResponse({"serviceId": body["serviceId"], "timestamp": ts, "status": "OK",
                                     "data": {"order_id": {"value": str(o["id"])}, "amount": {"value": o["amount"] * 100}}})
            if int(body.get("amount", 0)) != o["amount"] * 100:
                return uzum_fail(body, "10011")
            if o["ext_id"] and o["ext_id"] != str(body.get("transId")):
                return uzum_fail(body, "10010")
            c.execute("UPDATE online_orders SET ext_id = ?, status = 'pending', create_time = ? WHERE id = ?",
                      (str(body.get("transId")), ts, o["id"]))
            return JSONResponse({"serviceId": body["serviceId"], "transId": body.get("transId"), "status": "CREATED",
                                 "transTime": ts, "amount": o["amount"] * 100,
                                 "data": {"order_id": {"value": str(o["id"])}}})
        r = c.execute("SELECT * FROM online_orders WHERE provider = 'uzum' AND ext_id = ?", (str(body.get("transId")),)).fetchone()
        if not r:
            return uzum_fail(body, "10014")
        o = dict(r)
        if op == "confirm":
            if o["status"] == "cancelled":
                return uzum_fail(body, "10016")
            if o["status"] != "paid":
                order_paid(c, o)
                c.execute("UPDATE online_orders SET perform_time = ? WHERE id = ?", (ts, o["id"]))
                o["perform_time"] = ts
            return JSONResponse({"serviceId": body["serviceId"], "transId": body["transId"], "status": "CONFIRMED",
                                 "confirmTime": o["perform_time"]})
        if op == "reverse":
            if o["status"] != "cancelled":
                c.execute("UPDATE online_orders SET status = 'cancelled', cancel_time = ? WHERE id = ?", (ts, o["id"]))
                if o["status"] == "paid":
                    c.execute("UPDATE payments SET paid = 0 WHERE student_id = ? AND month = ?", (o["student_id"], o["month"]))
                o["cancel_time"] = ts
            return JSONResponse({"serviceId": body["serviceId"], "transId": body["transId"], "status": "REVERSED",
                                 "reverseTime": o["cancel_time"]})
        if op == "status":
            st = {"paid": "CONFIRMED", "cancelled": "REVERSED"}.get(o["status"], "CREATED")
            return JSONResponse({"serviceId": body["serviceId"], "transId": body["transId"], "status": st,
                                 "transTime": o["create_time"], "confirmTime": o["perform_time"] or None,
                                 "reverseTime": o["cancel_time"] or None, "amount": o["amount"] * 100,
                                 "data": {"order_id": {"value": str(o["id"])}}})
    return uzum_fail(body, "10003", 404)
