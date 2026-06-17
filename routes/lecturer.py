from flask import Blueprint, jsonify, request, current_app
from routes.auth import login_required
from core.database import get_db_connection
from core.utils import calculate_grades

lecturer_bp = Blueprint('lecturer_bp', __name__)

@lecturer_bp.route('/api/lecturer/classes', methods=['GET'])
@login_required(roles=['lecturer'])
def get_lecturer_classes():
    from flask import session
    curr_user = session.get('user')
    department = curr_user.get('department')
    
    conn = get_db_connection()
    try:
        if department:
            # Giảng viên khoa: có thể xem toàn bộ các lớp
            classes_db = conn.execute('SELECT class_name FROM classes ORDER BY class_name').fetchall()
            return jsonify([row['class_name'] for row in classes_db])
        else:
            # Giảng viên chủ nhiệm: chỉ xem lớp được phân công
            class_names = curr_user.get('class_name', '')
            if not class_names:
                return jsonify([])
            classes = [c.strip() for c in class_names.split(',') if c.strip()]
            return jsonify(classes)
    finally:
        conn.close()

@lecturer_bp.route('/api/lecturer/classes/<class_name>/courses', methods=['GET'])
@login_required(roles=['lecturer'])
def get_class_courses(class_name):
    conn = get_db_connection()
    try:
        courses = conn.execute('''
            SELECT DISTINCT c.course_code, c.course_name 
            FROM user_courses c
            JOIN users u ON c.user_id = u.id
            WHERE u.class_name = ? AND u.role = 'student'
            ORDER BY c.semester, c.course_name
        ''', (class_name,)).fetchall()
        return jsonify([dict(c) for c in courses])
    finally:
        conn.close()

@lecturer_bp.route('/api/lecturer/classes/<class_name>/courses/<course_code>/grades', methods=['GET'])
@login_required(roles=['lecturer'])
def get_course_grades(class_name, course_code):
    conn = get_db_connection()
    try:
        grades = conn.execute('''
            SELECT u.id as user_id, u.student_id, u.name as student_name,
                   c.id as course_id, c.midterm_grade, c.exam_grade, c.final_grade, c.grade_four, c.grade_letter
            FROM users u
            JOIN user_courses c ON u.id = c.user_id
            WHERE u.class_name = ? AND c.course_code = ? AND u.role = 'student'
            ORDER BY u.name
        ''', (class_name, course_code)).fetchall()
        return jsonify([dict(g) for g in grades])
    finally:
        conn.close()

@lecturer_bp.route('/api/lecturer/classes/<class_name>/semesters/<semester>/grades', methods=['GET'])
@login_required(roles=['lecturer'])
def get_semester_grades(class_name, semester):
    from flask import session
    curr_user = session.get('user')
    department = curr_user.get('department')
    
    conn = get_db_connection()
    try:
        # Lấy danh sách các môn học độc bản cho lớp và học kỳ này
        if department:
            depts = [d.strip() for d in department.split(',') if d.strip()]
            placeholders = ','.join(['?'] * len(depts))
            courses_db = conn.execute(f'''
                SELECT DISTINCT c.course_code, c.course_name, c.credits
                FROM user_courses c
                JOIN users u ON c.user_id = u.id
                WHERE u.class_name = ? AND c.semester = ? AND u.role = 'student'
                  AND c.department IN ({placeholders})
                ORDER BY c.course_code
            ''', [class_name, semester] + depts).fetchall()
        else:
            courses_db = conn.execute('''
                SELECT DISTINCT c.course_code, c.course_name, c.credits
                FROM user_courses c
                JOIN users u ON c.user_id = u.id
                WHERE u.class_name = ? AND c.semester = ? AND u.role = 'student'
                ORDER BY c.course_code
            ''', (class_name, semester)).fetchall()
        
        courses = [dict(c) for c in courses_db]
        
        # Lấy toàn bộ điểm của sinh viên cho lớp và học kỳ này
        if department:
            depts = [d.strip() for d in department.split(',') if d.strip()]
            placeholders = ','.join(['?'] * len(depts))
            grades_db = conn.execute(f'''
                SELECT u.id as user_id, u.student_id, u.name as student_name,
                       c.id as user_course_id, c.course_code, c.final_grade, c.grade_letter
                FROM users u
                JOIN user_courses c ON u.id = c.user_id
                WHERE u.class_name = ? AND c.semester = ? AND u.role = 'student'
                  AND c.department IN ({placeholders})
                ORDER BY u.name, c.course_code
            ''', [class_name, semester] + depts).fetchall()
        else:
            grades_db = conn.execute('''
                SELECT u.id as user_id, u.student_id, u.name as student_name,
                       c.id as user_course_id, c.course_code, c.final_grade, c.grade_letter
                FROM users u
                JOIN user_courses c ON u.id = c.user_id
                WHERE u.class_name = ? AND c.semester = ? AND u.role = 'student'
                ORDER BY u.name, c.course_code
            ''', (class_name, semester)).fetchall()
        
        # Format the grades by student
        students_map = {}
        for row in grades_db:
            uid = row['user_id']
            if uid not in students_map:
                students_map[uid] = {
                    'user_id': uid,
                    'student_id': row['student_id'],
                    'student_name': row['student_name'],
                    'grades': {}
                }
            students_map[uid]['grades'][row['course_code']] = {
                'user_course_id': row['user_course_id'],
                'final_grade': row['final_grade'],
                'grade_letter': row['grade_letter']
            }
            
        students = list(students_map.values())
        return jsonify({
            'courses': courses,
            'students': students
        })
    finally:
        conn.close()

