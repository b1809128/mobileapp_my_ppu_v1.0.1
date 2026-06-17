import sqlite3
from app import app
from routes.admin import load_courses_from_curriculum

with app.app_context():
    conn = sqlite3.connect('data/database.db')
    cursor = conn.cursor()
    success, msg, count = load_courses_from_curriculum('khht_dths.xlsx', 2, cursor, force_excel_only=True)
    print(f"Success: {success}, msg: {msg}, count: {count}")
    conn.commit()
    conn.close()
