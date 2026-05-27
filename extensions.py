from flask_jwt_extended import JWTManager
from flask_bcrypt import Bcrypt
from cryptography.fernet import Fernet

jwt = JWTManager()
bcrypt = Bcrypt()
fernet = None
