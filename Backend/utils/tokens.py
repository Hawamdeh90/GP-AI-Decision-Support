from flask_jwt_extended import create_access_token, create_refresh_token

def generate_tokens(identity, role, remember_me=False):
    additional_claims = {"role": role}
    access_token = create_access_token(identity=identity, additional_claims=additional_claims)
    refresh_token = None
    if remember_me:
        refresh_token = create_refresh_token(identity=identity, additional_claims=additional_claims)
    return access_token, refresh_token
