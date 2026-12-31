def validate_patient_payload(data: dict):
    errors = []
    first_name = (data.get("first_name") or "").strip()
    last_name = (data.get("last_name") or "").strip()
    age = data.get("age")
    sex = (data.get("sex") or "").strip()
    postcode = (data.get("postcode") or "").strip()

    if not first_name:
        errors.append("First name is required.")
    if not last_name:
        errors.append("Last name is required.")

    if age is not None and age != "":
        try:
            age_val = int(age)
            if age_val < 0 or age_val > 120:
                errors.append("Age must be between 0 and 120.")
        except ValueError:
            errors.append("Age must be a valid integer.")

    if sex and sex not in ("Male", "Female", "Other"):
        errors.append("Sex must be 'Male', 'Female', or 'Other'.")

    if postcode and len(postcode) > 20:
        errors.append("Postcode seems too long.")

    return errors
