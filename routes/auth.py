import sqlite3
from functools import wraps
from flask import Blueprint, jsonify, request, session
from core.database import get_db_connection

auth_bp = Blueprint('auth', __name__)

def log_access(username, role, action, ip_address):
    """Ghi log truy cập vào cơ sở dữ liệu"""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute('''
            INSERT INTO access_logs (username, role, action, ip_address)
            VALUES (?, ?, ?, ?)
        ''', (username, role, action, ip_address))
        conn.commit()
    except Exception as e:
        print("Lỗi ghi log truy cập:", e)
    finally:
        conn.close()

def is_admin_or_high_leader(user):
    """Kiểm tra xem người dùng có vai trò admin hoặc chức danh Hiệu trưởng/Phó Hiệu trưởng hay không"""
    if not user:
        return False
    role = user.get('role')
    pos = (user.get('position') or '').strip().lower()
    return role == 'admin' or pos in ['hiệu trưởng', 'phó hiệu trưởng']

def login_required(roles=None):
    """Decorator để bảo mật các API theo vai trò"""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            user = session.get('user')
            if not user:
                return jsonify({'error': 'Vui lòng đăng nhập để thực hiện hành động này.'}), 401
            if roles:
                role = user.get('role')
                if role not in roles and not ('admin' in roles and is_admin_or_high_leader(user)):
                    return jsonify({'error': 'Bạn không có quyền thực hiện hành động này.'}), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def check_student_access(target_user_id):
    """
    Kiểm tra xem người dùng hiện tại có quyền truy cập thông tin của học viên target_user_id hay không.
    - Admin / Hiệu trưởng / Phó Hiệu trưởng: Có toàn quyền.
    - Giảng viên: Có quyền nếu học viên thuộc lớp chủ nhiệm của giảng viên.
    - Sinh viên: Chỉ có quyền truy cập chính mình.
    """
    curr_user = session.get('user')
    if not curr_user:
        return False
    
    if is_admin_or_high_leader(curr_user):
        return True
        
    if curr_user['role'] == 'student':
        return curr_user['id'] == target_user_id
        
    if curr_user['role'] == 'lecturer':
        # Lấy thông tin lớp học của học viên mục tiêu
        conn = get_db_connection()
        student = conn.execute('SELECT class_name FROM users WHERE id = ? AND role = "student"', (target_user_id,)).fetchone()
        conn.close()
        
        if not student:
            return False
            
        student_class = student['class_name']
        lecturer_classes = curr_user.get('class_name', '')
        
        if lecturer_classes and student_class:
            managed_classes = [c.strip() for c in lecturer_classes.split(',')]
            return student_class in managed_classes
            
    return False

@auth_bp.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    
    if not username or not password:
        return jsonify({'error': 'Vui lòng nhập tên tài khoản và mật khẩu.'}), 400
        
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE student_id = ?', (username,)).fetchone()
    conn.close()
    
    ip_addr = request.remote_addr
    
    if not user:
        # Ghi log đăng nhập thất bại do tài khoản không tồn tại
        log_access(username, 'guest', f'Đăng nhập thất bại (Tài khoản không tồn tại: {username})', ip_addr)
        return jsonify({'error': 'Tài khoản không tồn tại trên hệ thống.'}), 404
        
    if user['password'] != password:
        # Ghi log đăng nhập thất bại do sai mật khẩu
        log_access(username, user['role'], 'Đăng nhập thất bại (Mật khẩu không chính xác)', ip_addr)
        return jsonify({'error': 'Mật khẩu không chính xác.'}), 401
        
    # Kiểm tra tài khoản có bị ngừng kích hoạt không
    if user['is_active'] == 0:
        log_access(username, user['role'], 'Đăng nhập thất bại (Tài khoản bị ngừng kích hoạt)', ip_addr)
        return jsonify({'error': 'Tài khoản đã bị ngừng kích hoạt. Vui lòng liên hệ Quản trị viên.'}), 403
        
    user_info = {
        'id': user['id'],
        'name': user['name'],
        'student_id': user['student_id'],
        'role': user['role'],
        'class_name': user['class_name'],
        'department': dict(user).get('department') or '',
        'position': dict(user).get('position') or '',
        'rank': dict(user).get('rank') or '',
        'email': dict(user).get('email') or '',
        'phone': dict(user).get('phone') or '',
    }
    session['user'] = user_info
    
    # Ghi log đăng nhập thành công
    log_access(user['student_id'], user['role'], 'Đăng nhập hệ thống thành công', ip_addr)
    
    return jsonify({'user': user_info})

