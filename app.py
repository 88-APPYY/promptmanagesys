from flask import Flask, render_template, redirect, url_for, request, jsonify
from flask_login import LoginManager, current_user
from config import Config
from database import init_db
from models import UserModel

login_manager = LoginManager()


@login_manager.user_loader
def load_user(user_id):
    from auth.routes import User
    row = UserModel.get_by_id(int(user_id))
    if row:
        return User(row["id"], row["username"], row["display_name"])
    return None


@login_manager.unauthorized_handler
def unauthorized():
    if request.path.startswith("/api/") or request.path.startswith("/auth/"):
        return jsonify({"error": "Authentication required"}), 401
    return redirect(url_for("login_page"))


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    login_manager.init_app(app)
    init_db()

    # Register blueprints
    from auth.routes import auth_bp
    from prompts.routes import prompts_bp
    from api_test.routes import api_test_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(prompts_bp)
    app.register_blueprint(api_test_bp)

    # ── Page routes ─────────────────────────────────────
    @app.route("/")
    def index_page():
        if not current_user.is_authenticated:
            return redirect(url_for("login_page"))
        return render_template("index.html")

    @app.route("/login")
    def login_page():
        if current_user.is_authenticated:
            return redirect(url_for("index_page"))
        return render_template("login.html")

    @app.route("/settings")
    def settings_page():
        if not current_user.is_authenticated:
            return redirect(url_for("login_page"))
        return render_template("settings.html")

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=True, port=5000)
