import re

def is_strong_password(password: str) -> bool:
    """
    A strong password must have:
    - at least 8 characters
    - uppercase letter
    - lowercase letter
    - digit
    - special character
    """
    if len(password) < 8:
        return False

    if not re.search(r"[A-Z]", password):
        return False

    if not re.search(r"[a-z]", password):
        return False

    if not re.search(r"\d", password):
        return False

    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False

    return True
