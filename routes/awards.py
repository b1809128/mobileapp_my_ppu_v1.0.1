import os
import time
from flask import Blueprint, jsonify, request, current_app, session
from werkzeug.utils import secure_filename
from core.database import get_db_connection
from core.utils import allowed_file
from routes.auth import login_required, check_student_access, log_access

awards_bp = Blueprint('awards', __name__)

@awards_bp.route('/api/users/<int:user_id>/awards', methods=['GET'])
@login_required()
def get_user_awards(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền truy cập thông tin của học viên này.'}), 403
        
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hồ sơ học viên'}), 404
        
    awards = conn.execute('''
        SELECT * FROM user_awards 
        WHERE user_id = ? 
        ORDER BY award_date DESC, id DESC
    ''', (user_id,)).fetchall()
    
    conn.close()
    return jsonify([dict(aw) for aw in awards])

@awards_bp.route('/api/users/<int:user_id>/awards', methods=['POST'])
@login_required()
def create_user_award(user_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    award_date = request.form.get('award_date')
    award_name = request.form.get('award_name')
    awarding_body = request.form.get('awarding_body')
    decision_number = request.form.get('decision_number') or None
    status = request.form.get('status', 'Chờ phê duyệt')
    curr_user = session.get('user')
    if curr_user and curr_user.get('role') == 'student':
        status = 'Chờ phê duyệt'
    
    if not award_date or not award_name or not awarding_body:
        return jsonify({'error': 'Thiếu thông tin bắt buộc (Ngày quyết định, Tên khen thưởng, Đơn vị khen thưởng)'}), 400
        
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
                unique_filename = f"user_{user_id}_award_{int(time.time())}_{filename}"
                file.save(os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename))
                proof_image_path = f"/static/uploads/{unique_filename}"
            else:
                conn.close()
                return jsonify({'error': 'Định dạng tệp ảnh không hợp lệ (hỗ trợ png, jpg, jpeg, gif, webp)'}), 400
                
    cursor = conn.cursor()
    try:
        cursor.execute('''
            INSERT INTO user_awards 
            (user_id, award_date, award_name, awarding_body, decision_number, proof_image, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (user_id, award_date, award_name, awarding_body, decision_number, proof_image_path, status))
        conn.commit()
        aw_id = cursor.lastrowid
        new_aw = cursor.execute('SELECT * FROM user_awards WHERE id = ?', (aw_id,)).fetchone()
        
        # Ghi log hoạt động
        curr_user = session.get('user')
        action_text = f"Thêm khen thưởng mới: {award_name} cho học viên {user['name']} ({user['student_id']}) -> Số QĐ: {decision_number or '--'}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify(dict(new_aw)), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@awards_bp.route('/api/users/<int:user_id>/awards/<int:award_id>', methods=['POST'])
@login_required()
def update_user_award(user_id, award_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    award_date = request.form.get('award_date')
    award_name = request.form.get('award_name')
    awarding_body = request.form.get('awarding_body')
    decision_number = request.form.get('decision_number') or None
    status = request.form.get('status', 'Chờ phê duyệt')
    curr_user = session.get('user')
    if curr_user and curr_user.get('role') == 'student':
        status = 'Chờ phê duyệt'
    keep_old_image = request.form.get('keep_old_image') == 'true'
    
    if not award_date or not award_name or not awarding_body:
        return jsonify({'error': 'Thiếu thông tin bắt buộc (Ngày quyết định, Tên khen thưởng, Đơn vị khen thưởng)'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    aw = cursor.execute('SELECT * FROM user_awards WHERE user_id = ? AND id = ?', 
                         (user_id, award_id)).fetchone()
    if not aw:
        conn.close()
        return jsonify({'error': 'Không tìm thấy thông tin khen thưởng này'}), 404
        
    proof_image_path = aw['proof_image']
    
    if not keep_old_image or 'proof_image' in request.files:
        if proof_image_path:
            old_file_path = os.path.join(current_app.root_path, proof_image_path.lstrip('/'))
            if os.path.exists(old_file_path):
                try:
                    os.remove(old_file_path)
                except Exception as e:
                    print("Error deleting old image:", e)
            proof_image_path = None
            
        if 'proof_image' in request.files:
            file = request.files['proof_image']
            if file and file.filename != '':
                if allowed_file(file.filename):
                    filename = secure_filename(file.filename)
                    unique_filename = f"user_{user_id}_award_{int(time.time())}_{filename}"
                    file.save(os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename))
                    proof_image_path = f"/static/uploads/{unique_filename}"
                else:
                    conn.close()
                    return jsonify({'error': 'Định dạng tệp ảnh không hợp lệ (hỗ trợ png, jpg, jpeg, gif, webp)'}), 400

    try:
        cursor.execute('''
            UPDATE user_awards 
            SET award_date = ?, award_name = ?, awarding_body = ?, decision_number = ?, proof_image = ?, status = ?
            WHERE user_id = ? AND id = ?
        ''', (award_date, award_name, awarding_body, decision_number, proof_image_path, status, user_id, award_id))
        conn.commit()
        updated_aw = cursor.execute('SELECT * FROM user_awards WHERE id = ?', (award_id,)).fetchone()
        
        student = cursor.execute('SELECT name, student_id FROM users WHERE id = ?', (user_id,)).fetchone()
        
        # Ghi log hoạt động
        curr_user = session.get('user')
        action_text = f"Cập nhật khen thưởng ID {award_id} ({award_name}) cho học viên {student['name']} ({student['student_id']}) -> Số QĐ: {decision_number or '--'}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify(dict(updated_aw))
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@awards_bp.route('/api/users/<int:user_id>/awards/<int:award_id>', methods=['DELETE'])
@login_required()
def delete_user_award(user_id, award_id):
    if not check_student_access(user_id):
        return jsonify({'error': 'Bạn không có quyền thay đổi thông tin của học viên này.'}), 403
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    aw = cursor.execute('SELECT * FROM user_awards WHERE user_id = ? AND id = ?', 
                         (user_id, award_id)).fetchone()
    if not aw:
        conn.close()
        return jsonify({'error': 'Không tìm thấy khen thưởng'}), 404
        
    if aw['proof_image']:
        file_path = os.path.join(current_app.root_path, aw['proof_image'].lstrip('/'))
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except Exception as e:
                print("Error deleting image file:", e)
                
    cursor.execute('DELETE FROM user_awards WHERE user_id = ? AND id = ?', (user_id, award_id))
    student = cursor.execute('SELECT name, student_id FROM users WHERE id = ?', (user_id,)).fetchone()
    conn.commit()
    conn.close()
    
    # Ghi log hoạt động
    curr_user = session.get('user')
    action_text = f"Xóa khen thưởng ID {award_id} ({aw['award_name']}) của học viên {student['name']} ({student['student_id']})"
    log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
    
    return jsonify({'message': 'Đã xóa thông tin khen thưởng thành công.'})
