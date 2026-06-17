"""
core/database.py — Khởi tạo schema và migrations cho cơ sở dữ liệu
"""

import os
import sqlite3

from config import DATABASE_PATH, DATA_DIR


def get_db_connection() -> sqlite3.Connection:
    """Tạo và trả về kết nối tới cơ sở dữ liệu SQLite."""
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _create_tables(cursor: sqlite3.Cursor) -> None:
    """Tạo tất cả các bảng nếu chưa tồn tại."""

    # Bảng users
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT    NOT NULL,
            student_id  TEXT    UNIQUE NOT NULL,
            class_name  TEXT,
            role        TEXT    DEFAULT 'student',
            password    TEXT,
            rank        TEXT,
            position    TEXT,
            email       TEXT,
            phone       TEXT,
            is_active   INTEGER DEFAULT 1,
            created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Bảng access_logs
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS access_logs (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            username   TEXT    NOT NULL,
            role       TEXT    NOT NULL,
            action     TEXT    NOT NULL,
            ip_address TEXT,
            timestamp  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Bảng user_courses
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS user_courses (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id      INTEGER,
            course_code  TEXT    NOT NULL,
            course_name  TEXT    NOT NULL,
            credits      INTEGER NOT NULL,
            hours        INTEGER NOT NULL,
            department   TEXT    NOT NULL,
            semester     TEXT    NOT NULL,
            status       TEXT    DEFAULT 'Chưa học',
            midterm_grade REAL,
            exam_grade   REAL,
            final_grade  REAL,
            grade_four   REAL,
            grade_letter TEXT,
            is_custom    INTEGER DEFAULT 0,
            is_edited    INTEGER DEFAULT 0,
            updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')

    # Bảng youth_union_activities
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS youth_union_activities (
            id                INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id           INTEGER NOT NULL,
            registration_date TEXT    NOT NULL,
            activity_name     TEXT    NOT NULL,
            organizer         TEXT    NOT NULL,
            participation_date TEXT,
            proof_image       TEXT,
            status            TEXT    DEFAULT 'Chưa tham gia',
            created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')

    # Bảng user_awards
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS user_awards (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id         INTEGER NOT NULL,
            award_date      TEXT    NOT NULL,
            award_name      TEXT    NOT NULL,
            awarding_body   TEXT    NOT NULL,
            decision_number TEXT,
            proof_image     TEXT,
            status          TEXT    DEFAULT 'Đã nhận',
            created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')

    # Bảng announcements
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS announcements (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            title       TEXT    NOT NULL,
            content     TEXT    NOT NULL,
            target_role TEXT    DEFAULT 'ALL',
            target_class TEXT   DEFAULT 'ALL',
            created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Bảng classes
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS classes (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            class_name      TEXT    UNIQUE NOT NULL,
            curriculum_file TEXT    DEFAULT NULL,
            created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Bảng guard_schedules
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS guard_schedules (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            class_name   TEXT    NOT NULL,
            user_id      INTEGER NOT NULL,
            duty_date    TEXT    NOT NULL,
            shift        TEXT    NOT NULL,
            location     TEXT    NOT NULL,
            status       TEXT    DEFAULT 'Chờ phê duyệt',
            created_by   INTEGER NOT NULL,
            created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')

    # Bảng gate_passes
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS gate_passes (
            id                  INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id             INTEGER NOT NULL,
            class_name          TEXT    NOT NULL,
            exit_date           TEXT    NOT NULL,
            reason              TEXT    NOT NULL,
            expected_exit_time  TEXT    NOT NULL,
            expected_return_time TEXT    NOT NULL,
            actual_exit_time    TEXT,
            actual_return_time  TEXT,
            status              TEXT    DEFAULT 'Chờ phê duyệt',
            created_by          INTEGER NOT NULL,
            created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')

    # Bảng books
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS books (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            book_code       TEXT    UNIQUE NOT NULL,
            title           TEXT    NOT NULL,
            security_level  TEXT    NOT NULL,
            total_qty       INTEGER NOT NULL DEFAULT 0,
            available_qty   INTEGER NOT NULL DEFAULT 0,
            shelf_location  TEXT,
            department      TEXT    NOT NULL,
            status          TEXT    NOT NULL DEFAULT 'Đã duyệt',
            created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Bảng book_loans
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS book_loans (
            id                    INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id               INTEGER NOT NULL,
            user_id               INTEGER NOT NULL,
            borrow_qty            INTEGER NOT NULL DEFAULT 1,
            request_borrow_date   TEXT    NOT NULL,
            request_return_date   TEXT    NOT NULL,
            actual_return_date    TEXT,
            borrowing_unit        TEXT    NOT NULL,
            approving_officer_id  INTEGER,
            status                TEXT    DEFAULT 'Chờ phê duyệt',
            created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (approving_officer_id) REFERENCES users(id)
        )
    ''')



def _run_migrations(cursor: sqlite3.Cursor) -> None:
    """Chạy các migrations để nâng cấp schema từ phiên bản cũ."""

    # Migration: thêm các cột mới vào bảng users
    user_new_columns = [
        ("class_name",  "TEXT"),
        ("role",        "TEXT DEFAULT 'student'"),
        ("password",    "TEXT"),
        ("rank",        "TEXT"),
        ("position",    "TEXT"),
        ("email",       "TEXT"),
        ("phone",       "TEXT"),
        ("is_active",   "INTEGER DEFAULT 1"),
        ("department",  "TEXT"),
    ]
    for col, col_type in user_new_columns:
        try:
            cursor.execute(f"SELECT {col} FROM users LIMIT 1")
        except sqlite3.OperationalError:
            cursor.execute(f"ALTER TABLE users ADD COLUMN {col} {col_type}")

    # Migration: thêm cột curriculum_file vào bảng classes
    try:
        cursor.execute('ALTER TABLE classes ADD COLUMN curriculum_file TEXT DEFAULT NULL')
    except sqlite3.OperationalError:
        pass  # Cột đã tồn tại

    # Migration: thêm cột is_edited vào bảng user_courses
    try:
        cursor.execute("SELECT is_edited FROM user_courses LIMIT 1")
    except sqlite3.OperationalError:
        cursor.execute("ALTER TABLE user_courses ADD COLUMN is_edited INTEGER DEFAULT 0")

    # Migration: thêm cột status vào bảng books
    try:
        cursor.execute("SELECT status FROM books LIMIT 1")
    except sqlite3.OperationalError:
        cursor.execute("ALTER TABLE books ADD COLUMN status TEXT NOT NULL DEFAULT 'Đã duyệt'")


def _sync_classes(cursor: sqlite3.Cursor) -> None:
    """
    Tự động quét các lớp hiện tại trong bảng users và đảm bảo
    chúng xuất hiện trong bảng classes với curriculum_file mặc định.
    """
    cursor.execute(
        "SELECT DISTINCT class_name FROM users WHERE class_name IS NOT NULL AND class_name != ''"
    )
    existing_classes = cursor.fetchall()
    for row in existing_classes:
        class_list = [c.strip() for c in row['class_name'].split(',') if c.strip()]
        for c_name in class_list:
            cur_file = None
            if "ĐTHS" in c_name or "DTHS" in c_name:
                cur_file = "khht_dths.xlsx"
            elif "QLHC" in c_name:
                cur_file = "khht_qlhc.xlsx"
            try:
                cursor.execute(
                    "INSERT OR IGNORE INTO classes (class_name, curriculum_file) VALUES (?, ?)",
                    (c_name, cur_file),
                )
                if cur_file:
                    cursor.execute(
                        "UPDATE classes SET curriculum_file = ? WHERE class_name = ? AND (curriculum_file IS NULL OR curriculum_file = '')",
                        (cur_file, c_name),
                    )
            except sqlite3.Error as e:
                print("Lỗi chèn lớp học:", e)


def init_db() -> None:
    """
    Điểm vào khởi tạo cơ sở dữ liệu:
    1. Tạo thư mục data/ nếu chưa có
    2. Tạo các bảng
    3. Chạy migrations
    4. Seed dữ liệu mẫu
    5. Đồng bộ bảng classes
    """
    os.makedirs(DATA_DIR, exist_ok=True)

    conn = get_db_connection()
    cursor = conn.cursor()

    _create_tables(cursor)
    _run_migrations(cursor)

    # Import seed ở đây để tránh circular import
    from core.seed import seed_all
    seed_all(cursor)

    _sync_classes(cursor)

    conn.commit()
    conn.close()
    print("✅ Database initialized successfully.")
