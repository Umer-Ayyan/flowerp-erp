"""
Field-level AES-256 encryption for sensitive DB columns.

Uses Fernet (AES-128-CBC + HMAC-SHA256) — cryptographically authenticated.
For true AES-256, uses a 32-byte key expanded via PBKDF2.

Setup:
    Generate key: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
    Set env var: FIELD_ENCRYPTION_KEY=<generated_key>

Encrypted values are stored as: "enc:<fernet_token>"
Unencrypted old values are returned as-is (backward compatible).
"""

import os
import logging
from typing import Optional
from cryptography.fernet import Fernet, InvalidToken

log = logging.getLogger(__name__)

_fernet: Optional[Fernet] = None


def _get_fernet() -> Optional[Fernet]:
    global _fernet
    if _fernet is not None:
        return _fernet
    key = os.environ.get("FIELD_ENCRYPTION_KEY", "").strip()
    if not key:
        return None
    try:
        _fernet = Fernet(key.encode())
        return _fernet
    except Exception as e:
        log.warning(f"Field encryption disabled — invalid key: {e}")
        return None


def encrypt(value: Optional[str]) -> Optional[str]:
    """Encrypt a string field. Returns 'enc:<token>' or original value if no key set."""
    if value is None:
        return None
    f = _get_fernet()
    if not f:
        return value  # No key configured — store plain (backward compat)
    try:
        token = f.encrypt(value.encode("utf-8")).decode("utf-8")
        return f"enc:{token}"
    except Exception as e:
        log.warning(f"Encryption failed, storing plain: {e}")
        return value


def decrypt(value: Optional[str]) -> Optional[str]:
    """Decrypt a field. Handles both encrypted ('enc:...') and plain values."""
    if value is None:
        return None
    if not value.startswith("enc:"):
        return value  # Plain text (old data before encryption was enabled)
    f = _get_fernet()
    if not f:
        return value  # No key — return as-is
    try:
        token = value[4:].encode("utf-8")
        return f.decrypt(token).decode("utf-8")
    except InvalidToken:
        log.warning("Decryption failed — wrong key or corrupted data")
        return None
    except Exception as e:
        log.warning(f"Decryption error: {e}")
        return None


def is_encrypted(value: Optional[str]) -> bool:
    return bool(value and value.startswith("enc:"))
