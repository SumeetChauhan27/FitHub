from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Optional

import jwt
from fastapi import HTTPException

from ..config import Settings

GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
APPLE_JWKS_URL = "https://appleid.apple.com/auth/keys"
FACEBOOK_DEBUG_TOKEN_URL = "https://graph.facebook.com/debug_token"
FACEBOOK_ME_URL = "https://graph.facebook.com/me"
INSTAGRAM_TOKEN_URL = "https://api.instagram.com/oauth/access_token"
INSTAGRAM_ME_URL = "https://graph.instagram.com/me"


@dataclass(frozen=True)
class VerifiedOAuthClaims:
    provider: str
    subject: str
    email: Optional[str]
    email_verified: bool
    full_name: Optional[str]


def _http_get_json(url: str, headers: Optional[dict[str, str]] = None) -> dict:
    req = urllib.request.Request(url, headers=headers or {}, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise HTTPException(status_code=401, detail=f"OAuth provider rejected token ({exc.code})") from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not reach OAuth verification endpoint") from exc


def _http_post_form_json(url: str, form: dict[str, str]) -> dict:
    body = urllib.parse.urlencode(form).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise HTTPException(status_code=401, detail=f"OAuth code exchange failed ({exc.code})") from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not reach OAuth token exchange endpoint") from exc


def _decode_oidc_jwt(token: str, *, jwks_url: str, audience: list[str], issuers: tuple[str, ...]) -> dict:
    try:
        jwk_client = jwt.PyJWKClient(jwks_url)
        signing_key = jwk_client.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=audience,
            options={"verify_iss": False},
        )
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired OAuth identity token") from exc

    if claims.get("iss") not in issuers:
        raise HTTPException(status_code=401, detail="Untrusted OAuth token issuer")
    return claims


def list_oauth_provider_status(settings: Settings) -> dict:
    """Report real server OAuth configuration honestly without spoofing unconfigured providers."""
    return {
        "google": {
            "configured": len(settings.google_client_ids) > 0,
            "env_keys": ["FITHUB_GOOGLE_CLIENT_IDS"],
            "flow": "oidc_id_or_access_token",
        },
        "apple": {
            "configured": len(settings.apple_client_ids) > 0,
            "env_keys": ["FITHUB_APPLE_CLIENT_IDS"],
            "flow": "apple_identity_token_ios_and_web",
        },
        "facebook": {
            "configured": bool(settings.facebook_app_id and settings.facebook_app_secret),
            "env_keys": ["FITHUB_FACEBOOK_APP_ID", "FITHUB_FACEBOOK_APP_SECRET"],
            "flow": "graph_debug_token_and_me",
        },
        "instagram": {
            "configured": bool(settings.instagram_app_id and settings.instagram_app_secret),
            "env_keys": ["FITHUB_INSTAGRAM_APP_ID", "FITHUB_INSTAGRAM_APP_SECRET"],
            "personal_api_deprecated": True,
            "flow": "instagram_business_login_with_email_completion",
            "note": (
                "Meta retired Personal Instagram Basic Display API on Dec 4, 2024. "
                "Consumer users can sign in via Facebook Login; Instagram Business/Creator accounts require Business Login and an explicit email."
            ),
        },
    }


def verify_google_oauth(
    *,
    settings: Settings,
    id_token: Optional[str],
    access_token: Optional[str],
) -> VerifiedOAuthClaims:
    if not settings.google_client_ids:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured on backend yet (set FITHUB_GOOGLE_CLIENT_IDS).",
        )
    if id_token:
        claims = _decode_oidc_jwt(
            id_token,
            jwks_url=GOOGLE_JWKS_URL,
            audience=settings.google_client_ids,
            issuers=("https://accounts.google.com", "accounts.google.com"),
        )
        sub = str(claims.get("sub") or "").strip()
        email = str(claims.get("email") or "").strip().lower() or None
        email_verified = bool(claims.get("email_verified", False))
        if not sub or not email or not email_verified:
            raise HTTPException(status_code=401, detail="Google token missing verified email or subject")
        return VerifiedOAuthClaims(
            provider="google",
            subject=sub,
            email=email,
            email_verified=True,
            full_name=str(claims.get("name") or "").strip() or None,
        )

    if access_token:
        q = urllib.parse.urlencode({"access_token": access_token})
        tinfo = _http_get_json(f"{GOOGLE_TOKENINFO_URL}?{q}")
        aud = str(tinfo.get("aud") or tinfo.get("azp") or "")
        if aud not in settings.google_client_ids:
            raise HTTPException(status_code=401, detail="Google access token audience mismatch")
        uinfo = _http_get_json(GOOGLE_USERINFO_URL, headers={"Authorization": f"Bearer {access_token}"})
        sub = str(uinfo.get("sub") or tinfo.get("sub") or "").strip()
        email = str(uinfo.get("email") or tinfo.get("email") or "").strip().lower() or None
        email_verified = str(uinfo.get("email_verified", tinfo.get("email_verified", ""))).lower() in ("true", "1")
        if not sub or not email or not email_verified:
            raise HTTPException(status_code=401, detail="Google account missing verified email")
        return VerifiedOAuthClaims(
            provider="google",
            subject=sub,
            email=email,
            email_verified=True,
            full_name=str(uinfo.get("name") or "").strip() or None,
        )

    raise HTTPException(status_code=400, detail="Provide Google id_token or access_token")