@auth_bp.route('/api/auth/logout', methods=['POST'])
def logout():
    user = session.get('user')
    ip_addr = request.remote_addr
    if user:
        log_access(user['student_id'], user['role'], 'Đăng xuất hệ thống', ip_addr)
        session.pop('user', None)
    return jsonify({'message': 'Đăng xuất thành công.'})

@auth_bp.route('/api/auth/session', methods=['GET'])
def get_session():
    user = session.get('user')
    return jsonify({'user': user})

@auth_bp.route('/api/auth/profile', methods=['GET'])
@login_required()
def get_profile():
    user_id = session.get('user')['id']
    conn = get_db_connection()
    user = conn.execute('SELECT id, name, student_id, class_name, role, rank, position, email, phone FROM users WHERE id = ?', (user_id,)).fetchone()
    conn.close()
    if not user:
        return jsonify({'error': 'Không tìm thấy tài khoản'}), 404
    return jsonify(dict(user))

@auth_bp.route('/api/auth/profile', methods=['PUT'])
@login_required()
def update_profile():
    user_id = session.get('user')['id']
    data = request.get_json() or {}
    
    # Chỉ cho phép cập nhật các trường cụ thể (không cho phép đổi tên/MSSV qua API này)
    rank = data.get('rank', '').strip()
    position = data.get('position', '').strip()
    email = data.get('email', '').strip()
    phone = data.get('phone', '').strip()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute('''
            UPDATE users SET rank = ?, position = ?, email = ?, phone = ? WHERE id = ?
        ''', (rank, position, email, phone, user_id))
        conn.commit()
        
        updated_user = cursor.execute('SELECT id, name, student_id, class_name, role, rank, position, email, phone FROM users WHERE id = ?', (user_id,)).fetchone()
        
        # Cập nhật session (đề phòng cần thiết)
        session_user = session.get('user', {})
        session_user['rank'] = rank
        session_user['position'] = position
        session_user['email'] = email
        session_user['phone'] = phone
        session['user'] = session_user
        
        # Cập nhật session (đề phòng cần thiết)
        ip_addr = request.remote_addr
        log_access(updated_user['student_id'], updated_user['role'], 'Cập nhật thông tin cá nhân', ip_addr)
        
        return jsonify(dict(updated_user))
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@auth_bp.route('/api/auth/password', methods=['PUT'])
@login_required()
def change_password():
    user_id = session.get('user')['id']
    data = request.get_json() or {}
    
    current_password = data.get('current_password', '')
    new_password = data.get('new_password', '')
    
    if not current_password or not new_password:
        return jsonify({'error': 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    user = cursor.execute('SELECT password, student_id, role FROM users WHERE id = ?', (user_id,)).fetchone()
    
    if user['password'] != current_password:
        conn.close()
        return jsonify({'error': 'Mật khẩu hiện tại không chính xác.'}), 400
        
    try:
        cursor.execute('UPDATE users SET password = ? WHERE id = ?', (new_password, user_id))
        conn.commit()
        
        ip_addr = request.remote_addr
        log_access(user['student_id'], user['role'], 'Đổi mật khẩu thành công', ip_addr)
        
        return jsonify({'message': 'Đổi mật khẩu thành công.'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@auth_bp.route('/api/announcements', methods=['GET'])
@login_required()
def get_public_announcements():
    user = session.get('user')
    role = user['role']
    class_name = user['class_name']
    
    conn = get_db_connection()
    # Lấy thông báo phù hợp với ALL, role hiện tại, hoặc class hiện tại
    query = """
        SELECT * FROM announcements 
        WHERE (target_role = 'ALL' OR target_role = ?)
        AND (target_class = 'ALL' OR target_class = ? OR target_class = '' OR target_class IS NULL)
        ORDER BY created_at DESC
        LIMIT 10
    """
    announcements = conn.execute(query, (role, class_name)).fetchall()
    conn.close()
    
    return jsonify([dict(a) for a in announcements])
