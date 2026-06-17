import sqlite3
from flask import Blueprint, jsonify, request, session
from core.database import get_db_connection
from routes.auth import login_required, log_access
from datetime import datetime

library_bp = Blueprint('library', __name__)

def is_platoon_leader(user):
    """Kiểm tra xem học viên có phải Trung đội trưởng hoặc Trung đội phó hay không"""
    if not user:
        return False
    pos = user.get('position', '').lower()
    return 'trung đội trưởng' in pos or 'trung đội phó' in pos

def is_library_officer(user):
    """Kiểm tra xem tài khoản đăng nhập có phải tài khoản chuyên trách thuvien không"""
    if not user:
        return False
    return user.get('student_id') == 'thuvien'

def get_user_departments(user_dept_str):
    """
    Phân tích chuỗi khoa viết tắt của giảng viên và ánh xạ chúng thành danh sách
    bao gồm cả viết tắt và tên khoa đầy đủ.
    Ví dụ: 'K.LLCT' -> ['K.LLCT', 'Khoa Lý luận chính trị']
    """
    if not user_dept_str:
        return []
    
    mapping = {
        'k.llct': 'Khoa Lý luận chính trị',
        'k.luật': 'Khoa Luật',
        'k.nvcb': 'Khoa Nghiệp vụ cơ bản',
        'k.nn-th': 'Khoa Ngoại ngữ - Tin học',
        'k.csvt': 'Khoa Cảnh sát vũ trang',
        'k.kths': 'Khoa Kỹ thuật hình sự',
        'k.csgt': 'Khoa Cảnh sát giao thông',
        'k.thahs': 'Khoa Thi hành án hình sự',
        'k.qlhc': 'Khoa Quản lý hành chính',
        'k. qlhc': 'Khoa Quản lý hành chính',
        'k. nv đths': 'Khoa Nghiệp vụ Điều tra hình sự',
        'k.nv đths': 'Khoa Nghiệp vụ Điều tra hình sự',
        'hs/kt/mt': 'Bộ môn Hồ sơ - Kỹ thuật - Môi trường',
        'khác': 'Bộ môn Khác',
        'tự chọn/khác': 'Bộ môn Khác'
    }
    
    depts = []
    for d in user_dept_str.split(','):
        d = d.strip()
        if not d:
            continue
        depts.append(d)
        d_lower = d.lower()
        if d_lower in mapping:
            depts.append(mapping[d_lower])
        # Nếu đã là tên đầy đủ, tìm xem viết tắt của nó là gì để cũng có thể cho phép
        for k, v in mapping.items():
            if v.lower() == d_lower:
                depts.append(v)
                break
    return list(set(depts))

# ─── 1. QUẢN LÝ ĐẦU SÁCH (BOOKS) ───

@library_bp.route('/api/library/books', methods=['GET'])
@login_required()
def get_books():
    from flask import session
    curr_user = session.get('user') or {}
    
    conn = get_db_connection()
    try:
        query_filter = request.args.get('query', '').strip()
        security_filter = request.args.get('security_level', '').strip()
        dept_filter = request.args.get('department', '').strip()
        
        sql = "SELECT * FROM books"
        params = []
        conditions = []
        
        # Phân quyền lọc sách theo trạng thái duyệt
        from routes.auth import is_admin_or_high_leader
        if is_library_officer(curr_user) or is_admin_or_high_leader(curr_user):
            # Thủ thư và Ban giám hiệu thấy toàn bộ sách
            pass
        elif curr_user.get('role') == 'lecturer':
            # Giảng viên thấy sách Đã duyệt và sách Chờ phê duyệt thuộc khoa của họ
            user_depts = get_user_departments(curr_user.get('department', ''))
            if user_depts:
                placeholders = ','.join(['?'] * len(user_depts))
                conditions.append(f"(status = 'Đã duyệt' OR (status = 'Chờ phê duyệt' AND department IN ({placeholders})))")
                params.extend(user_depts)
            else:
                conditions.append("status = 'Đã duyệt'")
        else:
            conditions.append("status = 'Đã duyệt'")
            
        if query_filter:
            conditions.append("(book_code LIKE ? OR title LIKE ?)")
            params.extend([f"%{query_filter}%", f"%{query_filter}%"])
            
        if security_filter:
            conditions.append("security_level = ?")
            params.append(security_filter)
            
        if dept_filter:
            conditions.append("department = ?")
            params.append(dept_filter)
            
        if conditions:
            sql += " WHERE " + " AND ".join(conditions)
            
        sql += " ORDER BY security_level DESC, book_code ASC"
        
        rows = conn.execute(sql, params).fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()

