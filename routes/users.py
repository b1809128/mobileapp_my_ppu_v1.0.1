import os
import sqlite3
import json
from flask import Blueprint, jsonify, request, session
from core.database import get_db_connection
from routes.auth import login_required

users_bp = Blueprint('users', __name__)

@users_bp.route('/api/users', methods=['GET'])
@login_required()
def get_users():
    curr_user = session.get('user')
    conn = get_db_connection()
    from routes.auth import is_admin_or_high_leader
    if is_admin_or_high_leader(curr_user):
        users = conn.execute('''
            SELECT 
                u.*,
                COALESCE((SELECT SUM(uc.credits) FROM user_courses uc WHERE uc.user_id = u.id AND uc.status = "Đã hoàn thành"), 0) as completed_credits,
                COALESCE((SELECT SUM(uc.grade_four * uc.credits) / CAST(SUM(uc.credits) AS REAL) FROM user_courses uc WHERE uc.user_id = u.id AND uc.status = "Đã hoàn thành" AND uc.grade_four IS NOT NULL AND uc.final_grade IS NOT NULL), 0.0) as gpa
            FROM users u
            WHERE u.role = "student"
            ORDER BY u.created_at DESC
        ''').fetchall()
    elif curr_user['role'] == 'lecturer':
        lecturer_classes = curr_user.get('class_name', '')
        if lecturer_classes:
            classes = [c.strip() for c in lecturer_classes.split(',')]
            placeholders = ','.join(['?'] * len(classes))
            users = conn.execute(f'''
                SELECT 
                    u.*,
                    COALESCE((SELECT SUM(uc.credits) FROM user_courses uc WHERE uc.user_id = u.id AND uc.status = "Đã hoàn thành"), 0) as completed_credits,
                    COALESCE((SELECT SUM(uc.grade_four * uc.credits) / CAST(SUM(uc.credits) AS REAL) FROM user_courses uc WHERE uc.user_id = u.id AND uc.status = "Đã hoàn thành" AND uc.grade_four IS NOT NULL AND uc.final_grade IS NOT NULL), 0.0) as gpa
                FROM users u
                WHERE u.role = "student" AND u.class_name IN ({placeholders})
                ORDER BY u.created_at DESC
            ''', classes).fetchall()
        else:
            users = []
    else:
        users = conn.execute('SELECT * FROM users WHERE id = ?', (curr_user['id'],)).fetchall()
    conn.close()
    return jsonify([dict(user) for user in users])

@users_bp.route('/api/users', methods=['POST'])
@login_required(roles=['admin'])
def create_user():
    data = request.get_json()
    name = data.get('name')
    student_id = data.get('student_id')
    class_name = data.get('class_name', '')  # Hỗ trợ thêm lớp
    
    if not name or not student_id:
        return jsonify({'error': 'Vui lòng cung cấp đầy đủ Tên và MSSV'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Thêm user mới
        cursor.execute('INSERT INTO users (name, student_id, class_name, role, password) VALUES (?, ?, ?, "student", ?)', 
                       (name, student_id, class_name, student_id))
        user_id = cursor.lastrowid
        
        # Nạp danh sách môn học từ kế hoạch học tập (Excel)
        from core.curriculum import load_courses_from_curriculum
        success, debug_msg, course_count = load_courses_from_curriculum(
            curriculum_file=None,
            user_id=user_id,
            cursor=cursor,
            debug_prefix=f"DEBUG: Created user {student_id} via API. "
        )
        if not success:
            print(f"Lỗi tải kế hoạch học tập cho {student_id}: {debug_msg}")
        
        conn.commit()
        
        # Lấy thông tin user vừa tạo
        new_user = cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
        return jsonify(dict(new_user)), 201
        
    except sqlite3.IntegrityError:
        return jsonify({'error': f'Mã số sinh viên (MSSV) "{student_id}" đã tồn tại trên hệ thống.'}), 400
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@users_bp.route('/api/users/<int:user_id>', methods=['DELETE'])
@login_required(roles=['admin'])
def delete_user(user_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    user = cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not user:
        conn.close()
        return jsonify({'error': 'Không tìm thấy hồ sơ học viên'}), 404
        
    cursor.execute('DELETE FROM users WHERE id = ?', (user_id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Đã xóa hồ sơ học viên thành công.'})
