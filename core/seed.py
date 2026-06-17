"""
core/seed.py — Dữ liệu mẫu khởi tạo ban đầu

Chứa toàn bộ logic seed: admin, giảng viên, học viên demo.
Được gọi từ core/database.py trong hàm init_db().
"""

import os

from config import DATA_DIR


# Danh sách khoa/bộ môn giảng viên mặc định
FACULTY_DEPARTMENTS = [
    {"name": "Khoa Lý luận chính trị",          "code": "gvllct",   "dept_str": "K.LLCT"},
    {"name": "Khoa Luật",                        "code": "gvluat",   "dept_str": "K.Luật"},
    {"name": "Khoa Nghiệp vụ cơ bản",           "code": "gvnvcb",   "dept_str": "K.NVCB"},
    {"name": "Khoa Ngoại ngữ - Tin học",        "code": "gvnnth",   "dept_str": "K.NN-TH"},
    {"name": "Khoa Cảnh sát vũ trang",          "code": "gvcsvt",   "dept_str": "K.CSVT"},
    {"name": "Khoa Kỹ thuật hình sự",           "code": "gvkths",   "dept_str": "K.KTHS"},
    {"name": "Khoa Cảnh sát giao thông",        "code": "gvcsgt",   "dept_str": "K.CSGT"},
    {"name": "Khoa Thi hành án hình sự",        "code": "gvthahs",  "dept_str": "K.THAHS"},
    {"name": "Khoa Quản lý hành chính",         "code": "gvqlhc",   "dept_str": "K.QLHC,K. QLHC"},
    {"name": "Khoa Nghiệp vụ Điều tra hình sự", "code": "gvdths",   "dept_str": "K. NV ĐTHS,K.NV ĐTHS"},
    {"name": "Bộ môn Hồ sơ - Kỹ thuật - Môi trường", "code": "gvhsktmt", "dept_str": "HS/KT/MT"},
    {"name": "Bộ môn Khác",                     "code": "gvkhac",   "dept_str": "Khác,Tự chọn/Khác"},
]

# Học viên demo
DEMO_STUDENTS = [
    {"name": "Nguyễn Văn An",  "student_id": "0102T5D5SA", "class_name": "D5S-VB2A-ĐTHS1", "position": "Trung đội trưởng"},
    {"name": "Trần Thị Bình",  "student_id": "0203T5D5SB", "class_name": "D5S-VB2A-ĐTHS1", "position": "Học viên"},
    {"name": "Lê Văn Cường",   "student_id": "0304T5D5SC", "class_name": "D5S-VB2A-ĐTHS2", "position": "Học viên"},
]


def _seed_admin(cursor) -> None:
    """Tạo tài khoản quản trị viên mặc định nếu chưa có."""
    cursor.execute("SELECT id FROM users WHERE student_id = 'sysdhcs'")
    if not cursor.fetchone():
        cursor.execute(
            "INSERT INTO users (name, student_id, role, password) VALUES (?, ?, 'admin', ?)",
            ('Quản trị hệ thống', 'sysdhcs', 'sysdhcs'),
        )


def _seed_homeroom_lecturer(cursor) -> None:
    """Tạo tài khoản giảng viên chủ nhiệm mặc định nếu chưa có."""
    cursor.execute("SELECT id FROM users WHERE student_id = 'gvdhcs'")
    if not cursor.fetchone():
        cursor.execute(
            "INSERT INTO users (name, student_id, class_name, role, password) VALUES (?, ?, ?, 'lecturer', ?)",
            ('Giảng viên chủ nhiệm', 'gvdhcs', 'D5S-VB2A-ĐTHS1,D5S-VB2A-ĐTHS3', 'gvdhcs'),
        )


def _seed_faculty_lecturers(cursor) -> None:
    """Tạo các tài khoản giảng viên bộ môn/khoa nếu chưa có."""
    for f in FACULTY_DEPARTMENTS:
        cursor.execute("SELECT id FROM users WHERE student_id = ?", (f["code"],))
        if not cursor.fetchone():
            cursor.execute(
                "INSERT INTO users (name, student_id, role, password, department) VALUES (?, ?, 'lecturer', ?, ?)",
                (f["name"], f["code"], f["code"], f["dept_str"]),
            )


def _seed_update_existing_student(cursor) -> None:
    """Cập nhật học viên 'Nguyễn Hồ Quốc Huy' nếu tồn tại về đúng lớp/vai trò."""
    cursor.execute("SELECT id FROM users WHERE name = 'Nguyễn Hồ Quốc Huy'")
    existing = cursor.fetchone()
    if existing:
        cursor.execute(
            "UPDATE users SET class_name = 'D5S-VB2A-ĐTHS3', role = 'student', password = student_id WHERE id = ?",
            (existing['id'],),
        )
    # Cập nhật chức vụ Trung đội trưởng cho Nguyễn Văn An
    cursor.execute("UPDATE users SET position = 'Trung đội trưởng' WHERE student_id = '0102T5D5SA'")


