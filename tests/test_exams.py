from app import app
from routes.exams import read_exams_data
with app.app_context():
    print(read_exams_data())
