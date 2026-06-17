import sqlite3
from flask import Blueprint, jsonify, request, session
from core.database import get_db_connection
from routes.auth import login_required, log_access

duty_gate_bp = Blueprint('duty_gate', __name__)

def is_platoon_leader(user):
    """Kiểm tra xem người dùng có phải Trung đội trưởng hoặc Trung đội phó hay không"""
    if not user:
        return False
    pos = user.get('position', '').lower()
    return 'trung đội trưởng' in pos or 'trung đội phó' in pos

def get_managed_classes(user):
    """Lấy danh sách các lớp giảng viên hoặc cán bộ lớp quản lý"""
    if not user:
        return []
    class_names = user.get('class_name', '')
    if not class_names:
        return []
    return [c.strip() for c in class_names.split(',') if c.strip()]

# ─── 1. LỊCH TRỰC GÁC (GUARD SCHEDULES) ───

@duty_gate_bp.route('/api/duty/schedules', methods=['GET'])
@login_required()
def get_guard_schedules():
    curr_user = session.get('user')
    date_filter = request.args.get('date', '').strip() # YYYY-MM-DD
    class_filter = request.args.get('class_name', '').strip()
    
    conn = get_db_connection()
    try:
        sql = """
            SELECT g.*, u.name as student_name, u.student_id, creator.name as creator_name
            FROM guard_schedules g
            JOIN users u ON g.user_id = u.id
            JOIN users creator ON g.created_by = creator.id
        """
        params = []
        conditions = []
        
        # Phân quyền truy cập dữ liệu
        if curr_user['role'] == 'student':
            # Học viên chỉ được xem của lớp mình
            student_class = curr_user.get('class_name', '')
            conditions.append("g.class_name = ?")
            params.append(student_class)
        elif curr_user['role'] == 'lecturer':
            # GVCN chỉ xem lớp mình quản lý
            managed = get_managed_classes(curr_user)
            if class_filter:
                if class_filter in managed:
                    conditions.append("g.class_name = ?")
                    params.append(class_filter)
                else:
                    return jsonify({'error': 'Bạn không chủ nhiệm lớp này.'}), 403
            else:
                if managed:
                    placeholders = ','.join(['?'] * len(managed))
                    conditions.append(f"g.class_name IN ({placeholders})")
                    params.extend(managed)
                else:
                    return jsonify([])
        else: # Admin
            if class_filter:
                conditions.append("g.class_name = ?")
                params.append(class_filter)
                
        if date_filter:
            conditions.append("g.duty_date = ?")
            params.append(date_filter)
            
        if conditions:
            sql += " WHERE " + " AND ".join(conditions)
            
        sql += " ORDER BY g.duty_date DESC, g.shift ASC, g.id ASC"
        
        rows = conn.execute(sql, params).fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()

