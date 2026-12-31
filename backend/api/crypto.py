"""
Field-level encryption, blind indexing, and audit-log redaction utilities.

Supports key rotation via `FIELD_ENCRYPTION_KEYS` (comma-separated Fernet keys,
newest key first) or a single `FIELD_ENCRYPTION_KEY` environment variable.
Generate a key with:
    python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
"""

import hashlib
import hmac
import re

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

ENCRYPTED_PREFIX = "enc:v1:"

SENSITIVE_KEY_PATTERN = re.compile(
    r"(password|passwd|secret|token|api[_-]?key|private[_-]?key|authorization|key[_-]?hash|credential)",
    re.IGNORECASE,
)


def _get_encryption_keys() -> list[bytes]:
    multi = getattr(settings, "FIELD_ENCRYPTION_KEYS", []) or []
    single = getattr(settings, "FIELD_ENCRYPTION_KEY", "") or ""
    raw_keys = [k.strip() for k in multi if k and k.strip()]
    if not raw_keys and single.strip():
        raw_keys = [single.strip()]
    if not raw_keys:
        raise ImproperlyConfigured(
            "FIELD_ENCRYPTION_KEY (or FIELD_ENCRYPTION_KEYS) must be set to encrypt/decrypt sensitive data."
        )
    return [k.encode("utf-8") for k in raw_keys]


def _get_fernet():
    try:
        from cryptography.fernet import Fernet, MultiFernet
    except ImportError as exc:
        raise ImproperlyConfigured(
            "The 'cryptography' package is required for field-level encryption. "
            "Install it with `pip install cryptography`."
        ) from exc

    keys = _get_encryption_keys()
    return MultiFernet([Fernet(k) for k in keys])


def encrypt_value(plaintext: str | None) -> str | None:
    """Encrypt a string with Fernet (`enc:v1:...`). Leaves None/empty/already-encrypted values safe."""
    if plaintext is None or plaintext == "":
        return plaintext
    if isinstance(plaintext, str) and plaintext.startswith(ENCRYPTED_PREFIX):
        return plaintext
    token = _get_fernet().encrypt(str(plaintext).encode("utf-8")).decode("utf-8")
    return f"{ENCRYPTED_PREFIX}{token}"


def decrypt_value(value: str | None, strict: bool = False) -> str | None:
    """Decrypt an `enc:v1:...` token. If not prefixed, returns plaintext unless `strict=True`."""
    if value is None or value == "":
        return value
    if not isinstance(value, str) or not value.startswith(ENCRYPTED_PREFIX):
        if strict:
            raise ValueError("Value is not encrypted with expected prefix.")
        return value
    token = value[len(ENCRYPTED_PREFIX):].encode("utf-8")
    return _get_fernet().decrypt(token).decode("utf-8")


def blind_index(value: str, purpose: str = "default") -> str:
    """
    Deterministic HMAC-SHA256 index for exact equality lookups on encrypted fields
    without storing searchable plaintext.
    """
    keys = _get_encryption_keys()
    material = f"{purpose}:{value.strip().lower()}".encode("utf-8")
    return hmac.new(keys[0], material, hashlib.sha256).hexdigest()


def redact_sensitive(data):
    """Recursively replace values of sensitive keys in JSON-like structures with '[REDACTED]'."""
    if isinstance(data, dict):
        return {
            k: ("[REDACTED]" if SENSITIVE_KEY_PATTERN.search(str(k)) else redact_sensitive(v))
            for k, v in data.items()
        }
    if isinstance(data, list):
        return [redact_sensitive(item) for item in data]
    return data
