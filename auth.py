from flask_login import LoginManager, UserMixin
from models import UserModel

login_manager = LoginManager()


class User(UserMixin):
    def __init__(self, user_id, username):
        self.id = user_id
        self.username = username

    @staticmethod
    def get(user_id):
        data = UserModel.get_by_id(user_id)
        if data:
            return User(data["id"], data["username"])
        return None


@login_manager.user_loader
def load_user(user_id):
    return User.get(int(user_id))


@login_manager.unauthorized_handler
def unauthorized():
    from flask import jsonify
    return jsonify({"error": "请先登录"}), 401