@lecturer_bp.route('/api/lecturer/grades', methods=['PUT'])
@login_required(roles=['lecturer'])
def update_grades():
    from flask import session
    curr_user = session.get('user')
    department = curr_user.get('department')
    
    if not department:
        return jsonify({'error': 'Giảng viên chủ nhiệm không có quyền nhập hoặc chỉnh sửa điểm.'}), 403
        
    data = request.get_json()
    updates = data.get('grades', [])
    if not updates:
        return jsonify({'message': 'Không có dữ liệu'})
        
    conn = get_db_connection()
    try:
        # Nếu giảng viên có khoa phụ trách, xác thực quyền sửa điểm đối với từng môn học
        if department:
            depts = [d.strip() for d in department.split(',') if d.strip()]
            user_course_ids = [item.get('user_course_id') for item in updates if item.get('user_course_id')]
            if user_course_ids:
                placeholders = ','.join(['?'] * len(user_course_ids))
                courses_check = conn.execute(f'''
                    SELECT id, department FROM user_courses WHERE id IN ({placeholders})
                ''', user_course_ids).fetchall()
                for row in courses_check:
                    if row['department'] not in depts:
                        return jsonify({'error': f"Bạn không có quyền sửa điểm môn thuộc bộ môn/khoa '{row['department']}'."}), 403

        for item in updates:
            user_course_id = item.get('user_course_id')
            final_grade = item.get('final_grade')
            
            # Allow empty grades
            final_val = float(final_grade) if final_grade not in [None, ''] else None
            
            final, g4, letter = calculate_grades(None, None, final_direct=final_val)
            
            status = 'Đã hoàn thành' if final is not None else 'Chưa học'
            if final is not None and final < 4.0:
                status = 'Học lại'
            
            conn.execute('''
                UPDATE user_courses 
                SET midterm_grade = NULL, exam_grade = NULL, final_grade = ?, 
                    grade_four = ?, grade_letter = ?, status = ?
                WHERE id = ?
            ''', (final, g4, letter, status, user_course_id))
            
        conn.commit()
        return jsonify({'message': 'Cập nhật điểm thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@lecturer_bp.route('/api/lecturer/appoint', methods=['POST'])
@login_required(roles=['lecturer'])
def appoint_student():
    from flask import session
    curr_user = session.get('user')
    
    # Chỉ giảng viên chủ nhiệm mới có quyền bổ nhiệm cán bộ lớp
    # Giảng viên chủ nhiệm là giảng viên không có department (hoặc có class_name và không có department)
    if curr_user.get('department'):
        return jsonify({'error': 'Chỉ Giảng viên chủ nhiệm mới có quyền bổ nhiệm Cán bộ trung đội.'}), 403
        
    data = request.get_json() or {}
    student_id = data.get('student_id')
    position = data.get('position', '').strip() # 'Trung đội trưởng', 'Trung đội phó', 'Học viên'
    
    if not student_id or position not in ['Trung đội trưởng', 'Trung đội phó', 'Học viên']:
        return jsonify({'error': 'Thông tin bổ nhiệm không hợp lệ.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Lấy thông tin học viên để đảm bảo họ thuộc lớp do GVCN quản lý
        student = cursor.execute('SELECT id, name, class_name, role FROM users WHERE student_id = ? AND role = "student"', (student_id,)).fetchone()
        if not student:
            return jsonify({'error': 'Không tìm thấy học viên tương ứng.'}), 404
            
        student_class = student['class_name']
        lecturer_classes = curr_user.get('class_name', '')
        managed_classes = [c.strip() for c in lecturer_classes.split(',') if c.strip()]
        
        if student_class not in managed_classes:
            return jsonify({'error': 'Bạn chỉ có quyền bổ nhiệm học viên thuộc lớp mình chủ nhiệm.'}), 403
            
        pos_val = position if position in ['Trung đội trưởng', 'Trung đội phó'] else 'Học viên'
        cursor.execute('UPDATE users SET position = ? WHERE id = ?', (pos_val, student['id']))
        conn.commit()
        
        # Ghi log
        from routes.auth import log_access
        log_access(curr_user['student_id'], curr_user['role'], f"Bổ nhiệm học viên {student['name']} ({student_id}) chức vụ: {pos_val}", request.remote_addr)
        
        return jsonify({'message': f"Bổ nhiệm thành công học viên {student['name']} làm {pos_val}!"})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