def verify_apple_oauth(
    *,
    settings: Settings,
    id_token: Optional[str],
    fallback_name: Optional[str],
) -> VerifiedOAuthClaims:
    if not settings.apple_client_ids:
        raise HTTPException(
            status_code=503,
            detail="Sign in with Apple is not configured on backend yet (set FITHUB_APPLE_CLIENT_IDS).",
        )
    if not id_token:
        raise HTTPException(status_code=400, detail="Provide Apple identity token")

    claims = _decode_oidc_jwt(
        id_token,
        jwks_url=APPLE_JWKS_URL,
        audience=settings.apple_client_ids,
        issuers=("https://appleid.apple.com",),
    )
    sub = str(claims.get("sub") or "").strip()
    if not sub:
        raise HTTPException(status_code=401, detail="Apple identity token missing subject")
    email = str(claims.get("email") or "").strip().lower() or None
    ev_raw = claims.get("email_verified", True if email else False)
    email_verified = str(ev_raw).lower() in ("true", "1")
    return VerifiedOAuthClaims(
        provider="apple",
        subject=sub,
        email=email,
        email_verified=email_verified,
        full_name=(fallback_name or "").strip() or None,
    )


def verify_facebook_oauth(
    *,
    settings: Settings,
    access_token: Optional[str],
) -> VerifiedOAuthClaims:
    if not settings.facebook_app_id or not settings.facebook_app_secret:
        raise HTTPException(
            status_code=503,
            detail="Facebook Login is not configured on backend yet (set FITHUB_FACEBOOK_APP_ID and FITHUB_FACEBOOK_APP_SECRET).",
        )
    if not access_token:
        raise HTTPException(status_code=400, detail="Provide Facebook access_token")

    app_token = f"{settings.facebook_app_id}|{settings.facebook_app_secret}"
    dbg_q = urllib.parse.urlencode({"input_token": access_token, "access_token": app_token})
    dbg = _http_get_json(f"{FACEBOOK_DEBUG_TOKEN_URL}?{dbg_q}").get("data") or {}
    if not dbg.get("is_valid") or str(dbg.get("app_id") or "") != settings.facebook_app_id:
        raise HTTPException(status_code=401, detail="Invalid Facebook access token")

    me_q = urllib.parse.urlencode({"fields": "id,name,email", "access_token": access_token})
    me = _http_get_json(f"{FACEBOOK_ME_URL}?{me_q}")
    sub = str(me.get("id") or dbg.get("user_id") or "").strip()
    email = str(me.get("email") or "").strip().lower() or None
    if not sub:
        raise HTTPException(status_code=401, detail="Facebook user id missing")
    return VerifiedOAuthClaims(
        provider="facebook",
        subject=sub,
        email=email,
        email_verified=bool(email),
        full_name=str(me.get("name") or "").strip() or None,
    )


def verify_instagram_oauth(
    *,
    settings: Settings,
    access_token: Optional[str],
    authorization_code: Optional[str],
    redirect_uri: Optional[str],
    fallback_email: Optional[str],
) -> VerifiedOAuthClaims:
    if not settings.instagram_app_id or not settings.instagram_app_secret:
        raise HTTPException(
            status_code=503,
            detail=(
                "Instagram Login requires Meta Business Login credentials (FITHUB_INSTAGRAM_APP_ID / FITHUB_INSTAGRAM_APP_SECRET). "
                "Personal Instagram login was retired by Meta on Dec 4, 2024; use Facebook Login for consumer accounts."
            ),
        )
    tok = access_token
    if not tok and authorization_code:
        if not redirect_uri:
            raise HTTPException(status_code=400, detail="Instagram authorization_code requires redirect_uri")
        ex = _http_post_form_json(
            INSTAGRAM_TOKEN_URL,
            {
                "client_id": settings.instagram_app_id,
                "client_secret": settings.instagram_app_secret,
                "grant_type": "authorization_code",
                "redirect_uri": redirect_uri,
                "code": authorization_code,
            },
        )
        tok = str(ex.get("access_token") or "").strip() or None
    if not tok:
        raise HTTPException(status_code=400, detail="Provide Instagram access_token or authorization_code")

    me_q = urllib.parse.urlencode({"fields": "user_id,username,name", "access_token": tok})
    me = _http_get_json(f"{INSTAGRAM_ME_URL}?{me_q}")
    sub = str(me.get("user_id") or me.get("id") or "").strip()
    if not sub:
        raise HTTPException(status_code=401, detail="Invalid Instagram Business token")
    username = str(me.get("username") or "").strip()
    clean_email = (fallback_email or "").strip().lower() or None
    return VerifiedOAuthClaims(
        provider="instagram",
        subject=sub,
        email=clean_email,
        email_verified=False,
        full_name=str(me.get("name") or username or "").strip() or None,
    )


def verify_oauth_credentials(
    *,
    settings: Settings,
    provider: str,
    id_token: Optional[str] = None,
    access_token: Optional[str] = None,
    authorization_code: Optional[str] = None,
    redirect_uri: Optional[str] = None,
    full_name: Optional[str] = None,
    fallback_email: Optional[str] = None,
) -> VerifiedOAuthClaims:
    p = provider.strip().lower()
    if p == "google":
        return verify_google_oauth(settings=settings, id_token=id_token, access_token=access_token)
    if p == "apple":
        return verify_apple_oauth(settings=settings, id_token=id_token, fallback_name=full_name)
    if p == "facebook":
        return verify_facebook_oauth(settings=settings, access_token=access_token)
    if p == "instagram":
        return verify_instagram_oauth(
            settings=settings,
            access_token=access_token,
            authorization_code=authorization_code,
            redirect_uri=redirect_uri,
            fallback_email=fallback_email,
        )
    raise HTTPException(status_code=400, detail=f"Unsupported OAuth provider: {provider}")
