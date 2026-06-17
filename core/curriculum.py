"""
core/curriculum.py — Logic xử lý chương trình đào tạo (KHHT)

Tách từ routes/admin.py để tái sử dụng ở nhiều nơi.
"""

import os
import json

import openpyxl


def load_courses_from_curriculum(
    curriculum_file,
    user_id,
    cursor,
    debug_prefix: str = "",
    force_excel_only: bool = False,
):
    """
    Nạp danh sách môn học cho một học viên từ file chương trình đào tạo (Excel/JSON).

    Ưu tiên file JSON nếu tồn tại (cho phép admin chỉnh sửa trực tiếp).
    Nếu không có JSON, đọc từ file Excel gốc.

    Args:
        curriculum_file: Tên file chương trình (ví dụ: 'khht_qlhc.xlsx')
        user_id: ID học viên cần nạp môn học
        cursor: DB cursor
        debug_prefix: Tiền tố cho thông điệp debug
        force_excel_only: Nếu True và curriculum_file đã được chỉ định, không fallback về Excel mặc định

    Returns:
        Tuple (success: bool, message: str, course_count: int)
    """
    from flask import current_app

    courses_to_insert = []
    debug_msg = debug_prefix

    # Nếu chưa có curriculum_file, suy ra từ tên lớp học viên
    if not curriculum_file:
        cursor.execute("SELECT class_name FROM users WHERE id = ?", (user_id,))
        user_row = cursor.fetchone()
        class_name = user_row['class_name'] if user_row else ""
        if class_name:
            first_class = [c.strip() for c in class_name.split(',') if c.strip()][0]
            cursor.execute("SELECT curriculum_file FROM classes WHERE class_name = ?", (first_class,))
            cls_row = cursor.fetchone()
            if cls_row and cls_row['curriculum_file']:
                curriculum_file = cls_row['curriculum_file']
            elif "QLHC" in first_class:
                curriculum_file = "khht_qlhc.xlsx"
            else:
                curriculum_file = "khht_dths.xlsx"
        else:
            curriculum_file = "khht_dths.xlsx"

    if not (curriculum_file and curriculum_file.endswith('.xlsx')):
        debug_msg += "Invalid curriculum file format. "
        return False, debug_msg, 0

    json_file_name = curriculum_file.replace('.xlsx', '.json')
    json_file_path = os.path.join(current_app.root_path, 'data', json_file_name)
    file_path = os.path.join(current_app.root_path, 'data', curriculum_file)

    # Ưu tiên JSON override
    if os.path.exists(json_file_path):
        debug_msg += f"Found JSON override: {json_file_name}. "
        try:
            with open(json_file_path, 'r', encoding='utf-8') as f:
                courses_to_insert = json.load(f)
        except Exception as e:
            debug_msg += f"ERROR reading {json_file_name}: {e}. "
            return False, debug_msg, 0

    # Fallback sang Excel nếu chưa có dữ liệu
    if not courses_to_insert:
        debug_msg += f"File: {curriculum_file}, Path: {file_path}. "
        if not (os.path.exists(file_path) and os.path.isfile(file_path)):
            debug_msg += "File NOT found on disk. "
            return False, debug_msg, 0

        debug_msg += "Exists. Parsing..."
        try:
            wb = openpyxl.load_workbook(file_path, data_only=True)
            ws = wb.active
            current_semester = 'I'
            auto_code_counter = 1

            for row_idx, row in enumerate(ws.iter_rows(values_only=True)):
                if not any(row):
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
                    courses_to_insert.append({
                        'code': str(code).strip(),
                        'name': course_name,
                        'credits': credits_val,
                        'hours': hours_val,
                        'department': dept,
                        'semester': current_semester,
                    })
                except Exception as parse_err:
                    print(f"Error parsing row {row_idx}: {parse_err}")
                    continue
        except Exception as excel_err:
            debug_msg += f"ERROR: {excel_err}. "
            return False, debug_msg, 0

    # Chèn môn học vào DB (tránh trùng lặp)
    for course in courses_to_insert:
        course_code = str(course['code']).strip()
        cursor.execute(
            "SELECT 1 FROM user_courses WHERE user_id = ? AND course_code = ?",
            (user_id, course_code)
        )
        if cursor.fetchone():
            continue
            
        cursor.execute(
            '''
            INSERT INTO user_courses 
            (user_id, course_code, course_name, credits, hours, department, semester, status, is_custom)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Chưa học', 0)
            ''',
            (
                user_id,
                course_code,
                course['name'],
                course['credits'],
                course['hours'],
                course['department'],
                course['semester'],
            ),
        )

    debug_msg += f"Courses inserted: {len(courses_to_insert)}"
    return True, debug_msg, len(courses_to_insert)


def parse_excel_curriculum(file_path: str) -> list[dict]:
    """
    Đọc và phân tích file Excel chương trình đào tạo.
    Trả về danh sách dict môn học.
    """
    courses = []
    current_semester = 'I'
    auto_code_counter = 1

    wb = openpyxl.load_workbook(file_path, data_only=True)
    ws = wb.active

    for row_idx, row in enumerate(ws.iter_rows(values_only=True)):
        if not any(row):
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
            courses.append({
                'code': str(code).strip(),
                'name': course_name,
                'credits': credits_val,
                'hours': hours_val,
                'department': dept,
                'semester': current_semester,
            })
        except Exception as parse_err:
            print(f"Error parsing row {row_idx}: {parse_err}")
            continue

    return courses
