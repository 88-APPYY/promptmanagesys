from flask import Flask, redirect, url_for, request
from flask_login import current_user
from database import init_db
from auth import login_manager
from config import SECRET_KEY


def create_app():
    init_db()

    app = Flask(__name__)
    app.secret_key = SECRET_KEY

    # 配置 Flask-Login
    login_manager.init_app(app)
    login_manager.login_view = None  # 我们用前端处理跳转

    # 注册蓝图
    from blueprints.auth_bp import auth_bp
    from blueprints.prompt_bp import prompt_bp
    from blueprints.settings_bp import settings_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(prompt_bp)
    app.register_blueprint(settings_bp)

    # 根路由：未登录跳转登录页，已登录进入主页面
    @app.route("/")
    def index():
        if not current_user.is_authenticated:
            return redirect(url_for("auth.login_page"))
        from flask import render_template
        return render_template("index.html")

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=True, port=5000)
