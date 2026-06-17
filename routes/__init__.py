from .schedule import schedule_bp
from .users import users_bp
from .courses import courses_bp
from .activities import activities_bp
from .awards import awards_bp
from .auth import auth_bp
from .admin import admin_bp
from .exams import exams_bp
from .lecturer import lecturer_bp
from .duty_gate import duty_gate_bp
from .library import library_bp

__all__ = [
    'schedule_bp', 'users_bp', 'courses_bp', 
    'activities_bp', 'awards_bp', 'auth_bp', 'admin_bp', 'exams_bp',
    'lecturer_bp', 'duty_gate_bp', 'library_bp'
]
