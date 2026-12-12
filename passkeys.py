"""Face ID / barmoq izi bilan kirish (WebAuthn "passkeys").

Yuz yoki barmoq izi hech qachon serverga kelmaydi: telefon/kompyuter uni o'zi tekshiradi
va saytga faqat kriptografik imzo yuboradi. Serverda faqat ochiq kalit saqlanadi.

- O'quvchi va ustoz profilida "Face ID qo'shish" -> keyingi safar parolsiz kirish.
- Ustozda kalit bo'lsa, parol bilan kirganda Face ID ikkinchi qadam sifatida MAJBURIY.
- Telefon yo'qolsa: serverda `python manage.py reset-passkeys` (barcha ustoz kalitlarini o'chiradi).
"""
import json
import os
import secrets
import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from database import get_conn
from main import now, rows, start_session, student_session, teacher_session

router = APIRouter()
RP_NAME = "AI O'rganamiz"
CHALLENGE_TTL = 300  # soniya


# ---------- yordamchi funksiyalar ----------
def origin_of(request: Request) -> str:
    site = os.environ.get("SITE_URL", "").strip().rstrip("/")
    if site:
        return site
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return f"{proto}://{request.headers.get('host', request.url.netloc)}"


def rp_id_of(request: Request) -> str:
    return origin_of(request).split("://", 1)[1].split(":")[0]


def current_user(role: str, t: Optional[dict], s: Optional[dict]) -> int:
    sess = t if role == "teacher" else s
    if not sess:
        raise HTTPException(401, "Login required")
    return sess["user_id"]


def save_challenge(c, challenge: bytes, role: str, user_id: Optional[int], purpose: str, token: Optional[str] = None) -> str:
    token = token or secrets.token_urlsafe(32)
    c.execute("DELETE FROM wa_challenges WHERE created_at < ?", (int(time.time()) - CHALLENGE_TTL,))
    c.execute("""INSERT OR REPLACE INTO wa_challenges (token, challenge, role, user_id, purpose, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)""", (token, bytes_to_base64url(challenge), role, user_id, purpose, int(time.time())))
    return token


def pop_challenge(c, token: Optional[str], purpose: str) -> dict:
    if not token:
        raise HTTPException(400, "Passkey session expired")
    r = c.execute("SELECT * FROM wa_challenges WHERE token = ? AND purpose = ?", (token, purpose)).fetchone()
    c.execute("DELETE FROM wa_challenges WHERE token = ?", (token,))
    if not r or time.time() - r["created_at"] > CHALLENGE_TTL:
        raise HTTPException(400, "Passkey session expired")
    return dict(r)


def set_wa_cookie(response: Response, token: str) -> None:
    from main import PRODUCTION
    response.set_cookie("wa", token, httponly=True, samesite="strict", secure=PRODUCTION, max_age=CHALLENGE_TTL)


def display_name(c, role: str, uid: int) -> tuple[str, str]:
    if role == "teacher":
        r = c.execute("SELECT name, username FROM teacher WHERE id = ?", (uid,)).fetchone()
        return r["username"], r["name"]
    r = c.execute("SELECT name, login FROM students WHERE id = ?", (uid,)).fetchone()
    return r["login"] or f"student{uid}", r["name"]


def descriptors(c, role: str, uid: int) -> list[PublicKeyCredentialDescriptor]:
    return [PublicKeyCredentialDescriptor(id=base64url_to_bytes(r["cred_id"]))
            for r in c.execute("SELECT cred_id FROM passkeys WHERE role = ? AND user_id = ?", (role, uid))]


# ---------- Kalit qo'shish (profil) ----------
class RoleIn(BaseModel):
    role: str = Field(pattern="^(teacher|student)$")


class RegisterIn(RoleIn):
    credential: dict
    name: Optional[str] = Field("", max_length=60)


@router.post("/api/passkeys/register/options")
def register_options(body: RoleIn, request: Request, response: Response,
                     t: Optional[dict] = Depends(teacher_session), s: Optional[dict] = Depends(student_session)):
    uid = current_user(body.role, t, s)
    with get_conn() as c:
        uname, dname = display_name(c, body.role, uid)
        opts = generate_registration_options(
            rp_id=rp_id_of(request), rp_name=RP_NAME,
            user_id=f"{body.role}-{uid}".encode(), user_name=uname, user_display_name=dname,
            exclude_credentials=descriptors(c, body.role, uid),
            authenticator_selection=AuthenticatorSelectionCriteria(
                resident_key=ResidentKeyRequirement.REQUIRED,
                user_verification=UserVerificationRequirement.REQUIRED),
        )
        set_wa_cookie(response, save_challenge(c, opts.challenge, body.role, uid, "register"))
    return json.loads(options_to_json(opts))


