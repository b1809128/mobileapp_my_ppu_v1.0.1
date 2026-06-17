import os
import sqlite3
import json
from flask import Blueprint, jsonify, request, session, send_file
from core.database import get_db_connection
from core.utils import calculate_grades
from routes.auth import login_required, check_student_access, log_access
import pandas as pd
import io

courses_bp = Blueprint('courses', __name__)

@courses_bp.route('/api/users/<int:user_id>/courses', methods=['GET'])
@login_required()
def get_user_courses(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền truy cập thông tin của học viên này.'}), 403
        
    conn = get_db_connection()
    # Kiểm tra user tồn tại
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hồ sơ học viên'}), 404

    courses = conn.execute('''
        SELECT * FROM user_courses 
        WHERE user_id = ? 
        ORDER BY 
            CASE semester
                WHEN 'I' THEN 1
                WHEN 'II' THEN 2
                WHEN 'III' THEN 3
                WHEN 'IV' THEN 4
                WHEN 'Tốt nghiệp' THEN 5
                ELSE 6
            END,
            is_custom ASC,
            course_code ASC
    ''', (user_id,)).fetchall()
    
    # Lấy thông tin giảng viên chủ nhiệm
    homeroom_teacher = None
    if user['class_name']:
        class_name = user['class_name'].strip()
        # Tìm giảng viên có quản lý lớp này
        teachers = conn.execute("SELECT id, name, student_id, rank, position, email, phone, class_name FROM users WHERE role = 'lecturer'").fetchall()
        for t in teachers:
            if t['class_name']:
                managed_classes = [c.strip() for c in t['class_name'].split(',')]
                if class_name in managed_classes:
                    homeroom_teacher = dict(t)
                    break
    
    conn.close()
    return jsonify({
        'user': dict(user),
        'courses': [dict(c) for c in courses],
        'homeroom_teacher': homeroom_teacher
    })



@courses_bp.route('/api/users/<int:user_id>/courses/<course_code>', methods=['PUT'])
@login_required()
def update_user_course(user_id, course_code):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    curr_user = session.get('user')
    if curr_user.get('role') == 'student':
        return jsonify({'error': 'Sinh viên không có quyền thay đổi điểm hoặc tiến độ học tập.'}), 403
        
    data = request.get_json()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Kiểm tra môn học tồn tại
    course = cursor.execute('SELECT * FROM user_courses WHERE user_id = ? AND course_code = ?', 
                            (user_id, course_code)).fetchone()
    if not course:
        conn.close()
        return jsonify({'error': 'Không tìm thấy học phần này cho học viên'}), 404
        
    # Cập nhật thông tin học phần nếu có gửi lên
    if 'course_name' in data:
        course_name = data.get('course_name')
        credits = data.get('credits')
        hours = data.get('hours', 0)
        department = data.get('department')
        semester = data.get('semester')
        
        if not course_name or credits is None or not semester:
            conn.close()
            return jsonify({'error': 'Thiếu thông tin bắt buộc (Tên môn, Số tín chỉ, Học kỳ)'}), 400
            
        cursor.execute('''
            UPDATE user_courses 
            SET course_name = ?, credits = ?, hours = ?, department = ?, semester = ?, is_edited = 1
            WHERE user_id = ? AND course_code = ?
        ''', (course_name, int(credits), int(hours or 0), department, semester, user_id, course_code))
        
    # Lấy các giá trị điểm số từ request hoặc giữ nguyên giá trị cũ nếu không gửi lên
    status = data.get('status', course['status'])
    
    # Nếu trong request có trường status và nó được thay đổi
    # Hoặc nếu trạng thái là Đã hoàn thành và có gửi điểm mới lên
    if 'status' in data or 'midterm_grade' in data or 'exam_grade' in data or 'final_grade' in data:
        midterm = data.get('midterm_grade') if 'midterm_grade' in data else course['midterm_grade']
        exam = data.get('exam_grade') if 'exam_grade' in data else course['exam_grade']
        final_direct = data.get('final_grade') if 'final_grade' in data else course['final_grade']
        
        midterm_grade = float(midterm) if midterm is not None and str(midterm).strip() != "" else None
        exam_grade = float(exam) if exam is not None and str(exam).strip() != "" else None
        final_grade_direct = float(final_direct) if final_direct is not None and str(final_direct).strip() != "" else None
        
        if status == 'Đã hoàn thành':
            final_grade, grade_four, grade_letter = calculate_grades(midterm_grade, exam_grade, final_grade_direct)
        else:
            midterm_grade = None
            exam_grade = None
            final_grade = None
            grade_four = None
            grade_letter = None
    else:
        # Không có thay đổi gì về trạng thái hay điểm số
        status = course['status']
        midterm_grade = course['midterm_grade']
        exam_grade = course['exam_grade']
        final_grade = course['final_grade']
        grade_four = course['grade_four']
        grade_letter = course['grade_letter']

    cursor.execute('''
        UPDATE user_courses 
        SET status = ?, midterm_grade = ?, exam_grade = ?, final_grade = ?, grade_four = ?, grade_letter = ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ? AND course_code = ?
    ''', (status, midterm_grade, exam_grade, final_grade, grade_four, grade_letter, user_id, course_code))
    
    conn.commit()
    
    updated_course = cursor.execute('SELECT * FROM user_courses WHERE user_id = ? AND course_code = ?', 
                                    (user_id, course_code)).fetchone()
    
    # Lấy thông tin học viên để ghi log
    student = cursor.execute('SELECT name, student_id FROM users WHERE id = ?', (user_id,)).fetchone()
    conn.close()
    
    # Ghi log truy cập
    curr_user = session.get('user')
    action_text = f"Cập nhật môn {course_code} ({course['course_name']}) của học viên {student['name']} ({student['student_id']}) -> Trạng thái: {status}, Điểm TK: {final_grade if final_grade is not None else '--'}"
    log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
    
    return jsonify(dict(updated_course))

@courses_bp.route('/api/users/<int:user_id>/courses', methods=['POST'])
@login_required()
def add_custom_course(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    curr_user = session.get('user')
    if curr_user.get('role') == 'student':
        return jsonify({'error': 'Sinh viên không có quyền thêm học phần mới.'}), 403
        
    data = request.get_json()
    course_code = data.get('course_code')
    course_name = data.get('course_name')
    credits = data.get('credits')
    hours = data.get('hours')
    department = data.get('department', 'Tự chọn')
    semester = data.get('semester')
    
    status = data.get('status', 'Chưa học')
    midterm = data.get('midterm_grade')
    exam = data.get('exam_grade')
    final_direct = data.get('final_grade')
    
    if not course_code or not course_name or credits is None or not semester:
        return jsonify({'error': 'Thiếu thông tin bắt buộc (Mã môn, Tên môn, Số tín chỉ, Học kỳ)'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Kiểm tra xem mã môn đã tồn tại cho user này chưa
    existing = cursor.execute('SELECT * FROM user_courses WHERE user_id = ? AND course_code = ?', 
                              (user_id, course_code)).fetchone()
    if existing:
        conn.close()
        return jsonify({'error': f'Mã môn "{course_code}" đã tồn tại trong danh sách môn học của học viên.'}), 400
        
    midterm_grade = float(midterm) if midterm is not None and str(midterm).strip() != "" else None
    exam_grade = float(exam) if exam is not None and str(exam).strip() != "" else None
    final_grade_direct = float(final_direct) if final_direct is not None and str(final_direct).strip() != "" else None
    
    if status == 'Đã hoàn thành':
        final_grade, grade_four, grade_letter = calculate_grades(midterm_grade, exam_grade, final_grade_direct)
    else:
        midterm_grade = None
        exam_grade = None
        final_grade = None
        grade_four = None
        grade_letter = None
        
    try:
        cursor.execute('''
            INSERT INTO user_courses 
            (user_id, course_code, course_name, credits, hours, department, semester, status, 
             midterm_grade, exam_grade, final_grade, grade_four, grade_letter, is_custom, is_edited)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)
        ''', (user_id, course_code, course_name, int(credits), int(hours or 0), department, semester, status,
              midterm_grade, exam_grade, final_grade, grade_four, grade_letter))
        
        conn.commit()
        
        new_course = cursor.execute('SELECT * FROM user_courses WHERE user_id = ? AND course_code = ?', 
                                    (user_id, course_code)).fetchone()
        
        student = cursor.execute('SELECT name, student_id FROM users WHERE id = ?', (user_id,)).fetchone()
        
        # Ghi log hoạt động
        curr_user = session.get('user')
        action_text = f"Thêm môn tự chọn mới {course_code} ({course_name}) cho học viên {student['name']} ({student['student_id']})"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify(dict(new_course)), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@courses_bp.route('/api/users/<int:user_id>/courses/<course_code>', methods=['DELETE'])
@login_required()
def delete_custom_course(user_id, course_code):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    curr_user = session.get('user')
    if curr_user.get('role') == 'student':
        return jsonify({'error': 'Sinh viên không có quyền xóa học phần.'}), 403
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Kiểm tra môn học tồn tại và là môn tự thêm (is_custom = 1)
    course = cursor.execute('SELECT * FROM user_courses WHERE user_id = ? AND course_code = ?', 
                            (user_id, course_code)).fetchone()
    if not course:
        conn.close()
        return jsonify({'error': 'Không tìm thấy môn học'}), 404
        
    if course['is_custom'] == 0:
        conn.close()
        return jsonify({'error': 'Không thể xóa môn học thuộc chương trình đào tạo chính khóa.'}), 400
        
    cursor.execute('DELETE FROM user_courses WHERE user_id = ? AND course_code = ?', (user_id, course_code))
    
    student = cursor.execute('SELECT name, student_id FROM users WHERE id = ?', (user_id,)).fetchone()
    conn.commit()
    conn.close()
    
    # Ghi log hoạt động
    curr_user = session.get('user')
    action_text = f"Xóa môn tự chọn {course_code} ({course['course_name']}) của học viên {student['name']} ({student['student_id']})"
    log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
    
    return jsonify({'message': f'Đã xóa môn học "{course_code}" thành công.'})

@courses_bp.route('/api/users/<int:user_id>/import', methods=['POST'])
@login_required()
def import_user_data(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    curr_user = session.get('user')
    if curr_user.get('role') == 'student':
        return jsonify({'error': 'Sinh viên không có quyền nhập file điểm mới.'}), 403
        
    if 'file' not in request.files:
        return jsonify({'error': 'Không tìm thấy tệp tin'}), 400
        
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'Không có tệp tin được chọn'}), 400
        
    try:
        imported_data = json.load(file)
        if not isinstance(imported_data, list):
            return jsonify({'error': 'Định dạng dữ liệu không hợp lệ. Phải là danh sách các môn học.'}), 400
            
        conn = get_db_connection()
        cursor = conn.cursor()
        
        user = cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
        if not user:
            conn.close()
            return jsonify({'error': 'Không tìm thấy hồ sơ học viên'}), 404
            
        # Xóa các môn cũ và nạp dữ liệu mới
        cursor.execute('DELETE FROM user_courses WHERE user_id = ?', (user_id,))
        
        for c in imported_data:
            cursor.execute('''
                INSERT INTO user_courses 
                (user_id, course_code, course_name, credits, hours, department, semester, status, 
                 midterm_grade, exam_grade, final_grade, grade_four, grade_letter, is_custom)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                user_id,
                c.get('course_code'),
                c.get('course_name'),
                int(c.get('credits', 0)),
                int(c.get('hours', 0)),
                c.get('department', 'Tự chọn'),
                c.get('semester'),
                c.get('status', 'Chưa học'),
                c.get('midterm_grade'),
                c.get('exam_grade'),
                c.get('final_grade'),
                c.get('grade_four'),
                c.get('grade_letter'),
                c.get('is_custom', 0)
            ))
            
        conn.commit()
        conn.close()
        
        # Ghi log hoạt động
        curr_user = session.get('user')
        action_text = f"Nhập file điểm (Import) cho học viên {user['name']} ({user['student_id']})"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Nhập dữ liệu học tập thành công.'})
        
    except Exception as e:
        return jsonify({'error': f'Lỗi khi xử lý file: {str(e)}'}), 500

@courses_bp.route('/api/users/<int:user_id>/export_excel', methods=['GET'])
@login_required()
def export_user_excel(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền truy cập thông tin của học viên này.'}), 403
        
    semester_filter = request.args.get('semester', 'ALL')
    
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hồ sơ học viên'}), 404

    query = 'SELECT * FROM user_courses WHERE user_id = ?'
    params = [user_id]
    
    if semester_filter != 'ALL':
        query += ' AND semester = ?'
        params.append(semester_filter)
        
    query += ''' ORDER BY 
            CASE semester
                WHEN 'I' THEN 1
                WHEN 'II' THEN 2
                WHEN 'III' THEN 3
                WHEN 'IV' THEN 4
                WHEN 'Tốt nghiệp' THEN 5
                ELSE 6
            END,
            is_custom ASC,
            course_code ASC
    '''
    
    courses = conn.execute(query, params).fetchall()
    conn.close()
    
    # Prepare data for Excel
    data = []
    for idx, c in enumerate(courses, 1):
        data.append({
            'STT': idx,
            'Mã HP': c['course_code'],
            'Tên học phần': c['course_name'],
            'Số TC': c['credits'],
            'Số tiết': c['hours'],
            'Học kỳ': c['semester'],
            'Trạng thái': c['status'],
            'Điểm CC': c['midterm_grade'] if c['midterm_grade'] is not None else '',
            'Điểm Thi': c['exam_grade'] if c['exam_grade'] is not None else '',
            'Điểm HP': c['final_grade'] if c['final_grade'] is not None else '',
            'Điểm Chữ': c['grade_letter'] if c['grade_letter'] else ''
        })
        
    df = pd.DataFrame(data)
    
    # Create an in-memory buffer
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        sheet_name = 'Bang_Diem'
        if semester_filter != 'ALL':
            sheet_name += f'_HK_{semester_filter}'
        df.to_excel(writer, sheet_name=sheet_name, index=False)
    
    output.seek(0)
    
    file_name = f"Bang_Diem_{user['student_id']}"
    if semester_filter != 'ALL':
        file_name += f"_HK_{semester_filter}"
    file_name += ".xlsx"
    
    # Log the action
    curr_user = session.get('user')
    action_text = f"Xuất bảng điểm Excel cho học viên {user['name']} ({user['student_id']}) - Học kỳ: {semester_filter}"
    log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
    
    return send_file(
        output,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        as_attachment=True,
        download_name=file_name
    )
