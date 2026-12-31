# backend/routes/__init__.py
from flask import Flask

from .auth import auth_bp
from .patients import patients_bp
from .training import training_bp
from .map import map_bp
from .analytics import analytics_bp  
from .supervisor import supervisor_bp
from .models_page import models_bp
from .admin_routes import admin_bp 
from .diagnoses import diagnoses_bp
def register_routes(app: Flask) -> None:
    """
    Register all Flask blueprints on the given app.
    """
    app.register_blueprint(auth_bp, url_prefix="/api" + auth_bp.url_prefix)
    app.register_blueprint(patients_bp, url_prefix="/api" + patients_bp.url_prefix)
    app.register_blueprint(training_bp, url_prefix="/api" + training_bp.url_prefix)
    app.register_blueprint(map_bp, url_prefix="/api" + map_bp.url_prefix)
    app.register_blueprint(analytics_bp, url_prefix="/api" + analytics_bp.url_prefix) 
    app.register_blueprint(supervisor_bp, url_prefix="/api" + supervisor_bp.url_prefix)
    app.register_blueprint(models_bp, url_prefix="/api" + models_bp.url_prefix)
    app.register_blueprint(admin_bp, url_prefix="/api" + admin_bp.url_prefix)
    app.register_blueprint(diagnoses_bp, url_prefix="/api" + diagnoses_bp.url_prefix)