@library_bp.route('/api/library/books', methods=['POST'])
@login_required()
def create_book():
    curr_user = session.get('user')
    is_officer = is_library_officer(curr_user)
    from routes.auth import is_admin_or_high_leader
    is_admin = is_admin_or_high_leader(curr_user)
    is_gv_dept = curr_user.get('role') == 'lecturer' and bool(curr_user.get('department')) and not is_admin
    
    if not is_officer and not is_admin and not is_gv_dept:
        return jsonify({'error': 'Bạn không có quyền thực hiện chức năng này.'}), 403
        
    data = request.get_json() or {}
    book_code = data.get('book_code', '').strip().upper()
    title = data.get('title', '').strip()
    security_level = data.get('security_level', '').strip()
    total_qty = data.get('total_qty', 0)
    shelf_location = data.get('shelf_location', '').strip()
    department = data.get('department', '').strip()
    
    if not book_code or not title or not security_level or not department:
        return jsonify({'error': 'Thiếu thông tin sách bắt buộc.'}), 400
        
    if security_level not in ['Mật', 'Bình thường']:
        return jsonify({'error': 'Phân loại bảo mật không hợp lệ (Mật / Bình thường).'}), 400
        
    status = 'Đã duyệt'
    available_qty = total_qty
    
    if not is_officer and not is_admin and is_gv_dept:
        user_depts = get_user_departments(curr_user.get('department', ''))
        if department not in user_depts:
            return jsonify({'error': 'Bạn chỉ được đề xuất sách thuộc Khoa/Bộ môn của mình.'}), 403
        status = 'Chờ phê duyệt'
        available_qty = 0

    try:
        total_qty = int(total_qty)
        if total_qty < 0:
            raise ValueError()
    except ValueError:
        return jsonify({'error': 'Số lượng sách phải là số nguyên dương.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Kiểm tra trùng mã sách
        dup = cursor.execute("SELECT id FROM books WHERE book_code = ?", (book_code,)).fetchone()
        if dup:
            return jsonify({'error': f'Mã sách {book_code} đã tồn tại trên hệ thống.'}), 409
            
        cursor.execute(
            """
            INSERT INTO books (book_code, title, security_level, total_qty, available_qty, shelf_location, department, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (book_code, title, security_level, total_qty, available_qty, shelf_location, department, status)
        )
        conn.commit()
        
        # Ghi log
        action_text = f"Đề xuất/Thêm sách mới: {title} ({book_code}) - Loại: {security_level} - SL: {total_qty} - Trạng thái: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        msg = 'Thêm sách mới thành công!' if status == 'Đã duyệt' else 'Gửi đề xuất sách mới thành công! Vui lòng chờ thủ thư duyệt.'
        return jsonify({'message': msg}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@library_bp.route('/api/library/books/<int:book_id>', methods=['PUT'])
@login_required()
def update_book(book_id):
    curr_user = session.get('user')
    is_officer = is_library_officer(curr_user)
    from routes.auth import is_admin_or_high_leader
    is_admin = is_admin_or_high_leader(curr_user)
    is_gv_dept = curr_user.get('role') == 'lecturer' and bool(curr_user.get('department')) and not is_admin
    
    if not is_officer and not is_admin and not is_gv_dept:
        return jsonify({'error': 'Bạn không có quyền thực hiện chức năng này.'}), 403
        
    data = request.get_json() or {}
    title = data.get('title', '').strip()
    security_level = data.get('security_level', '').strip()
    total_qty = data.get('total_qty')
    shelf_location = data.get('shelf_location', '').strip()
    department = data.get('department', '').strip()
    
    if not title or not security_level or not department or total_qty is None:
        return jsonify({'error': 'Thiếu thông tin sách.'}), 400
        
    if security_level not in ['Mật', 'Bình thường']:
        return jsonify({'error': 'Phân loại bảo mật không hợp lệ (Mật / Bình thường).'}), 400
        
    try:
        total_qty = int(total_qty)
        if total_qty < 0:
            raise ValueError()
    except ValueError:
        return jsonify({'error': 'Số lượng sách phải là số nguyên dương.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        book = cursor.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            return jsonify({'error': 'Không tìm thấy sách cần chỉnh sửa.'}), 404
            
        # Nếu là GV bộ môn, chỉ được phép sửa sách 'Chờ phê duyệt' thuộc khoa mình
        if not is_officer and not is_admin and is_gv_dept:
            if book['status'] != 'Chờ phê duyệt':
                return jsonify({'error': 'Bạn chỉ được phép chỉnh sửa sách đang chờ phê duyệt.'}), 403
            user_depts = get_user_departments(curr_user.get('department', ''))
            if book['department'] not in user_depts or department not in user_depts:
                return jsonify({'error': 'Bạn chỉ được đề xuất/chỉnh sửa sách thuộc Khoa/Bộ môn của mình.'}), 403
            new_available_qty = 0
        else:
            active_loans = book['total_qty'] - book['available_qty']
            if total_qty < active_loans:
                return jsonify({'error': f'Không thể giảm tổng số lượng xuống {total_qty} vì hiện có {active_loans} cuốn đang được mượn.'}), 400
            new_available_qty = total_qty - active_loans
            
        cursor.execute(
            """
            UPDATE books
            SET title = ?, security_level = ?, total_qty = ?, available_qty = ?, shelf_location = ?, department = ?
            WHERE id = ?
            """,
            (title, security_level, total_qty, new_available_qty, shelf_location, department, book_id)
        )
        conn.commit()
        
        # Ghi log
        action_text = f"Cập nhật sách ID {book_id}: {title} - Loại: {security_level} - Tổng SL mới: {total_qty}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Cập nhật thông tin sách thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@library_bp.route('/api/library/books/<int:book_id>', methods=['DELETE'])
@login_required()
def delete_book(book_id):
    curr_user = session.get('user')
    is_officer = is_library_officer(curr_user)
    from routes.auth import is_admin_or_high_leader
    is_admin = is_admin_or_high_leader(curr_user)
    is_gv_dept = curr_user.get('role') == 'lecturer' and bool(curr_user.get('department')) and not is_admin
    
    if not is_officer and not is_admin and not is_gv_dept:
        return jsonify({'error': 'Bạn không có quyền thực hiện chức năng này.'}), 403
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        book = cursor.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            return jsonify({'error': 'Không tìm thấy sách cần xóa.'}), 404
            
        if not is_officer and not is_admin and is_gv_dept:
            if book['status'] != 'Chờ phê duyệt':
                return jsonify({'error': 'Bạn chỉ được phép xóa sách đề xuất đang chờ phê duyệt.'}), 403
            user_depts = get_user_departments(curr_user.get('department', ''))
            if book['department'] not in user_depts:
                return jsonify({'error': 'Bạn chỉ được phép xóa đề xuất sách thuộc Khoa/Bộ môn của mình.'}), 403
        else:
            # Kiểm tra xem có yêu cầu mượn nào chưa trả (status = 'Đã duyệt mượn' hoặc 'Chờ phê duyệt')
            active_loans = cursor.execute(
                "SELECT COUNT(*) as count FROM book_loans WHERE book_id = ? AND status IN ('Chờ phê duyệt', 'Đã duyệt mượn')",
                (book_id,)
            ).fetchone()
            if active_loans and active_loans['count'] > 0:
                return jsonify({'error': 'Không thể xóa sách này vì hiện có yêu cầu mượn chưa được hoàn tất/trả.'}), 400
            
        cursor.execute("DELETE FROM books WHERE id = ?", (book_id,))
        conn.commit()
        
        # Ghi log
        action_text = f"Xóa sách ID {book_id}: {book['title']} ({book['book_code']})"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Xóa đầu sách thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()


@library_bp.route('/api/library/books/<int:book_id>/approve', methods=['POST'])
@login_required()
def approve_book_proposal(book_id):
    curr_user = session.get('user')
    if not is_library_officer(curr_user):
        return jsonify({'error': 'Chỉ tài khoản thuvien mới có quyền phê duyệt đề xuất sách.'}), 403
        
    data = request.get_json() or {}
    action = data.get('action') # 'approve' or 'reject'
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        book = cursor.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            return jsonify({'error': 'Không tìm thấy đầu sách đề xuất.'}), 404
            
        if book['status'] != 'Chờ phê duyệt':
            return jsonify({'error': 'Đầu sách này đã được duyệt hoặc xử lý trước đó.'}), 400
            
        if action == 'approve':
            cursor.execute(
                "UPDATE books SET status = 'Đã duyệt', available_qty = total_qty WHERE id = ?",
                (book_id,)
            )
            conn.commit()
            log_access(curr_user['student_id'], curr_user['role'], f"Phê duyệt đề xuất sách mới ID {book_id} ({book['title']})", request.remote_addr)
            return jsonify({'message': 'Phê duyệt đề xuất sách mới thành công!'})
        elif action == 'reject':
            cursor.execute("DELETE FROM books WHERE id = ?", (book_id,))
            conn.commit()
            log_access(curr_user['student_id'], curr_user['role'], f"Từ chối đề xuất sách mới ID {book_id} ({book['title']})", request.remote_addr)
            return jsonify({'message': 'Đã từ chối và xóa đề xuất sách.'})
        else:
            return jsonify({'error': 'Hành động không hợp lệ.'}), 400
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()


# ─── 2. QUẢN LÝ MƯỢN TRẢ (BOOK LOANS) ───

@library_bp.route('/api/library/loans', methods=['GET'])
@login_required()
def get_loans():
    curr_user = session.get('user')
    
    conn = get_db_connection()
    try:
        sql = """
            SELECT l.*, b.book_code, b.title as book_title, b.security_level, b.shelf_location,
                   u.name as borrower_name, u.student_id as borrower_sid, u.class_name as borrower_class,
                   approver.name as approver_name
            FROM book_loans l
            JOIN books b ON l.book_id = b.id
            JOIN users u ON l.user_id = u.id
            LEFT JOIN users approver ON l.approving_officer_id = approver.id
        """
        params = []
        conditions = []
        
        # Phân quyền hiển thị danh sách yêu cầu mượn trả
        from routes.auth import is_admin_or_high_leader
        if is_library_officer(curr_user) or curr_user['role'] in ['admin', 'lecturer'] or is_admin_or_high_leader(curr_user):
            # Cán bộ thư viện, Admin, Giảng viên được xem toàn bộ
            pass
        else:
            # Học viên
            if is_platoon_leader(curr_user):
                # Cán bộ trung đội xem của mình và học viên cùng lớp
                conditions.append("(l.user_id = ? OR u.class_name = ?)")
                params.extend([curr_user['id'], curr_user.get('class_name', '')])
            else:
                # Học viên thường chỉ xem của chính mình
                conditions.append("l.user_id = ?")
                params.append(curr_user['id'])
                
        if conditions:
            sql += " WHERE " + " AND ".join(conditions)
            
        sql += " ORDER BY l.id DESC"
        
        rows = conn.execute(sql, params).fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()

@library_bp.route('/api/library/loans', methods=['POST'])
@login_required()
def create_loan():
    curr_user = session.get('user')
    data = request.get_json() or {}
    
    book_id = data.get('book_id')
    borrow_qty = data.get('borrow_qty', 1)
    request_borrow_date = data.get('request_borrow_date')
    request_return_date = data.get('request_return_date')
    borrowing_unit = data.get('borrowing_unit', '').strip()
    
    if not book_id or not request_borrow_date or not request_return_date:
        return jsonify({'error': 'Thiếu thông tin đăng ký mượn sách bắt buộc.'}), 400
        
    try:
        borrow_qty = int(borrow_qty)
        if borrow_qty <= 0:
            raise ValueError()
    except ValueError:
        return jsonify({'error': 'Số lượng mượn phải là số nguyên dương.'}), 400
        
    if not borrowing_unit:
        borrowing_unit = curr_user.get('class_name') or 'Cá nhân'
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Tìm thông tin sách
        book = cursor.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            return jsonify({'error': 'Không tìm thấy sách tương ứng.'}), 404
            
        # Kiểm tra phân quyền nghiệp vụ mượn sách Mật
        if book['security_level'] == 'Mật':
            if not (is_platoon_leader(curr_user) or curr_user.get('role') == 'lecturer'):
                return jsonify({'error': 'Tài liệu nghiệp vụ (Mật) chỉ cho phép Cán bộ trung đội và Giảng viên mượn.'}), 403
                
        # Kiểm tra tồn kho khả dụng
        if book['available_qty'] < borrow_qty:
            return jsonify({'error': f'Số lượng khả dụng trên kệ không đủ (Còn lại: {book["available_qty"]} cuốn).'}), 400
            
        # Tạo yêu cầu mượn
        cursor.execute(
            """
            INSERT INTO book_loans (book_id, user_id, borrow_qty, request_borrow_date, request_return_date, borrowing_unit, status)
            VALUES (?, ?, ?, ?, ?, ?, 'Chờ phê duyệt')
            """,
            (book_id, curr_user['id'], borrow_qty, request_borrow_date, request_return_date, borrowing_unit)
        )
        
        # Trừ số lượng khả dụng
        new_avail = book['available_qty'] - borrow_qty
        cursor.execute("UPDATE books SET available_qty = ? WHERE id = ?", (new_avail, book_id))
        
        conn.commit()
        
        # Ghi log
        action_text = f"Đăng ký mượn sách: {book['title']} - SL: {borrow_qty} - Trạng thái: Chờ phê duyệt"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Đăng ký mượn sách thành công! Vui lòng chờ Cán bộ thư viện phê duyệt.'}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@library_bp.route('/api/library/loans/<int:loan_id>', methods=['PUT'])
@login_required()
def process_loan(loan_id):
    curr_user = session.get('user')
    if not is_library_officer(curr_user):
        return jsonify({'error': 'Chỉ tài khoản thuvien mới có quyền phê duyệt hoặc cập nhật mượn trả.'}), 403
        
    data = request.get_json() or {}
    action = data.get('action') # 'approve_borrow', 'approve_return', 'reject'
    
    if not action or action not in ['approve_borrow', 'approve_return', 'reject']:
        return jsonify({'error': 'Hành động duyệt không hợp lệ.'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        loan = cursor.execute("SELECT * FROM book_loans WHERE id = ?", (loan_id,)).fetchone()
        if not loan:
            return jsonify({'error': 'Không tìm thấy yêu cầu mượn trả này.'}), 404
            
        book_id = loan['book_id']
        borrow_qty = loan['borrow_qty']
        old_status = loan['status']
        
        book = cursor.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            return jsonify({'error': 'Không tìm thấy sách liên quan.'}), 404
            
        if action == 'approve_borrow':
            if old_status != 'Chờ phê duyệt':
                return jsonify({'error': f'Không thể duyệt cho mượn yêu cầu ở trạng thái: {old_status}.'}), 400
                
            cursor.execute(
                "UPDATE book_loans SET status = 'Đã duyệt mượn', approving_officer_id = ? WHERE id = ?",
                (curr_user['id'], loan_id)
            )
            action_text = f"Phê duyệt cho mượn sách ID {loan_id} ({book['title']}) cho học viên ID {loan['user_id']}"
            
        elif action == 'approve_return':
            if old_status != 'Đã duyệt mượn':
                return jsonify({'error': f'Không thể xác nhận trả đối với yêu cầu ở trạng thái: {old_status}.'}), 400
                
            today_str = datetime.now().strftime('%Y-%m-%d')
            cursor.execute(
                "UPDATE book_loans SET status = 'Đã trả', actual_return_date = ? WHERE id = ?",
                (today_str, loan_id)
            )
            # Cộng trả lại kho khả dụng
            new_avail = book['available_qty'] + borrow_qty
            cursor.execute("UPDATE books SET available_qty = ? WHERE id = ?", (new_avail, book_id))
            
            action_text = f"Xác nhận trả sách ID {loan_id} ({book['title']}) của học viên ID {loan['user_id']}"
            
        elif action == 'reject':
            if old_status != 'Chờ phê duyệt':
                return jsonify({'error': f'Không thể từ chối yêu cầu ở trạng thái: {old_status}.'}), 400
                
            cursor.execute(
                "UPDATE book_loans SET status = 'Từ chối', approving_officer_id = ? WHERE id = ?",
                (curr_user['id'], loan_id)
            )
            # Cộng trả lại kho khả dụng
            new_avail = book['available_qty'] + borrow_qty
            cursor.execute("UPDATE books SET available_qty = ? WHERE id = ?", (new_avail, book_id))
            
            action_text = f"Từ chối yêu cầu mượn sách ID {loan_id} ({book['title']}) của học viên ID {loan['user_id']}"
            
        conn.commit()
        
        # Ghi log
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Xử lý yêu cầu mượn trả thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@library_bp.route('/api/library/loans/<int:loan_id>', methods=['DELETE'])
@login_required()
def delete_loan(loan_id):
    curr_user = session.get('user')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        loan = cursor.execute("SELECT * FROM book_loans WHERE id = ?", (loan_id,)).fetchone()
        if not loan:
            return jsonify({'error': 'Không tìm thấy yêu cầu mượn sách.'}), 404
            
        book_id = loan['book_id']
        borrow_qty = loan['borrow_qty']
        status = loan['status']
        
        # Phân quyền xóa:
        # - Chỉ tài khoản thuvien có quyền xóa bất kỳ phiếu mượn nào
        # - Người mượn chỉ được xóa/hủy khi trạng thái là 'Chờ phê duyệt'
        is_owner = loan['user_id'] == curr_user['id']
        is_officer = is_library_officer(curr_user)
        
        if not is_officer:
            if not is_owner:
                return jsonify({'error': 'Bạn không có quyền xóa yêu cầu này.'}), 403
            if status != 'Chờ phê duyệt':
                return jsonify({'error': 'Bạn chỉ có thể hủy yêu cầu khi trạng thái đang là Chờ phê duyệt.'}), 400
                
        # Nếu đang ở trạng thái 'Chờ phê duyệt' hoặc 'Đã duyệt mượn', khi xóa, trả lại số lượng cho kệ
        if status in ['Chờ phê duyệt', 'Đã duyệt mượn']:
            book = cursor.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
            if book:
                new_avail = book['available_qty'] + borrow_qty
                cursor.execute("UPDATE books SET available_qty = ? WHERE id = ?", (new_avail, book_id))
                
        cursor.execute("DELETE FROM book_loans WHERE id = ?", (loan_id,))
        conn.commit()
        
        # Ghi log
        action_text = f"Xóa phiếu mượn sách ID {loan_id} - Trạng thái lúc xóa: {status}"
        log_access(curr_user['student_id'], curr_user['role'], action_text, request.remote_addr)
        
        return jsonify({'message': 'Xóa/Hủy phiếu mượn sách thành công!'})
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()
