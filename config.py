import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-change-me-in-production")
    DATABASE = os.path.join(BASE_DIR, "prompts.db")
    FERNET_KEY_PATH = os.path.join(BASE_DIR, ".fernet.key")