def _load_courses_from_excel_for_seed(cursor, user_id: int, class_name: str) -> None:
    """
    Nạp môn học từ file Excel cho học viên mới trong quá trình seed.
    Tách riêng khỏi core/curriculum.py để tránh circular import (không dùng Flask context).
    """
    cur_file = "khht_dths.xlsx"
    if class_name and "QLHC" in class_name:
        cur_file = "khht_qlhc.xlsx"

    excel_path = os.path.join(DATA_DIR, cur_file)
    if not os.path.exists(excel_path):
        return

    try:
        import openpyxl
        wb = openpyxl.load_workbook(excel_path, data_only=True)
        ws = wb.active
        current_semester = 'I'
        auto_code_counter = 1

        for row_idx, row in enumerate(ws.iter_rows(values_only=True)):
            if not row or not any(row):
                continue
            if row[3] in ('Tên học phần', 'Tổng cộng', 'Tổng số toàn khoá'):
                continue
            if not row[3]:
                continue
            if row[1] and isinstance(row[1], str):
                current_semester = str(row[1]).strip()

            code = row[4]
            course_name = str(row[3]).strip()
            if not code or code == 'Mã học phần':
                code = f'AUTO_{current_semester}_{auto_code_counter:02d}'
                auto_code_counter += 1

            try:
                credits_val = int(row[5]) if row[5] else 0
                hours_val = int(row[6]) if row[6] else 0
                dept = str(row[7]).strip() if row[7] else 'Khác'

                c_code = str(code).strip()
                cursor.execute(
                    "SELECT 1 FROM user_courses WHERE user_id = ? AND course_code = ?",
                    (user_id, c_code)
                )
                if cursor.fetchone():
                    continue

                cursor.execute(
                    '''
                    INSERT INTO user_courses
                    (user_id, course_code, course_name, credits, hours, department, semester, status, is_custom)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'Chưa học', 0)
                    ''',
                    (user_id, c_code, course_name, credits_val, hours_val, dept, current_semester),
                )
            except Exception as parse_err:
                print(f"Error parsing row {row_idx} during seed: {parse_err}")

    except Exception as excel_err:
        print(f"Error reading Excel {cur_file} during seed: {excel_err}")


def _seed_demo_students(cursor) -> None:
    """Tạo các học viên demo và nạp môn học tương ứng."""
    for student in DEMO_STUDENTS:
        cursor.execute("SELECT id FROM users WHERE student_id = ?", (student["student_id"],))
        if not cursor.fetchone():
            cursor.execute(
                "INSERT INTO users (name, student_id, class_name, role, password, position) VALUES (?, ?, ?, 'student', ?, ?)",
                (student["name"], student["student_id"], student["class_name"], student["student_id"], student.get("position", "")),
            )
            user_id = cursor.lastrowid
            _load_courses_from_excel_for_seed(cursor, user_id, student["class_name"])


def _seed_library(cursor) -> None:
    """Tạo tài khoản thuvien chuyên trách và danh sách sách mẫu."""
    # 1. Tạo tài khoản thuvien
    cursor.execute("SELECT id FROM users WHERE student_id = 'thuvien'")
    if not cursor.fetchone():
        cursor.execute(
            """
            INSERT INTO users (name, student_id, role, password, position, email, phone, is_active)
            VALUES (?, ?, 'librarian', ?, ?, ?, ?, 1)
            """,
            ('Cán bộ Thư viện', 'thuvien', 'thuvien', 'Cán bộ Thư viện', 'thuvien@ppu.edu.vn', '0987654321')
        )
    
    # 2. Tạo một số sách mẫu nếu bảng books chưa có dữ liệu
    cursor.execute("SELECT COUNT(*) as count FROM books")
    row = cursor.fetchone()
    if row and row['count'] == 0:
        sample_books = [
            ('NV-01', 'Nghiệp vụ Trinh sát Cảnh sát (Tập 1)', 'Mật', 10, 10, 'Kệ A1-01', 'Khoa Nghiệp vụ cơ bản'),
            ('NV-02', 'Hồ sơ Nghiệp vụ Cảnh sát Nhân dân', 'Mật', 5, 5, 'Kệ A1-02', 'Bộ môn Hồ sơ - Kỹ thuật - Môi trường'),
            ('GT-01', 'Giáo trình Triết học Mác - Lênin', 'Bình thường', 50, 50, 'Kệ B2-04', 'Khoa Lý luận chính trị'),
            ('GT-02', 'Giáo trình Tin học Đại cương', 'Bình thường', 30, 30, 'Kệ C1-03', 'Khoa Ngoại ngữ - Tin học')
        ]
        cursor.executemany(
            """
            INSERT INTO books (book_code, title, security_level, total_qty, available_qty, shelf_location, department)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            sample_books
        )


def seed_all(cursor) -> None:
    """Gọi tất cả các hàm seed theo thứ tự."""
    _seed_admin(cursor)
    _seed_homeroom_lecturer(cursor)
    _seed_faculty_lecturers(cursor)
    _seed_update_existing_student(cursor)
    _seed_demo_students(cursor)
    _seed_library(cursor)

