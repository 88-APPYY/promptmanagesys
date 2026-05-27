from flask import request, jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity


def get_current_user_id():
    try:
        verify_jwt_in_request(optional=True)
        return get_jwt_identity()
    except Exception:
        return None


def get_optional_user_id():
    try:
        verify_jwt_in_request(optional=True)
        uid = get_jwt_identity()
        return uid if uid else None
    except Exception:
        return None
