# backend/models/__init__.py
"""
Convenience imports for SQLAlchemy models.

This file should ONLY expose model classes – not blueprints or routes.
"""

from .user import User
from .patient import Patient
from .diagnosis import Diagnosis
from .map_case import MapCase
from .training_attempt import TrainingAttempt

__all__ = [
    "User",
    "Patient",
    "Diagnosis",
    "TrainingAttempt",
    "MapCase",
]
