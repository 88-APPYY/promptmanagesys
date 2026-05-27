import os


class Config:
    DB_PATH = os.environ.get("DB_PATH", "prompts.db")
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "dev-secret-key-change-in-production-32ch")
    FERNET_KEY_FILE = os.environ.get("FERNET_KEY_FILE", ".fernet_key")
    JIEBA_ENABLED = os.environ.get("JIEBA_ENABLED", "1") == "1"
