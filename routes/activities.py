import os
import time
from flask import Blueprint, jsonify, request, current_app, session
from werkzeug.utils import secure_filename
from core.database import get_db_connection
from core.utils import allowed_file
from routes.auth import login_required, check_student_access, log_access

activities_bp = Blueprint('activities', __name__)

@activities_bp.route('/api/users/<int:user_id>/activities', methods=['GET'])
@login_required()
def get_youth_union_activities(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền truy cập thông tin của học viên này.'}), 403
        
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hồ sơ học viên'}), 404
        
    activities = conn.execute('''
        SELECT * FROM youth_union_activities 
        WHERE user_id = ? 
        ORDER BY registration_date DESC, id DESC
    ''', (user_id,)).fetchall()
    
    conn.close()
    return jsonify([dict(act) for act in activities])

@activities_bp.route('/api/users/<int:user_id>/activities', methods=['POST'])
@login_required()
def create_youth_union_activity(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    registration_date = request.form.get('registration_date')
    activity_name = request.form.get('activity_name')
    organizer = request.form.get('organizer')
    participation_date = request.form.get('participation_date') or None
    status = request.form.get('status', 'Chờ phê duyệt')
    curr_user = session.get('user')
    if curr_user and curr_user.get('role') == 'student':
        status = 'Chờ phê duyệt'
    
    if not registration_date or not activity_name or not organizer:
        return jsonify({'error': 'Thiếu thông tin bắt buộc (Ngày đăng ký, Tên hoạt động, Đơn vị tổ chức)'}), 400
        
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hồ sơ học viên'}), 404
        
    # Xử lý file ảnh
    proof_image_path = None
    if 'proof_image' in request.files:
        file = request.files['proof_image']
        if file and file.filename != '':
            if allowed_file(file.filename):
                filename = secure_filename(file.filename)
                unique_filename = f"user_{user_id}_{int(time.time())}_{filename}"
                file.save(os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename))
                proof_image_path = f"/static/uploads/{unique_filename}"
            else:
                conn.close()
                return jsonify({'error': 'Định dạng tệp ảnh không hợp lệ (hỗ trợ png, jpg, jpeg, gif, webp)'}), 400
                
    cursor = conn.cursor()
    try:
        cursor.execute('''
            INSERT INTO youth_union_activities 
            (user_id, registration_date, activity_name, organizer, participation_date, proof_image, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (user_id, registration_date, activity_name, organizer, participation_date, proof_image_path, status))
        conn.commit()
        act_id = cursor.lastrowid
        new_act = cursor.execute('SELECT * FROM youth_union_activities WHERE id = ?', (act_id,)).fetchone()
        
        # Ghi log hoạt động
        curr_user = session.get('user')
        action_text = f"Đăng ký hoạt động Đoàn: {activity_name} cho học viên {user['name']} ({user['student_id']}) -> Trạng thái: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify(dict(new_act)), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@activities_bp.route('/api/users/<int:user_id>/activities/<int:activity_id>', methods=['POST'])
@login_required()
def update_youth_union_activity(user_id, activity_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    registration_date = request.form.get('registration_date')
    activity_name = request.form.get('activity_name')
    organizer = request.form.get('organizer')
    participation_date = request.form.get('participation_date') or None
    status = request.form.get('status', 'Chờ phê duyệt')
    curr_user = session.get('user')
    if curr_user and curr_user.get('role') == 'student':
        status = 'Chờ phê duyệt'
    keep_old_image = request.form.get('keep_old_image') == 'true'
    
    if not registration_date or not activity_name or not organizer:
        return jsonify({'error': 'Thiếu thông tin bắt buộc (Ngày đăng ký, Tên hoạt động, Đơn vị tổ chức)'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Kiểm tra hoạt động tồn tại
    act = cursor.execute('SELECT * FROM youth_union_activities WHERE user_id = ? AND id = ?', 
                         (user_id, activity_id)).fetchone()
    if not act:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hoạt động này'}), 404
        
    proof_image_path = act['proof_image']
    
    # Nếu không giữ ảnh cũ hoặc có tải ảnh mới lên
    if not keep_old_image or 'proof_image' in request.files:
        # Xóa ảnh cũ nếu có
        if proof_image_path:
            old_file_path = os.path.join(current_app.root_path, proof_image_path.lstrip('/'))
            if os.path.exists(old_file_path):
                try:
                    os.remove(old_file_path)
                except Exception as e:
                    print("Error deleting old image:", e)
            proof_image_path = None
            
        # Xử lý file ảnh mới
        if 'proof_image' in request.files:
            file = request.files['proof_image']
            if file and file.filename != '':
                if allowed_file(file.filename):
                    filename = secure_filename(file.filename)
                    unique_filename = f"user_{user_id}_{int(time.time())}_{filename}"
                    file.save(os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename))
                    proof_image_path = f"/static/uploads/{unique_filename}"
                else:
                    conn.close()
                    return jsonify({'error': 'Định dạng tệp ảnh không hợp lệ (hỗ trợ png, jpg, jpeg, gif, webp)'}), 400

    try:
        cursor.execute('''
            UPDATE youth_union_activities 
            SET registration_date = ?, activity_name = ?, organizer = ?, participation_date = ?, proof_image = ?, status = ?
            WHERE user_id = ? AND id = ?
        ''', (registration_date, activity_name, organizer, participation_date, proof_image_path, status, user_id, activity_id))
        conn.commit()
        updated_act = cursor.execute('SELECT * FROM youth_union_activities WHERE id = ?', (activity_id,)).fetchone()
        
        student = cursor.execute('SELECT name, student_id FROM users WHERE id = ?', (user_id,)).fetchone()
        
        # Ghi log hoạt động
        curr_user = session.get('user')
        action_text = f"Cập nhật hoạt động Đoàn ID {activity_id} ({activity_name}) cho học viên {student['name']} ({student['student_id']}) -> Trạng thái: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify(dict(updated_act))
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@activities_bp.route('/api/users/<int:user_id>/activities/<int:activity_id>', methods=['DELETE'])
@login_required()
def delete_youth_union_activity(user_id, activity_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Kiểm tra hoạt động tồn tại
    act = cursor.execute('SELECT * FROM youth_union_activities WHERE user_id = ? AND id = ?', 
                         (user_id, activity_id)).fetchone()
    if not act:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hoạt động'}), 404
        
    # Xóa ảnh minh chứng trên đĩa
    if act['proof_image']:
        file_path = os.path.join(current_app.root_path, act['proof_image'].lstrip('/'))
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except Exception as e:
                print("Error deleting image file:", e)
                
    cursor.execute('DELETE FROM youth_union_activities WHERE user_id = ? AND id = ?', (user_id, activity_id))
    student = cursor.execute('SELECT name, student_id FROM users WHERE id = ?', (user_id,)).fetchone()
    conn.commit()
    conn.close()
    
    # Ghi log hoạt động
    curr_user = session.get('user')
    action_text = f"Xóa hoạt động Đoàn ID {activity_id} ({act['activity_name']}) của học viên {student['name']} ({student['student_id']})"
    log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
    
    return jsonify({'message': 'Đã xóa hoạt động đoàn thành công.'})
