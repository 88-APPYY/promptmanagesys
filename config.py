import os
from cryptography.fernet import Fernet

SECRET_KEY = os.environ.get("SECRET_KEY", os.urandom(32).hex())

# 用于加密用户 API Key 的密钥（从环境变量读取或自动生成）
_ENCRYPTION_KEY = os.environ.get("ENCRYPTION_KEY")
if not _ENCRYPTION_KEY:
    _key_file = ".encryption_key"
    if os.path.exists(_key_file):
        with open(_key_file, "rb") as f:
            _ENCRYPTION_KEY = f.read()
    else:
        _ENCRYPTION_KEY = Fernet.generate_key()
        with open(_key_file, "wb") as f:
            f.write(_ENCRYPTION_KEY)

FERNET = Fernet(_ENCRYPTION_KEY)
