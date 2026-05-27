import os
from flask import Flask, render_template, redirect, url_for
from config import Config
from extensions import jwt, bcrypt, fernet as fernet_ext
from database import init_db, run_migrations, rebuild_fts
from cryptography.fernet import Fernet


def _init_fernet(app):
    key_file = app.config.get("FERNET_KEY_FILE", ".fernet_key")
    if os.path.exists(key_file):
        with open(key_file, "rb") as f:
            key = f.read()
    else:
        key = Fernet.generate_key()
        with open(key_file, "wb") as f:
            f.write(key)
    import extensions
    extensions.fernet = Fernet(key)


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    app.config["JWT_TOKEN_LOCATION"] = ["headers"]
    app.config["JWT_COOKIE_CSRF_PROTECT"] = False

    jwt.init_app(app)
    bcrypt.init_app(app)
    _init_fernet(app)

    from blueprints.auth import auth_bp
    from blueprints.prompts import prompts_bp
    from blueprints.search import search_bp
    from blueprints.llm import llm_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(prompts_bp, url_prefix="/api/prompts")
    app.register_blueprint(search_bp, url_prefix="/api/search")
    app.register_blueprint(llm_bp, url_prefix="/api/llm")

    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/login")
    def login_page():
        return render_template("login.html")

    with app.app_context():
        init_db()
        run_migrations()
        try:
            rebuild_fts()
        except Exception:
            pass

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=True, port=5000)
