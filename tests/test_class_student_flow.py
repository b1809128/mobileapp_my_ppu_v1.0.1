#!/usr/bin/env python3
"""
Test script to verify class creation and student course loading
"""

import os
import sys
import sqlite3
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from core.database import get_db_connection

def test_flow():
    print("="*60)
    print("Testing Class + Student Course Loading")
    print("="*60)
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Clean up test objects from previous runs if any
    test_student_id = 'HV_TEST_EXCEL_001'
    test_class_name = 'TEST_CLASS_EXCEL_001'
    cursor.execute('DELETE FROM user_courses WHERE user_id IN (SELECT id FROM users WHERE student_id = ?)', (test_student_id,))
    cursor.execute('DELETE FROM users WHERE student_id = ?', (test_student_id,))
    cursor.execute('DELETE FROM classes WHERE class_name = ?', (test_class_name,))
    conn.commit()

    # 1. Xem classes hiện tại
    print("\n1. Current classes:")
    classes = cursor.execute('SELECT id, class_name, curriculum_file FROM classes').fetchall()
    for c in classes:
        print(f"   ID {c[0]}: {c[1]} -> {c[2]}")
    
    # 2. Tạo lớp test với curriculum file
    print(f"\n2. Creating test class: {test_class_name}")
    try:
        cursor.execute('''
            INSERT INTO classes (class_name, curriculum_file) 
            VALUES (?, ?)
        ''', (test_class_name, 'khht_dths.xlsx'))
        conn.commit()
        print(f"   ✅ Class created")
    except Exception as e:
        print(f"   ❌ Error: {e}")
        conn.close()
        return False
    
    # 3. Query lớp vừa tạo để xem curriculum_file
    print(f"\n3. Verifying class in DB:")
    cls = cursor.execute('SELECT id, class_name, curriculum_file FROM classes WHERE class_name = ?', 
                        (test_class_name,)).fetchone()
    if cls:
        print(f"   ID: {cls[0]}")
        print(f"   Name: {cls[1]}")
        print(f"   Curriculum: {cls[2]}")
    else:
        print(f"   ❌ Class not found!")
        conn.close()
        return False
    
    # 4. Tạo student account
    test_student_id = 'HV_TEST_EXCEL_001'
    print(f"\n4. Creating test student: {test_student_id}")
    try:
        cursor.execute('''
            INSERT INTO users (name, student_id, class_name, role, password, is_active)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', ('Học Viên Test Excel', test_student_id, test_class_name, 'student', '123456', 1))
        user_id = cursor.lastrowid
        print(f"   ✅ User {user_id} created")
    except Exception as e:
        print(f"   ❌ Error: {e}")
        conn.close()
        return False
    
    # 5. Simulate course loading logic
    print(f"\n5. Simulating course loading for user {user_id}:")
    curriculum_file = cls[2]
    print(f"   Curriculum file: {curriculum_file}")
    
    if curriculum_file and curriculum_file.endswith('.xlsx'):
        file_path = os.path.join(os.path.dirname(__file__), 'data', curriculum_file)
        print(f"   File path: {file_path}")
        print(f"   File exists: {os.path.exists(file_path)}")
        
        if os.path.exists(file_path):
            import openpyxl
            courses_parsed = []
            
            try:
                wb = openpyxl.load_workbook(file_path, data_only=True)
                ws = wb.active
                current_semester = 'I'
                
                for row in ws.iter_rows(values_only=True):
                    if not any(row):
                        continue
                    if row[3] == 'Tên học phần':
                        continue
                    if row[1] and isinstance(row[1], str):
                        current_semester = str(row[1]).strip()
                    
                    code = row[4]
                    if not code or code == 'Mã học phần':
                        continue
                    
                    try:
                        credits_val = int(row[5]) if row[5] else 0
                        hours_val = int(row[6]) if row[6] else 0
                        dept = str(row[7]).strip() if row[7] else 'Khác'
                        
                        courses_parsed.append({
                            'code': str(code).strip(),
                            'name': str(row[3]).strip(),
                            'credits': credits_val,
                            'hours': hours_val,
                            'department': dept,
                            'semester': current_semester
                        })
                    except:
                        continue
                
                print(f"   ✅ Parsed {len(courses_parsed)} courses from Excel")
                
                # Insert courses into DB
                print(f"\n6. Inserting courses into user_courses:")
                for course in courses_parsed:
                    cursor.execute('''
                        INSERT INTO user_courses 
                        (user_id, course_code, course_name, credits, hours, department, semester, status, is_custom)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 'Chưa học', 0)
                    ''', (
                        user_id,
                        course['code'],
                        course['name'],
                        course['credits'],
                        course['hours'],
                        course['department'],
                        course['semester']
                    ))
                conn.commit()
                print(f"   ✅ Inserted {len(courses_parsed)} courses")
                
            except Exception as e:
                print(f"   ❌ Error parsing Excel: {e}")
                import traceback
                traceback.print_exc()
    
    # 7. Verify courses in DB
    print(f"\n7. Verifying courses in user_courses:")
    courses = cursor.execute('''
        SELECT course_code, course_name, credits, hours, semester 
        FROM user_courses 
        WHERE user_id = ? 
        ORDER BY semester, course_code
    ''', (user_id,)).fetchall()
    
    if courses:
        print(f"   ✅ Found {len(courses)} courses for user {user_id}")
        by_sem = {}
        for c in courses:
            sem = c[4]
            if sem not in by_sem:
                by_sem[sem] = 0
            by_sem[sem] += 1
        
        for sem in sorted(by_sem.keys()):
            print(f"      Semester {sem}: {by_sem[sem]} courses")
        
        # Show first 3 courses
        print(f"   First 3 courses:")
        for c in courses[:3]:
            print(f"      {c[0]} - {c[1][:40]}... ({c[2]} tín chỉ, {c[3]} tiết)")
    else:
        print(f"   ❌ No courses found!")
    
    conn.close()
    print("\n" + "="*60)
    print("✅ TEST COMPLETED")
    print("="*60)
    return True

if __name__ == '__main__':
    test_flow()