@duty_gate_bp.route('/api/duty/schedules', methods=['POST'])
@login_required()
def create_guard_schedule():
    curr_user = session.get('user')
    data = request.get_json() or {}
    
    student_id_or_mssv = data.get('student_id') # MSSV của học viên được gán trực
    duty_date = data.get('duty_date')
    shift = data.get('shift')
    location = data.get('location')
    
    if not student_id_or_mssv or not duty_date or not shift or not location:
        return jsonify({'error': 'Thiếu thông tin bắt buộc (Học viên, Ngày trực, Ca trực, Vị trí).'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Tìm học viên được gán lịch trực
        student = cursor.execute("SELECT id, name, class_name FROM users WHERE student_id = ? AND role = 'student'", (student_id_or_mssv,)).fetchone()
        if not student:
            return jsonify({'error': 'Không tìm thấy học viên tương ứng với mã số đã nhập.'}), 404
            
        target_class = student['class_name']
        
        # Phân quyền thêm mới: chỉ Admin, GVCN hoặc TĐT/TĐP của lớp đó mới có quyền
        if curr_user['role'] == 'student':
            if not is_platoon_leader(curr_user):
                return jsonify({'error': 'Chỉ có Trung đội trưởng hoặc Trung đội phó mới được tạo lịch trực gác.'}), 403
            if curr_user.get('class_name') != target_class:
                return jsonify({'error': 'Bạn chỉ có quyền xếp lịch gác cho học viên trong lớp của mình.'}), 403
            status = 'Chờ phê duyệt'
        elif curr_user['role'] == 'lecturer':
            managed = get_managed_classes(curr_user)
            if target_class not in managed:
                return jsonify({'error': 'Bạn chỉ có quyền xếp lịch gác cho lớp do mình chủ nhiệm.'}), 403
            status = 'Đã duyệt'
        else: # Admin
            status = 'Đã duyệt'
            
        # Thêm ca trực gác
        cursor.execute("""
            INSERT INTO guard_schedules (class_name, user_id, duty_date, shift, location, status, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (target_class, student['id'], duty_date, shift, location, status, curr_user['id']))
        conn.commit()
        
        # Ghi log
        action_text = f"Xếp lịch gác ngày {duty_date} cho {student['name']} ({student_id_or_mssv}) tại {location} -> Trạng thái: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Tạo lịch trực gác thành công!', 'status': status}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@duty_gate_bp.route('/api/duty/schedules/<int:schedule_id>', methods=['PUT'])
@login_required()
def update_guard_schedule(schedule_id):
    curr_user = session.get('user')
    data = request.get_json() or {}
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        schedule = cursor.execute("SELECT * FROM guard_schedules WHERE id = ?", (schedule_id,)).fetchone()
        if not schedule:
            return jsonify({'error': 'Không tìm thấy lịch gác này.'}), 404
            
        target_class = schedule['class_name']
        
        # Phân quyền cập nhật
        if curr_user['role'] == 'student':
            if not is_platoon_leader(curr_user):
                return jsonify({'error': 'Chỉ có Trung đội trưởng hoặc Trung đội phó mới được sửa lịch trực gác.'}), 403
            if curr_user.get('class_name') != target_class:
                return jsonify({'error': 'Bạn chỉ được sửa lịch gác của lớp mình.'}), 403
            
            # Học viên tự cập nhật thông tin nhưng trạng thái sẽ reset về Chờ phê duyệt
            duty_date = data.get('duty_date', schedule['duty_date'])
            shift = data.get('shift', schedule['shift'])
            location = data.get('location', schedule['location'])
            status = 'Chờ phê duyệt'
            
            cursor.execute("""
                UPDATE guard_schedules
                SET duty_date = ?, shift = ?, location = ?, status = ?
                WHERE id = ?
            """, (duty_date, shift, location, status, schedule_id))
            
        else: # Lecturer / Admin
            if curr_user['role'] == 'lecturer':
                managed = get_managed_classes(curr_user)
                if target_class not in managed:
                    return jsonify({'error': 'Bạn không quản lý lớp này.'}), 403
                    
            duty_date = data.get('duty_date', schedule['duty_date'])
            shift = data.get('shift', schedule['shift'])
            location = data.get('location', schedule['location'])
            status = data.get('status', schedule['status'])
            
            cursor.execute("""
                UPDATE guard_schedules
                SET duty_date = ?, shift = ?, location = ?, status = ?
                WHERE id = ?
            """, (duty_date, shift, location, status, schedule_id))
            
        conn.commit()
        
        # Ghi log
        action_text = f"Cập nhật lịch gác ID {schedule_id} của lớp {target_class} -> Trạng thái: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Cập nhật lịch trực gác thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@duty_gate_bp.route('/api/duty/schedules/<int:schedule_id>', methods=['DELETE'])
@login_required()
def delete_guard_schedule(schedule_id):
    curr_user = session.get('user')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        schedule = cursor.execute("SELECT * FROM guard_schedules WHERE id = ?", (schedule_id,)).fetchone()
        if not schedule:
            return jsonify({'error': 'Không tìm thấy lịch gác này.'}), 404
            
        target_class = schedule['class_name']
        
        # Phân quyền xóa
        if curr_user['role'] == 'student':
            if not is_platoon_leader(curr_user):
                return jsonify({'error': 'Chỉ có Trung đội trưởng hoặc Trung đội phó mới được xóa lịch trực gác.'}), 403
            if curr_user.get('class_name') != target_class:
                return jsonify({'error': 'Bạn chỉ có quyền xóa lịch của lớp mình.'}), 403
        elif curr_user['role'] == 'lecturer':
            managed = get_managed_classes(curr_user)
            if target_class not in managed:
                return jsonify({'error': 'Bạn chỉ có quyền quản lý lịch của lớp do mình chủ nhiệm.'}), 403
                
        cursor.execute("DELETE FROM guard_schedules WHERE id = ?", (schedule_id,))
        conn.commit()
        
        # Ghi log
        action_text = f"Xóa ca trực gác ID {schedule_id} của lớp {target_class}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Xóa lịch trực gác thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()


# ─── 2. DANH SÁCH RA VÀO CỔNG (GATE PASS LOGS) ───

@duty_gate_bp.route('/api/gate/passes', methods=['GET'])
@login_required()
def get_gate_passes():
    curr_user = session.get('user')
    date_filter = request.args.get('date', '').strip() # YYYY-MM-DD
    class_filter = request.args.get('class_name', '').strip()
    student_id_filter = request.args.get('student_id', '').strip()
    
    conn = get_db_connection()
    try:
        sql = """
            SELECT p.*, u.name as student_name, u.student_id, creator.name as creator_name
            FROM gate_passes p
            JOIN users u ON p.user_id = u.id
            JOIN users creator ON p.created_by = creator.id
        """
        params = []
        conditions = []
        
        # Phân quyền xem dữ liệu
        if curr_user['role'] == 'student':
            # Học viên thường chỉ thấy của bản thân. TĐT/TĐP thấy cả lớp.
            if is_platoon_leader(curr_user):
                conditions.append("p.class_name = ?")
                params.append(curr_user.get('class_name', ''))
            else:
                conditions.append("p.user_id = ?")
                params.append(curr_user['id'])
        elif curr_user['role'] == 'lecturer':
            managed = get_managed_classes(curr_user)
            if class_filter:
                if class_filter in managed:
                    conditions.append("p.class_name = ?")
                    params.append(class_filter)
                else:
                    return jsonify({'error': 'Bạn không chủ nhiệm lớp này.'}), 403
            else:
                if managed:
                    placeholders = ','.join(['?'] * len(managed))
                    conditions.append(f"p.class_name IN ({placeholders})")
                    params.extend(managed)
                else:
                    return jsonify([])
        else: # Admin
            if class_filter:
                conditions.append("p.class_name = ?")
                params.append(class_filter)
                
        if date_filter:
            conditions.append("p.exit_date = ?")
            params.append(date_filter)
            
        if student_id_filter:
            conditions.append("u.student_id = ?")
            params.append(student_id_filter)
            
        if conditions:
            sql += " WHERE " + " AND ".join(conditions)
            
        sql += " ORDER BY p.exit_date DESC, p.expected_exit_time ASC"
        
        rows = conn.execute(sql, params).fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()

@duty_gate_bp.route('/api/gate/passes', methods=['POST'])
@login_required()
def create_gate_pass():
    curr_user = session.get('user')
    data = request.get_json() or {}
    
    student_id_or_mssv = data.get('student_id')
    exit_date = data.get('exit_date')
    reason = data.get('reason')
    expected_exit_time = data.get('expected_exit_time')
    expected_return_time = data.get('expected_return_time')
    
    if not student_id_or_mssv or not exit_date or not reason or not expected_exit_time or not expected_return_time:
        return jsonify({'error': 'Thiếu thông tin bắt buộc.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        student = cursor.execute("SELECT id, name, class_name FROM users WHERE student_id = ? AND role = 'student'", (student_id_or_mssv,)).fetchone()
        if not student:
            return jsonify({'error': 'Không tìm thấy học viên tương ứng với MSSV đã nhập.'}), 404
            
        target_class = student['class_name']
        
        # Phân quyền thêm mới ra vào cổng:
        # - Bản thân tự xin (student role, target_user_id == current_user_id)
        # - Hoặc TĐT/TĐP của lớp đó đăng ký cho học viên trong lớp
        # - Hoặc GVCN/Admin đăng ký
        if curr_user['role'] == 'student':
            if curr_user['student_id'] != student_id_or_mssv:
                # Nếu không phải tự xin thì bắt buộc phải là TĐT/TĐP lớp đó
                if not is_platoon_leader(curr_user) or curr_user.get('class_name') != target_class:
                    return jsonify({'error': 'Bạn không có quyền đăng ký ra vào cổng cho học viên lớp khác.'}), 403
            status = 'Chờ phê duyệt'
        elif curr_user['role'] == 'lecturer':
            managed = get_managed_classes(curr_user)
            if target_class not in managed:
                return jsonify({'error': 'Học viên không thuộc lớp bạn chủ nhiệm.'}), 403
            status = 'Đã duyệt'
        else: # Admin
            status = 'Đã duyệt'
            
        cursor.execute("""
            INSERT INTO gate_passes (user_id, class_name, exit_date, reason, expected_exit_time, expected_return_time, status, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (student['id'], target_class, exit_date, reason, expected_exit_time, expected_return_time, status, curr_user['id']))
        conn.commit()
        
        # Ghi log
        action_text = f"Đăng ký ra vào ngày {exit_date} cho {student['name']} ({student_id_or_mssv}) lý do: {reason} -> Trạng thái: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Đăng ký ra vào cổng thành công!', 'status': status}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@duty_gate_bp.route('/api/gate/passes/<int:pass_id>', methods=['PUT'])
@login_required()
def update_gate_pass(pass_id):
    curr_user = session.get('user')
    data = request.get_json() or {}
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        pass_row = cursor.execute("SELECT * FROM gate_passes WHERE id = ?", (pass_id,)).fetchone()
        if not pass_row:
            return jsonify({'error': 'Không tìm thấy phiếu ra vào.'}), 404
            
        target_class = pass_row['class_name']
        
        # Phân quyền cập nhật
        if curr_user['role'] == 'student':
            # Chỉ cho phép tự sửa hoặc TĐT/TĐP sửa trong lớp
            if pass_row['user_id'] != curr_user['id']:
                if not is_platoon_leader(curr_user) or curr_user.get('class_name') != target_class:
                    return jsonify({'error': 'Bạn không có quyền chỉnh sửa phiếu này.'}), 403
            
            # Học viên cập nhật nhưng trạng thái reset về Chờ phê duyệt
            exit_date = data.get('exit_date', pass_row['exit_date'])
            reason = data.get('reason', pass_row['reason'])
            expected_exit_time = data.get('expected_exit_time', pass_row['expected_exit_time'])
            expected_return_time = data.get('expected_return_time', pass_row['expected_return_time'])
            status = 'Chờ phê duyệt'
            
            # Học viên/TĐT cũng có thể ghi nhận giờ ra vào cổng thực tế khi qua trạm vệ binh
            actual_exit_time = data.get('actual_exit_time', pass_row['actual_exit_time'])
            actual_return_time = data.get('actual_return_time', pass_row['actual_return_time'])
            
            cursor.execute("""
                UPDATE gate_passes
                SET exit_date = ?, reason = ?, expected_exit_time = ?, expected_return_time = ?, 
                    actual_exit_time = ?, actual_return_time = ?, status = ?
                WHERE id = ?
            """, (exit_date, reason, expected_exit_time, expected_return_time, actual_exit_time, actual_return_time, status, pass_id))
            
        else: # Lecturer / Admin
            if curr_user['role'] == 'lecturer':
                managed = get_managed_classes(curr_user)
                if target_class not in managed:
                    return jsonify({'error': 'Bạn không quản lý lớp học của học viên này.'}), 403
                    
            exit_date = data.get('exit_date', pass_row['exit_date'])
            reason = data.get('reason', pass_row['reason'])
            expected_exit_time = data.get('expected_exit_time', pass_row['expected_exit_time'])
            expected_return_time = data.get('expected_return_time', pass_row['expected_return_time'])
            actual_exit_time = data.get('actual_exit_time', pass_row['actual_exit_time'])
            actual_return_time = data.get('actual_return_time', pass_row['actual_return_time'])
            status = data.get('status', pass_row['status'])
            
            cursor.execute("""
                UPDATE gate_passes
                SET exit_date = ?, reason = ?, expected_exit_time = ?, expected_return_time = ?, 
                    actual_exit_time = ?, actual_return_time = ?, status = ?
                WHERE id = ?
            """, (exit_date, reason, expected_exit_time, expected_return_time, actual_exit_time, actual_return_time, status, pass_id))
            
        conn.commit()
        
        # Ghi log
        action_text = f"Cập nhật phiếu ra vào ID {pass_id} của lớp {target_class} -> Trạng thái: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Cập nhật đăng ký ra vào thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@duty_gate_bp.route('/api/gate/passes/<int:pass_id>', methods=['DELETE'])
@login_required()
def delete_gate_pass(pass_id):
    curr_user = session.get('user')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        pass_row = cursor.execute("SELECT * FROM gate_passes WHERE id = ?", (pass_id,)).fetchone()
        if not pass_row:
            return jsonify({'error': 'Không tìm thấy phiếu ra vào.'}), 404
            
        target_class = pass_row['class_name']
        
        # Phân quyền xóa
        if curr_user['role'] == 'student':
            if pass_row['user_id'] != curr_user['id']:
                if not is_platoon_leader(curr_user) or curr_user.get('class_name') != target_class:
                    return jsonify({'error': 'Bạn không có quyền xóa phiếu này.'}), 403
        elif curr_user['role'] == 'lecturer':
            managed = get_managed_classes(curr_user)
            if target_class not in managed:
                return jsonify({'error': 'Bạn không chủ nhiệm lớp của học viên này.'}), 403
                
        cursor.execute("DELETE FROM gate_passes WHERE id = ?", (pass_id,))
        conn.commit()
        
        # Ghi log
        action_text = f"Xóa phiếu ra vào cổng ID {pass_id} của lớp {target_class}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Xóa đăng ký ra vào cổng thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()


# ─── 3. PHÊ DUYỆT CỦA GIẢNG VIÊN (LECTURER APPROVAL CENTER) ───

@duty_gate_bp.route('/api/lecturer/pending-approvals', methods=['GET'])
@login_required(roles=['lecturer', 'admin'])
def get_pending_approvals():
    curr_user = session.get('user')
    
    conn = get_db_connection()
    try:
        # Nếu là GVCN, lấy danh sách lớp được quản lý. Nếu Admin, lấy tất cả.
        if curr_user['role'] == 'lecturer':
            managed = get_managed_classes(curr_user)
            if not managed:
                return jsonify({
                    'activities': [],
                    'awards': [],
                    'schedules': [],
                    'gate_passes': []
                })
            class_placeholders = ','.join(['?'] * len(managed))
            class_params = managed
        else: # Admin
            class_placeholders = None
            class_params = []
            
        # A. Lấy Hoạt động Đoàn chờ duyệt
        sql_activities = """
            SELECT y.*, u.name as student_name, u.student_id, u.class_name
            FROM youth_union_activities y
            JOIN users u ON y.user_id = u.id
            WHERE y.status = 'Chờ phê duyệt'
        """
        if class_placeholders:
            sql_activities += f" AND u.class_name IN ({class_placeholders})"
        sql_activities += " ORDER BY y.created_at DESC"
        activities = conn.execute(sql_activities, class_params).fetchall()
        
        # B. Lấy Khen thưởng chờ duyệt
        sql_awards = """
            SELECT a.*, u.name as student_name, u.student_id, u.class_name
            FROM user_awards a
            JOIN users u ON a.user_id = u.id
            WHERE a.status = 'Chờ phê duyệt'
        """
        if class_placeholders:
            sql_awards += f" AND u.class_name IN ({class_placeholders})"
        sql_awards += " ORDER BY a.created_at DESC"
        awards = conn.execute(sql_awards, class_params).fetchall()
        
        # C. Lấy Lịch trực gác chờ duyệt
        sql_schedules = """
            SELECT g.*, u.name as student_name, u.student_id, creator.name as creator_name
            FROM guard_schedules g
            JOIN users u ON g.user_id = u.id
            JOIN users creator ON g.created_by = creator.id
            WHERE g.status = 'Chờ phê duyệt'
        """
        if class_placeholders:
            sql_schedules += f" AND g.class_name IN ({class_placeholders})"
        sql_schedules += " ORDER BY g.duty_date DESC"
        schedules = conn.execute(sql_schedules, class_params).fetchall()
        
        # D. Lấy Phiếu ra vào cổng chờ duyệt
        sql_gate = """
            SELECT p.*, u.name as student_name, u.student_id, creator.name as creator_name
            FROM gate_passes p
            JOIN users u ON p.user_id = u.id
            JOIN users creator ON p.created_by = creator.id
            WHERE p.status = 'Chờ phê duyệt'
        """
        if class_placeholders:
            sql_gate += f" AND p.class_name IN ({class_placeholders})"
        sql_gate += " ORDER BY p.exit_date DESC"
        gate_passes = conn.execute(sql_gate, class_params).fetchall()
        
        return jsonify({
            'activities': [dict(r) for r in activities],
            'awards': [dict(r) for r in awards],
            'schedules': [dict(r) for r in schedules],
            'gate_passes': [dict(r) for r in gate_passes]
        })
    finally:
        conn.close()

@duty_gate_bp.route('/api/lecturer/approve', methods=['POST'])
@login_required(roles=['lecturer', 'admin'])
def approve_request():
    curr_user = session.get('user')
    data = request.get_json() or {}
    
    req_type = data.get('type') # 'activity', 'award', 'schedule', 'gate_pass'
    req_id = data.get('id')
    action = data.get('action') # 'approve', 'reject'
    
    if not req_type or not req_id or not action:
        return jsonify({'error': 'Thiếu thông tin (Loại yêu cầu, ID, Hành động).'}), 400
        
    if action not in ['approve', 'reject']:
        return jsonify({'error': 'Hành động không hợp lệ.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Xác định bảng và giá trị cập nhật
        if req_type == 'activity':
            db_table = 'youth_union_activities'
            status_val = 'Đã tham gia' if action == 'approve' else 'Từ chối'
            user_join_col = 'user_id'
        elif req_type == 'award':
            db_table = 'user_awards'
            status_val = 'Đã nhận' if action == 'approve' else 'Từ chối'
            user_join_col = 'user_id'
        elif req_type == 'schedule':
            db_table = 'guard_schedules'
            status_val = 'Đã duyệt' if action == 'approve' else 'Từ chối'
            user_join_col = 'user_id'
        elif req_type == 'gate_pass':
            db_table = 'gate_passes'
            status_val = 'Đã duyệt' if action == 'approve' else 'Từ chối'
            user_join_col = 'user_id'
        else:
            return jsonify({'error': 'Loại yêu cầu không hỗ trợ.'}), 400
            
        # Tìm bản ghi và kiểm tra quyền chủ nhiệm
        record = cursor.execute(f"SELECT * FROM {db_table} WHERE id = ?", (req_id,)).fetchone()
        if not record:
            return jsonify({'error': 'Không tìm thấy yêu cầu cần duyệt.'}), 404
            
        student_id = record[user_join_col]
        student = cursor.execute("SELECT name, student_id, class_name FROM users WHERE id = ?", (student_id,)).fetchone()
        if not student:
            return jsonify({'error': 'Không tìm thấy thông tin sinh viên liên quan.'}), 404
            
        if curr_user['role'] == 'lecturer':
            managed = get_managed_classes(curr_user)
            if student['class_name'] not in managed:
                return jsonify({'error': 'Bạn không có quyền duyệt yêu cầu của học viên lớp này.'}), 403
                
        # Thực hiện cập nhật trạng thái
        cursor.execute(f"UPDATE {db_table} SET status = ? WHERE id = ?", (status_val, req_id))
        conn.commit()
        
        # Ghi log
        action_verb = "Phê duyệt" if action == 'approve' else "Từ chối"
        action_text = f"{action_verb} yêu cầu {req_type} (ID: {req_id}) của học viên {student['name']} ({student['student_id']}) -> Trạng thái mới: {status_val}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': f'Đã {action_verb.lower()} thành công!', 'status': status_val})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()
