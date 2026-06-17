import sqlite3
import os
import io
import random
import string
import json
import openpyxl
from flask import Blueprint, jsonify, request, session, current_app, send_file
from core.database import get_db_connection
from routes.auth import login_required, log_access
from core.curriculum import load_courses_from_curriculum, parse_excel_curriculum

admin_bp = Blueprint('admin', __name__)

# load_courses_from_curriculum đã được chuyển sang core/curriculum.py
# và được import ở đầu file.

@admin_bp.route('/api/admin/logs', methods=['GET'])
@login_required(roles=['admin'])
def get_logs():
    query = request.args.get('query', '').strip()
    role_filter = request.args.get('role', '').strip()
    
    conn = get_db_connection()
    sql = "SELECT * FROM access_logs"
    params = []
    conditions = []
    
    if query:
        conditions.append("(username LIKE ? OR action LIKE ?)")
        params.append(f"%{query}%")
        params.append(f"%{query}%")
        
    if role_filter and role_filter != 'ALL':
        conditions.append("role = ?")
        params.append(role_filter)
        
    if conditions:
        sql += " WHERE " + " AND ".join(conditions)
        
    sql += " ORDER BY timestamp DESC LIMIT 500"
    
    logs = conn.execute(sql, params).fetchall()
    conn.close()
    
    return jsonify([dict(log) for log in logs])

@admin_bp.route('/api/admin/accounts', methods=['GET'])
@login_required(roles=['admin'])
def get_accounts():
    conn = get_db_connection()
    users = conn.execute('SELECT id, name, student_id, class_name, role, password, rank, position, email, phone, is_active, created_at, department FROM users ORDER BY role ASC, student_id ASC').fetchall()
    conn.close()
    
    result = []
    for user in users:
        user_dict = dict(user)
        if user_dict['role'] == 'lecturer':
            if user_dict['class_name']:
                classes = [c.strip() for c in user_dict['class_name'].split(',') if c.strip()]
                user_dict['classes_managed_count'] = len(classes)
            else:
                user_dict['classes_managed_count'] = 0
        result.append(user_dict)
        
    return jsonify(result)

