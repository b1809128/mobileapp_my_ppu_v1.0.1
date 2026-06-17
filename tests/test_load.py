import sqlite3
import os
import openpyxl

DATABASE_PATH = 'data/database.db'
conn = sqlite3.connect(DATABASE_PATH)
cursor = conn.cursor()

def simulate_load(file_path):
    courses_to_insert = []
    wb = openpyxl.load_workbook(file_path, data_only=True)
    ws = wb.active
    current_semester = 'I'
    auto_code_counter = 1
    
    for row_idx, row in enumerate(ws.iter_rows(values_only=True)):
        if not any(row): continue
        if row[3] in ('Tên học phần', 'Tổng cộng', 'Tổng số toàn khoá'): continue
        if not row[3]: continue
        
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
                'semester': current_semester
            })
        except Exception as e:
            print(f"Parse err {row_idx}: {e}")
            
    print(f"Parsed {len(courses_to_insert)} courses")
    return courses_to_insert

simulate_load('data/khht_dths.xlsx')