@router.post("/api/passkeys/register/verify")
def register_verify(body: RegisterIn, request: Request, response: Response,
                    t: Optional[dict] = Depends(teacher_session), s: Optional[dict] = Depends(student_session)):
    uid = current_user(body.role, t, s)
    with get_conn() as c:
        ch = pop_challenge(c, request.cookies.get("wa"), "register")
        if ch["role"] != body.role or ch["user_id"] != uid:
            raise HTTPException(400, "Passkey session expired")
        try:
            v = verify_registration_response(
                credential=body.credential, expected_challenge=base64url_to_bytes(ch["challenge"]),
                expected_rp_id=rp_id_of(request), expected_origin=origin_of(request),
                require_user_verification=True)
        except Exception:
            raise HTTPException(400, "Passkey failed")
        transports = ",".join(body.credential.get("response", {}).get("transports", []) or [])
        c.execute("""INSERT INTO passkeys (role, user_id, cred_id, public_key, sign_count, transports, name, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                  (body.role, uid, bytes_to_base64url(v.credential_id), v.credential_public_key, v.sign_count,
                   transports, (body.name or "").strip() or "Face ID", now()))
    response.delete_cookie("wa")
    return {"ok": True}


@router.get("/api/passkeys")
def list_passkeys(role: str, t: Optional[dict] = Depends(teacher_session), s: Optional[dict] = Depends(student_session)):
    uid = current_user(role, t, s)
    with get_conn() as c:
        return rows(c.execute("SELECT id, name, created_at, last_used FROM passkeys WHERE role = ? AND user_id = ? ORDER BY id",
                              (role, uid)))


@router.delete("/api/passkeys/{pid}")
def delete_passkey(pid: int, role: str, t: Optional[dict] = Depends(teacher_session), s: Optional[dict] = Depends(student_session)):
    uid = current_user(role, t, s)
    with get_conn() as c:
        if c.execute("DELETE FROM passkeys WHERE id = ? AND role = ? AND user_id = ?", (pid, role, uid)).rowcount == 0:
            raise HTTPException(404, "Not found")
    return {"ok": True}


# ---------- Face ID bilan kirish (parolsiz) va ustozning 2-qadami ----------
class LoginOptionsIn(RoleIn):
    mfa: bool = False


class LoginVerifyIn(RoleIn):
    credential: dict
    mfa: bool = False


@router.post("/api/auth/passkey/options")
def login_options(body: LoginOptionsIn, request: Request, response: Response):
    with get_conn() as c:
        if body.mfa:   # ustoz parolni to'g'ri kiritgan, endi uning o'z kalitlari bilan tasdiqlaydi
            pend = c.execute("SELECT * FROM wa_challenges WHERE token = ? AND purpose = 'mfa-pending'",
                             (request.cookies.get("mfa") or "",)).fetchone()
            if not pend or time.time() - pend["created_at"] > CHALLENGE_TTL:
                raise HTTPException(400, "Passkey session expired")
            opts = generate_authentication_options(rp_id=rp_id_of(request),
                                                   allow_credentials=descriptors(c, "teacher", pend["user_id"]),
                                                   user_verification=UserVerificationRequirement.REQUIRED)
            token = save_challenge(c, opts.challenge, "teacher", pend["user_id"], "mfa")
        else:          # parolsiz kirish: qurilma o'zi kalitni taklif qiladi
            opts = generate_authentication_options(rp_id=rp_id_of(request),
                                                   user_verification=UserVerificationRequirement.REQUIRED)
            token = save_challenge(c, opts.challenge, body.role, None, "login")
    set_wa_cookie(response, token)
    return json.loads(options_to_json(opts))


@router.post("/api/auth/passkey/verify")
def login_verify(body: LoginVerifyIn, request: Request, response: Response):
    cred_id = body.credential.get("id") or ""
    with get_conn() as c:
        ch = pop_challenge(c, request.cookies.get("wa"), "mfa" if body.mfa else "login")
        if ch["role"] != body.role:
            raise HTTPException(400, "Passkey session expired")
        pk = c.execute("SELECT * FROM passkeys WHERE cred_id = ? AND role = ?", (cred_id, body.role)).fetchone()
        if not pk or (body.mfa and pk["user_id"] != ch["user_id"]):
            raise HTTPException(401, "Passkey not recognized")
        try:
            v = verify_authentication_response(
                credential=body.credential, expected_challenge=base64url_to_bytes(ch["challenge"]),
                expected_rp_id=rp_id_of(request), expected_origin=origin_of(request),
                credential_public_key=pk["public_key"], credential_current_sign_count=pk["sign_count"],
                require_user_verification=True)
        except Exception:
            raise HTTPException(401, "Passkey not recognized")
        c.execute("UPDATE passkeys SET sign_count = ?, last_used = ? WHERE id = ?", (v.new_sign_count, now(), pk["id"]))
        if body.role == "student" and not c.execute("SELECT 1 FROM students WHERE id = ?", (pk["user_id"],)).fetchone():
            raise HTTPException(401, "Passkey not recognized")
        if body.mfa:
            c.execute("DELETE FROM wa_challenges WHERE token = ?", (request.cookies.get("mfa") or "",))
    start_session(response, body.role, pk["user_id"])
    response.delete_cookie("wa")
    response.delete_cookie("mfa")
    return {"ok": True, "redirect": "/" if body.role == "teacher" else "/student"}