@admin_bp.route('/api/admin/accounts', methods=['POST'])
@login_required(roles=['admin'])
def create_account():
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    student_id = data.get('student_id', '').strip()  # Username / MSSV
    role = data.get('role', 'student').strip()
    class_name = data.get('class_name', '').strip()
    password = data.get('password', '').strip()
    rank = data.get('rank', '').strip()
    position = data.get('position', '').strip()
    email = data.get('email', '').strip()
    phone = data.get('phone', '').strip()
    department = data.get('department', '').strip()
    
    if not name or not student_id or not password:
        return jsonify({'error': 'Vui lòng điền đầy đủ thông tin: Họ tên, Tên đăng nhập/MSSV và Mật khẩu.'}), 400
        
    if role not in ['student', 'lecturer', 'admin']:
        return jsonify({'error': 'Vai trò không hợp lệ.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        is_active = int(data.get('is_active', 1))
        # Thêm tài khoản mới
        cursor.execute('''
            INSERT INTO users (name, student_id, class_name, role, password, rank, position, email, phone, is_active, department)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (name, student_id, class_name, role, password, rank, position, email, phone, is_active, department))
        user_id = cursor.lastrowid
        
        # Nếu tài khoản là học viên, nạp danh sách môn học
        if role == 'student':
            # Tìm class trong DB xem có curriculum_file không
            cls = cursor.execute('SELECT curriculum_file FROM classes WHERE class_name = ?', (class_name,)).fetchone()
            curriculum_file = cls['curriculum_file'] if cls else None
            
            debug_prefix = f"DEBUG: Created student {user_id}. Class: {class_name}. "
            # Force Excel only if curriculum file is specified, to prevent mixing JSON data
            force_excel = bool(curriculum_file)
            success, debug_msg, course_count = load_courses_from_curriculum(
                curriculum_file, user_id, cursor, debug_prefix, force_excel_only=force_excel
            )
            
            with open("debug_log.txt", "a") as dbg:
                dbg.write(debug_msg + "\n")
            print(debug_msg)
                
        conn.commit()
        
        # Ghi log hoạt động
        ip_addr = request.remote_addr
        admin_user = session.get('user')
        log_access(admin_user['student_id'], 'admin', f'Tạo tài khoản mới: {student_id} (Họ tên: {name}, vai trò: {role}, lớp: {class_name})', ip_addr)
        
        new_user = cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
        return jsonify(dict(new_user)), 201
        
    except sqlite3.IntegrityError:
        return jsonify({'error': f'Tên đăng nhập / MSSV "{student_id}" đã tồn tại trên hệ thống.'}), 400
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@admin_bp.route('/api/admin/accounts/<int:user_id>', methods=['PUT'])
@login_required(roles=['admin'])
def update_account(user_id):
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    student_id = data.get('student_id', '').strip()
    role = data.get('role', '').strip()
    class_name = data.get('class_name', '').strip()
    password = data.get('password', '').strip()
    rank = data.get('rank', '').strip()
    position = data.get('position', '').strip()
    email = data.get('email', '').strip()
    phone = data.get('phone', '').strip()
    department = data.get('department', '').strip()
    is_active = int(data.get('is_active', 1))
    
    if not name or not student_id or not password or not role:
        return jsonify({'error': 'Vui lòng điền đầy đủ thông tin bắt buộc.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Kiểm tra xem tài khoản có tồn tại không
    user = cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy tài khoản.'}), 404
        
    # Không cho phép tự xóa/sửa vai trò admin của chính mình nếu không hợp lệ
    admin_user = session.get('user')
    if user['student_id'] == admin_user['student_id'] and role != 'admin':
        conn.close()
        return jsonify({'error': 'Không thể tự hạ cấp vai trò Admin của chính mình.'}), 400
        
    # Không cho phép tự vô hiệu hóa tài khoản của chính mình
    if user['student_id'] == admin_user['student_id'] and is_active == 0:
        conn.close()
        return jsonify({'error': 'Không thể tự vô hiệu hóa tài khoản Admin đang đăng nhập.'}), 400
        
    try:
        cursor.execute('''
            UPDATE users 
            SET name = ?, student_id = ?, class_name = ?, role = ?, password = ?, rank = ?, position = ?, email = ?, phone = ?, is_active = ?, department = ?
            WHERE id = ?
        ''', (name, student_id, class_name, role, password, rank, position, email, phone, is_active, department, user_id))
        conn.commit()
        
        # Ghi log hoạt động
        ip_addr = request.remote_addr
        status_text = "Kích hoạt" if is_active == 1 else "Ngừng kích hoạt"
        log_access(admin_user['student_id'], 'admin', f'Cập nhật tài khoản: {student_id} (Họ tên: {name}, vai trò: {role}, lớp: {class_name}, trạng thái: {status_text})', ip_addr)
        
        updated_user = cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
        
        # Cập nhật session nếu chính admin đang sửa đổi thông tin của mình
        if user['student_id'] == admin_user['student_id']:
            session['user'] = {
                'id': updated_user['id'],
                'name': updated_user['name'],
                'student_id': updated_user['student_id'],
                'role': updated_user['role'],
                'class_name': updated_user['class_name'],
                'department': dict(updated_user).get('department') or '',
                'position': dict(updated_user).get('position') or ''
            }
            
        return jsonify(dict(updated_user))
        
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({'error': f'Tên đăng nhập / MSSV "{student_id}" đã tồn tại trên hệ thống.'}), 400
    except Exception as e:
        conn.rollback()
        conn.close()
        return jsonify({'error': str(e)}), 500

@admin_bp.route('/api/admin/accounts/<int:user_id>', methods=['DELETE'])
@login_required(roles=['admin'])
def delete_account(user_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    user = cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy tài khoản.'}), 404
        
    # Không cho phép tự xóa tài khoản của chính mình
    admin_user = session.get('user')
    if user['student_id'] == admin_user['student_id']:
        conn.close()
        return jsonify({'error': 'Không thể tự xóa tài khoản Admin đang đăng nhập.'}), 400
        
    try:
        cursor.execute('DELETE FROM users WHERE id = ?', (user_id,))
        conn.commit()
        
        # Ghi log hoạt động
        ip_addr = request.remote_addr
        log_access(admin_user['student_id'], 'admin', f'Xóa tài khoản: {user["student_id"]} (Họ tên: {user["name"]}, vai trò: {user["role"]})', ip_addr)
        
        return jsonify({'message': 'Xóa tài khoản thành công.'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@admin_bp.route('/api/admin/classes', methods=['GET'])
@login_required(roles=['admin'])
def get_classes():
    conn = get_db_connection()
    classes = conn.execute('SELECT * FROM classes ORDER BY class_name ASC').fetchall()
    users = conn.execute('SELECT id, name, class_name, role FROM users WHERE role IN ("student", "lecturer")').fetchall()
    conn.close()
    
    class_list = [dict(c) for c in classes]
    
    class_students = {}
    class_lecturers = {}
    
    for u in users:
        if u['role'] == 'student' and u['class_name']:
            c_name = u['class_name'].strip()
            class_students[c_name] = class_students.get(c_name, 0) + 1
        elif u['role'] == 'lecturer' and u['class_name']:
            lec_classes = [c.strip() for c in u['class_name'].split(',') if c.strip()]
            for c_name in lec_classes:
                if c_name not in class_lecturers:
                    class_lecturers[c_name] = []
                class_lecturers[c_name].append(u['name'])
                
    for c in class_list:
        name = c['class_name']
        c['student_count'] = class_students.get(name, 0)
        c['lecturer_name'] = ', '.join(class_lecturers.get(name, [])) or 'Chưa phân công'
        
    return jsonify(class_list)

@admin_bp.route('/api/admin/classes', methods=['POST'])
@login_required(roles=['admin'])
def create_class():
    data = request.get_json() or {}
    class_name = data.get('class_name', '').strip()
    curriculum_file = data.get('curriculum_file', None)
    if curriculum_file: curriculum_file = curriculum_file.strip()
    
    if not class_name:
        return jsonify({'error': 'Tên lớp học không được để trống.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute('INSERT INTO classes (class_name, curriculum_file) VALUES (?, ?)', (class_name, curriculum_file))
        conn.commit()
        
        # Ghi log hoạt động
        admin_user = session.get('user')
        log_access(admin_user['student_id'], 'admin', f'Tạo lớp học mới: {class_name}', request.remote_addr)
        
        new_class = cursor.execute('SELECT * FROM classes WHERE class_name = ?', (class_name,)).fetchone()
        return jsonify(dict(new_class)), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': f'Lớp học "{class_name}" đã tồn tại trên hệ thống.'}), 400
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@admin_bp.route('/api/admin/classes/<int:class_id>', methods=['PUT'])
@login_required(roles=['admin'])
def update_class(class_id):
    """Update class details including name, curriculum, and assigned lecturers"""
    data = request.get_json() or {}
    new_class_name = data.get('class_name', '').strip()
    curriculum_file = data.get('curriculum_file', None)
    if curriculum_file:
        curriculum_file = curriculum_file.strip()
    lecturer_ids = data.get('lecturer_ids', [])
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        c = cursor.execute('SELECT * FROM classes WHERE id = ?', (class_id,)).fetchone()
        if not c:
            conn.close()
            return jsonify({'error': 'Không tìm thấy lớp học.'}), 404
        
        old_class_name = c['class_name']
        old_curriculum_file = c['curriculum_file']
        
        # 1. Update Class Name and Cascade to Users
        if new_class_name and new_class_name != old_class_name:
            existing = cursor.execute('SELECT id FROM classes WHERE class_name = ?', (new_class_name,)).fetchone()
            if existing:
                return jsonify({'error': f'Tên lớp "{new_class_name}" đã tồn tại.'}), 400
                
            cursor.execute('UPDATE classes SET class_name = ? WHERE id = ?', (new_class_name, class_id))
            cursor.execute('UPDATE users SET class_name = ? WHERE class_name = ? AND role = "student"', (new_class_name, old_class_name))
            
            all_lecturers = cursor.execute('SELECT id, class_name FROM users WHERE role = "lecturer"').fetchall()
            for lec in all_lecturers:
                if lec['class_name']:
                    classes_list = [cl.strip() for cl in lec['class_name'].split(',') if cl.strip()]
                    if old_class_name in classes_list:
                        classes_list = [new_class_name if cl == old_class_name else cl for cl in classes_list]
                        new_classes_str = ','.join(classes_list)
                        cursor.execute('UPDATE users SET class_name = ? WHERE id = ?', (new_classes_str, lec['id']))
                        
        actual_class_name = new_class_name if new_class_name else old_class_name
        
        # 2. Update Curriculum File
        if curriculum_file != old_curriculum_file:
            cursor.execute('UPDATE classes SET curriculum_file = ? WHERE id = ?', (curriculum_file, class_id))
            students = cursor.execute('SELECT id FROM users WHERE class_name = ? AND role = "student"', (actual_class_name,)).fetchall()
            for student in students:
                cursor.execute('DELETE FROM user_courses WHERE user_id = ?', (student['id'],))
                load_courses_from_curriculum(curriculum_file, student['id'], cursor, force_excel_only=True)
                
        # 3. Assign Lecturers
        if 'lecturer_ids' in data:
            all_lecturers = cursor.execute('SELECT id, class_name FROM users WHERE role = "lecturer"').fetchall()
            for lec in all_lecturers:
                if lec['class_name']:
                    classes_list = [cl.strip() for cl in lec['class_name'].split(',') if cl.strip()]
                    if actual_class_name in classes_list and lec['id'] not in lecturer_ids:
                        classes_list.remove(actual_class_name)
                        new_classes_str = ','.join(classes_list) if classes_list else None
                        cursor.execute('UPDATE users SET class_name = ? WHERE id = ?', (new_classes_str, lec['id']))
            
            for lec_id in lecturer_ids:
                lec = cursor.execute('SELECT id, class_name FROM users WHERE id = ? AND role = "lecturer"', (lec_id,)).fetchone()
                if lec:
                    classes_list = [cl.strip() for cl in lec['class_name'].split(',') if cl.strip()] if lec['class_name'] else []
                    if actual_class_name not in classes_list:
                        classes_list.append(actual_class_name)
                        new_classes_str = ','.join(classes_list)
                        cursor.execute('UPDATE users SET class_name = ? WHERE id = ?', (new_classes_str, lec['id']))
                        
        conn.commit()
        
        admin_user = session.get('user')
        log_access(admin_user['student_id'], 'admin', f'Cập nhật thông tin lớp: {actual_class_name}', request.remote_addr)
        
        updated_class = cursor.execute('SELECT * FROM classes WHERE id = ?', (class_id,)).fetchone()
        return jsonify(dict(updated_class))
        
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@admin_bp.route('/api/admin/classes/<int:class_id>', methods=['DELETE'])
@login_required(roles=['admin'])
def delete_class(class_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    c = cursor.execute('SELECT * FROM classes WHERE id = ?', (class_id,)).fetchone()
    if not c:
        conn.close()
        return jsonify({'error': 'Không tìm thấy lớp học.'}), 404
        
    class_name = c['class_name']
    try:
        cursor.execute('DELETE FROM classes WHERE id = ?', (class_id,))
        
        # Cập nhật các học viên thuộc lớp này thành class_name = NULL
        cursor.execute('UPDATE users SET class_name = NULL WHERE class_name = ? AND role = "student"', (class_name,))
        
        # Cập nhật giảng viên: loại bỏ lớp này khỏi class_name
        lecturers = cursor.execute('SELECT id, class_name FROM users WHERE role = "lecturer"').fetchall()
        for lec in lecturers:
            if lec['class_name']:
                lec_classes = [cl.strip() for cl in lec['class_name'].split(',') if cl.strip()]
                if class_name in lec_classes:
                    lec_classes.remove(class_name)
                    new_classes_str = ','.join(lec_classes) if lec_classes else None
                    cursor.execute('UPDATE users SET class_name = ? WHERE id = ?', (new_classes_str, lec['id']))
                    
        conn.commit()
        
        # Ghi log hoạt động
        admin_user = session.get('user')
        log_access(admin_user['student_id'], 'admin', f'Xóa lớp học: {class_name}', request.remote_addr)
        
        return jsonify({'message': f'Xóa lớp học "{class_name}" thành công.'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()


@admin_bp.route('/api/admin/dashboard', methods=['GET'])
@login_required(roles=['admin'])
def get_dashboard_stats():
    conn = get_db_connection()
    # Thống kê tổng số tài khoản
    total_users = conn.execute("SELECT count(*) as c FROM users WHERE role = 'student'").fetchone()['c']
    
    # Phân bố điểm (A, B, C, D, F) từ user_courses
    grades = conn.execute("SELECT grade_letter, count(*) as count FROM user_courses WHERE status = 'Đã học' AND grade_letter IS NOT NULL GROUP BY grade_letter").fetchall()
    grade_distribution = {row['grade_letter']: row['count'] for row in grades}
    
    # Top sinh viên (giả lập bằng cách tính trung bình grade_four)
    top_students = conn.execute('''
        SELECT u.id, u.name, u.student_id, u.class_name, AVG(uc.grade_four) as cgpa
        FROM users u
        JOIN user_courses uc ON u.id = uc.user_id
        WHERE u.role = 'student' AND uc.status = 'Đã học' AND uc.grade_four IS NOT NULL
        GROUP BY u.id
        ORDER BY cgpa DESC
        LIMIT 5
    ''').fetchall()
    
    conn.close()
    
    return jsonify({
        'total_students': total_users,
        'grade_distribution': grade_distribution,
        'top_students': [dict(ts) for ts in top_students]
    })

@admin_bp.route('/api/admin/warnings', methods=['GET'])
@login_required(roles=['admin'])
def get_warnings():
    conn = get_db_connection()
    # Tìm sinh viên có CGPA < 2.0 (tính trung bình grade_four của các môn đã học)
    warnings = conn.execute('''
        SELECT u.id, u.name, u.student_id, u.class_name, AVG(uc.grade_four) as cgpa, COUNT(uc.id) as courses_completed
        FROM users u
        JOIN user_courses uc ON u.id = uc.user_id
        WHERE u.role = 'student' AND uc.status = 'Đã học' AND uc.grade_four IS NOT NULL
        GROUP BY u.id
        HAVING AVG(uc.grade_four) < 2.0
        ORDER BY cgpa ASC
    ''').fetchall()
    conn.close()
    return jsonify([dict(w) for w in warnings])

@admin_bp.route('/api/admin/curriculum', methods=['GET'])
@login_required(roles=['admin'])
def get_curriculum():
    file_name = request.args.get('file', 'khht_dths.xlsx')
    file_path = os.path.join(current_app.root_path, 'data', file_name)
    
    if file_name.endswith('.xlsx'):
        json_file_name = file_name.replace('.xlsx', '.json')
        json_file_path = os.path.join(current_app.root_path, 'data', json_file_name)
        
        if os.path.exists(json_file_path):
            with open(json_file_path, 'r', encoding='utf-8') as f:
                return jsonify(json.load(f))
                
        courses_to_return = []
        if os.path.exists(file_path):
            try:
                courses_to_return = parse_excel_curriculum(file_path)
            except Exception as e:
                return jsonify({'error': str(e)}), 500
        return jsonify(courses_to_return)
    else:
        return jsonify([])

@admin_bp.route('/api/admin/curriculum', methods=['POST'])
@login_required(roles=['admin'])
def save_curriculum():
    excel_file_name = request.args.get('file', 'khht_dths.xlsx')
    json_file_name = excel_file_name
    if json_file_name.endswith('.xlsx'):
        json_file_name = json_file_name.replace('.xlsx', '.json')
        
    file_path = os.path.join(current_app.root_path, 'data', json_file_name)
    courses = request.get_json() or []
    with open(file_path, 'w', encoding='utf-8') as f:
        json.dump(courses, f, ensure_ascii=False, indent=4)
        
    # Đồng bộ các thay đổi vào DB cho học viên của các lớp đang gán chương trình đào tạo này
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Tìm các lớp học gán file curriculum này
        classes = cursor.execute('SELECT class_name FROM classes WHERE curriculum_file = ?', (excel_file_name,)).fetchall()
        class_names = [cls['class_name'] for cls in classes]
        
        if class_names:
            placeholders = ','.join('?' for _ in class_names)
            # Lấy danh sách ID học viên thuộc các lớp đó
            students = cursor.execute(
                f"SELECT id FROM users WHERE class_name IN ({placeholders}) AND role = 'student'",
                class_names
            ).fetchall()
            student_ids = [student['id'] for student in students]
            
            if student_ids:
                new_codes = set()
                for c in courses:
                    code = str(c.get('code', '')).strip()
                    if code:
                        new_codes.add(code)
                        
                for student_id in student_ids:
                    # Lấy các môn học hiện tại của học viên
                    existing_courses = cursor.execute(
                        "SELECT course_code, is_custom FROM user_courses WHERE user_id = ?",
                        (student_id,)
                    ).fetchall()
                    existing_map = {row['course_code']: row for row in existing_courses}
                    
                    for course in courses:
                        code = str(course.get('code', '')).strip()
                        if not code:
                            continue
                        name = str(course.get('name', '')).strip()
                        credits = int(course.get('credits') or 0)
                        hours = int(course.get('hours') or 0)
                        department = str(course.get('department', '')).strip()
                        semester = str(course.get('semester', '')).strip()
                        
                        if code in existing_map:
                            # Cập nhật thông tin chi tiết môn học, giữ nguyên điểm số và trạng thái học tập
                            cursor.execute(
                                '''
                                UPDATE user_courses 
                                SET course_name = ?, credits = ?, hours = ?, department = ?, semester = ?
                                WHERE user_id = ? AND course_code = ?
                                ''',
                                (name, credits, hours, department, semester, student_id, code)
                            )
                        else:
                            # Thêm môn học chuẩn mới
                            cursor.execute(
                                '''
                                INSERT INTO user_courses 
                                (user_id, course_code, course_name, credits, hours, department, semester, status, is_custom)
                                VALUES (?, ?, ?, ?, ?, ?, ?, 'Chưa học', 0)
                                ''',
                                (student_id, code, name, credits, hours, department, semester)
                            )
                            
                    # Xóa các môn học chuẩn cũ không còn trong chương trình đào tạo chuẩn
                    for row in existing_courses:
                        if row['is_custom'] == 0 and row['course_code'] not in new_codes:
                            cursor.execute(
                                "DELETE FROM user_courses WHERE user_id = ? AND course_code = ?",
                                (student_id, row['course_code'])
                            )
        conn.commit()
    except Exception as db_err:
        conn.rollback()
        # Ghi log lỗi để debug
        print(f"Error propagating curriculum updates to students: {db_err}")
    finally:
        conn.close()
    
    admin_user = session.get('user')
    log_access(admin_user['student_id'], 'admin', f'Cập nhật chương trình đào tạo {excel_file_name}', request.remote_addr)
    return jsonify({'message': f'Lưu chương trình đào tạo {excel_file_name} thành công.'})

@admin_bp.route('/api/admin/announcements', methods=['GET'])
@login_required(roles=['admin'])
def admin_get_announcements():
    conn = get_db_connection()
    announcements = conn.execute('SELECT * FROM announcements ORDER BY created_at DESC').fetchall()
    conn.close()
    return jsonify([dict(a) for a in announcements])

@admin_bp.route('/api/admin/announcements', methods=['POST'])
@login_required(roles=['admin'])
def create_announcement():
    data = request.get_json() or {}
    title = data.get('title', '').strip()
    content = data.get('content', '').strip()
    target_role = data.get('target_role', 'ALL')
    target_class = data.get('target_class', 'ALL')
    
    if not title or not content:
        return jsonify({'error': 'Tiêu đề và nội dung không được để trống.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO announcements (title, content, target_role, target_class)
        VALUES (?, ?, ?, ?)
    ''', (title, content, target_role, target_class))
    conn.commit()
    ann_id = cursor.lastrowid
    new_ann = cursor.execute('SELECT * FROM announcements WHERE id = ?', (ann_id,)).fetchone()
    conn.close()
    
    admin_user = session.get('user')
    log_access(admin_user['student_id'], 'admin', f'Tạo thông báo mới: {title}', request.remote_addr)
    return jsonify(dict(new_ann)), 201

@admin_bp.route('/api/admin/announcements/<int:ann_id>', methods=['DELETE'])
@login_required(roles=['admin'])
def delete_announcement(ann_id):
    conn = get_db_connection()
    conn.execute('DELETE FROM announcements WHERE id = ?', (ann_id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Xóa thông báo thành công.'})

@admin_bp.route("/api/admin/available_curriculums", methods=["GET"])
@login_required(roles=["admin"])
def get_available_curriculums():
    data_dir = os.path.join(current_app.root_path, "data")
    if not os.path.exists(data_dir):
        return jsonify([])
    files = [f for f in os.listdir(data_dir) if f.endswith(".xlsx") and f.startswith("khht_")]
    return jsonify(files)

@admin_bp.route("/api/admin/debug_excel", methods=["GET"])
def debug_excel():
    class_name = request.args.get('c', 'D5S-VB2A-QLHC')
    conn = get_db_connection()
    cls = conn.execute('SELECT curriculum_file FROM classes WHERE class_name = ?', (class_name,)).fetchone()
    conn.close()
    if not cls: return jsonify({'error': 'Class not found'})
    
    curriculum_file = cls['curriculum_file']
    file_path = os.path.join(current_app.root_path, 'data', curriculum_file)
    
    courses_to_insert = []
    if os.path.exists(file_path):
        import openpyxl
        wb = openpyxl.load_workbook(file_path, data_only=True)
        ws = wb.active
        for row in ws.iter_rows(values_only=True):
            if not row[3] or row[3] == 'Tên học phần': continue
            code = row[4]
            if not code: continue
            courses_to_insert.append(str(code).strip())
            
    return jsonify({
        'curriculum_file': curriculum_file,
        'file_path': file_path,
        'exists': os.path.exists(file_path),
        'parsed_count': len(courses_to_insert)
    })

@admin_bp.route('/api/admin/classes/<int:class_id>/resync_curriculum', methods=['POST'])
@login_required(roles=['admin'])
def resync_curriculum(class_id):
    """Re-sync curriculum for all students in a class from the assigned Excel file."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cls = cursor.execute('SELECT class_name, curriculum_file FROM classes WHERE id = ?', (class_id,)).fetchone()
        if not cls:
            return jsonify({'error': 'Không tìm thấy lớp học.'}), 404
        
        class_name = cls['class_name']
        curriculum_file = cls['curriculum_file']
        
        if not curriculum_file:
            return jsonify({'error': f'Lớp "{class_name}" chưa được gán file Kế hoạch học tập.'}), 400
        
        # Get all students in this class
        students = cursor.execute(
            "SELECT id FROM users WHERE class_name = ? AND role = 'student'", (class_name,)
        ).fetchall()
        
        if not students:
            return jsonify({'error': f'Không có học viên nào trong lớp "{class_name}".'}), 400
        
        resync_results = []
        for student in students:
            user_id = student['id']
            # Delete existing courses for this student
            cursor.execute('DELETE FROM user_courses WHERE user_id = ?', (user_id,))
            # Re-insert from Excel
            success, msg, count = load_courses_from_curriculum(curriculum_file, user_id, cursor, force_excel_only=True)
            resync_results.append({'user_id': user_id, 'courses': count, 'success': success})
        
        conn.commit()
        
        admin_user = session.get('user')
        log_access(admin_user['student_id'], 'admin', 
                   f'Re-sync curriculum cho lớp {class_name} từ {curriculum_file}', 
                   request.remote_addr)
        
        return jsonify({
            'message': f'Đã cập nhật lại Kế hoạch học tập cho {len(students)} học viên trong lớp "{class_name}" từ file "{curriculum_file}".',
            'details': resync_results
        })
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

def generate_random_string(length=6):
    return ''.join(random.choices(string.ascii_letters + string.digits, k=length))

@admin_bp.route('/api/admin/classes/<int:class_id>/import_students', methods=['POST'])
@login_required(roles=['admin'])
def import_students(class_id):
    if 'file' not in request.files:
        return jsonify({'error': 'Không tìm thấy file.'}), 400
    file = request.files['file']
    if not file.filename.endswith('.xlsx'):
        return jsonify({'error': 'Vui lòng tải lên file Excel (.xlsx).'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cls = cursor.execute('SELECT * FROM classes WHERE id = ?', (class_id,)).fetchone()
        if not cls:
            return jsonify({'error': 'Lớp học không tồn tại.'}), 404
        class_name = cls['class_name']
        curriculum_file = cls['curriculum_file']
        
        import openpyxl
        wb = openpyxl.load_workbook(file, data_only=True)
        ws = wb.active
        
        headers = [str(cell).strip().lower() if cell else "" for cell in next(ws.iter_rows(values_only=True))]
        
        try:
            name_idx = headers.index('họ và tên')
        except ValueError:
            try:
                name_idx = headers.index('họ tên')
            except ValueError:
                return jsonify({'error': 'File Excel phải có cột "Họ và Tên".'}), 400
                
        mssv_idx = headers.index('mssv') if 'mssv' in headers else -1
        pass_idx = headers.index('mật khẩu') if 'mật khẩu' in headers else -1
        status_idx = headers.index('trạng thái') if 'trạng thái' in headers else -1
        
        inserted_count = 0
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[name_idx]:
                continue
            name = str(row[name_idx]).strip()
            
            mssv = str(row[mssv_idx]).strip() if mssv_idx >= 0 and row[mssv_idx] else f"{class_name.split('-')[0]}_{generate_random_string(4).upper()}"
            password = str(row[pass_idx]).strip() if pass_idx >= 0 and row[pass_idx] else generate_random_string(8)
            status_str = str(row[status_idx]).strip().lower() if status_idx >= 0 and row[status_idx] else 'kích hoạt'
            is_active = 1 if status_str in ['kích hoạt', '1', 'true', 'hoạt động'] else 0
            
            try:
                cursor.execute('''
                    INSERT INTO users (name, student_id, class_name, role, password, is_active)
                    VALUES (?, ?, ?, 'student', ?, ?)
                ''', (name, mssv, class_name, password, is_active))
                user_id = cursor.lastrowid
                
                force_excel = bool(curriculum_file)
                load_courses_from_curriculum(curriculum_file, user_id, cursor, force_excel_only=force_excel)
                
                inserted_count += 1
            except sqlite3.IntegrityError:
                cursor.execute('''
                    UPDATE users SET name = ?, class_name = ?, password = ?, is_active = ?
                    WHERE student_id = ?
                ''', (name, class_name, password, is_active, mssv))
                
                user = cursor.execute('SELECT id FROM users WHERE student_id = ?', (mssv,)).fetchone()
                if user:
                    cursor.execute('DELETE FROM user_courses WHERE user_id = ?', (user['id'],))
                    force_excel = bool(curriculum_file)
                    load_courses_from_curriculum(curriculum_file, user['id'], cursor, force_excel_only=force_excel)
                inserted_count += 1
                
        conn.commit()
        admin_user = session.get('user')
        log_access(admin_user['student_id'], 'admin', f'Nhập {inserted_count} học viên từ Excel vào lớp {class_name}', request.remote_addr)
        
        return jsonify({'message': f'Đã nhập thành công {inserted_count} học viên.'})
        
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@admin_bp.route('/api/admin/classes/<int:class_id>/export_students', methods=['GET'])
@login_required(roles=['admin'])
def export_students(class_id):
    conn = get_db_connection()
    try:
        cls = conn.execute('SELECT * FROM classes WHERE id = ?', (class_id,)).fetchone()
        if not cls:
            return jsonify({'error': 'Lớp học không tồn tại.'}), 404
            
        class_name = cls['class_name']
        students = conn.execute('SELECT name, student_id, password, is_active FROM users WHERE class_name = ? AND role = "student"', (class_name,)).fetchall()
        
        import openpyxl
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Danh sách học viên"
        ws.append(["Họ và Tên", "MSSV", "Mật khẩu", "Trạng thái"])
        
        for s in students:
            status = "Kích hoạt" if s['is_active'] else "Ngừng kích hoạt"
            ws.append([s['name'], s['student_id'], s['password'], status])
            
        out = io.BytesIO()
        wb.save(out)
        out.seek(0)
        
        return send_file(out, download_name=f"Danh_sach_SV_{class_name}.xlsx", as_attachment=True, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    finally:
        conn.close()

@admin_bp.route('/api/admin/classes/<int:class_id>/sample_excel', methods=['GET'])
@login_required(roles=['admin'])
def sample_excel(class_id):
    conn = get_db_connection()
    try:
        cls = conn.execute('SELECT * FROM classes WHERE id = ?', (class_id,)).fetchone()
        if not cls:
            return jsonify({'error': 'Lớp học không tồn tại.'}), 404
            
        class_name = cls['class_name']
        import openpyxl
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Mau Nhap Lieu"
        ws.append(["Họ và Tên", "MSSV", "Mật khẩu", "Trạng thái"])
        ws.append(["Nguyễn Văn A", "MSSV_123", "matkhau1", "Kích hoạt"])
        ws.append(["Trần Thị B", "", "", ""])
        
        out = io.BytesIO()
        wb.save(out)
        out.seek(0)
        
        return send_file(out, download_name=f"Mau_Nhap_SV_{class_name}.xlsx", as_attachment=True, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    finally:
        conn.close()

@admin_bp.route('/api/admin/classes/<int:class_id>/bulk_status', methods=['POST'])
@login_required(roles=['admin'])
def bulk_status(class_id):
    data = request.get_json() or {}
    is_active = data.get('is_active', 1)
    
    conn = get_db_connection()
    try:
        cls = conn.execute('SELECT * FROM classes WHERE id = ?', (class_id,)).fetchone()
        if not cls:
            return jsonify({'error': 'Lớp học không tồn tại.'}), 404
            
        class_name = cls['class_name']
        conn.execute('UPDATE users SET is_active = ? WHERE class_name = ? AND role = "student"', (is_active, class_name))
        conn.commit()
        return jsonify({'message': 'Cập nhật trạng thái hàng loạt thành công.'})
    finally:
        conn.close()
