from cryptography.fernet import Fernet
import os
from config import Config


def get_fernet():
    """Load or auto-generate Fernet key (persisted to .fernet.key)."""
    path = Config.FERNET_KEY_PATH
    if os.path.exists(path):
        with open(path, "rb") as f:
            return Fernet(f.read())
    key = Fernet.generate_key()
    fd = os.open(path, os.O_WRONLY | os.O_CREAT, 0o600)
    os.write(fd, key)
    os.close(fd)
    return Fernet(key)


def encrypt_key(plain: str) -> str:
    if not plain:
        return ""
    return get_fernet().encrypt(plain.encode()).decode()


def decrypt_key(cipher: str) -> str:
    if not cipher:
        return ""
    return get_fernet().decrypt(cipher.encode()).decode()
