import os
from datetime import datetime, timedelta
import openpyxl
from flask import Blueprint, jsonify, request, current_app
from routes.auth import login_required

schedule_bp = Blueprint('schedule', __name__)

# Cache cho dữ liệu thời khóa biểu
_schedule_cache = {
    "data": None,
    "last_mtime": 0
}

def _parse_lichhoc_file():
    filepath = os.path.join(current_app.root_path, 'data', 'lichhoc.xlsx')
    if not os.path.exists(filepath):
        return {"error": "Không tìm thấy file lichhoc.xlsx", "classes": [], "events": []}
        
    try:
        mtime = os.path.getmtime(filepath)
    except Exception:
        mtime = 0
        
    # Nếu cache hợp lệ thì trả về luôn
    if _schedule_cache["data"] is not None and _schedule_cache["last_mtime"] == mtime:
        return _schedule_cache["data"]
        
    try:
        wb = openpyxl.load_workbook(filepath, data_only=True)
        all_events = []
        unique_classes = set()
        
        for sheetname in wb.sheetnames:
            if sheetname.strip().lower() != 'lịch tổng thể':
                continue
            sheet = wb[sheetname]
            rows = list(sheet.iter_rows(values_only=True))
            
            # Tìm dòng tiêu đề
            header_idx = -1
            for idx, row in enumerate(rows):
                if any(cell and str(cell).strip().upper() == 'LỚP HỌC' for cell in row):
                    header_idx = idx
                    break
                    
            if header_idx == -1:
                header_idx = 6 # Fallback về dòng 7 (index 6)
                
            if header_idx >= len(rows):
                continue
                
            header = [str(c).strip().upper() if c is not None else "" for c in rows[header_idx]]
            
            def get_col(name):
                try:
                    return header.index(name)
                except ValueError:
                    return -1
                    
            col_class = get_col('LỚP HỌC')
            col_subject = get_col('HỌC PHẦN')
            col_time = get_col('THỜI GIAN')
            col_weekday = get_col('THỬ')
            col_session = get_col('BUỔI HỌC')
            col_periods = get_col('SỐ TIẾT')
            col_details = get_col('PHÂN KHÂU')
            col_lecturer = get_col('GIẢNG VIÊN')
            col_dept = get_col('ĐƠN VỊ GIẢNG DẠY')
            col_room = get_col('HỘI TRƯỜNG')
            col_campus = get_col('CƠ SỞ')
            
            current_class = None
            current_date = None
            
            # Duyệt các dòng dữ liệu
            for r_idx in range(header_idx + 1, len(rows)):
                row = rows[r_idx]
                if not row or len(row) <= max(col_class, col_time):
                    continue
                    
                class_name = row[col_class]
                if class_name is None:
                    continue
                    
                class_name_clean = str(class_name).strip()
                
                # Reset current date if class changes
                if class_name_clean != current_class:
                    current_class = class_name_clean
                    current_date = None
                    
                # Xử lý Ngày (THỜI GIAN)
                dt_val = row[col_time]
                if dt_val is not None:
                    if isinstance(dt_val, datetime):
                        current_date = dt_val.strftime("%Y-%m-%d")
                    else:
                        val_str = str(dt_val).strip()
                        if len(val_str) >= 10:
                            current_date = val_str[:10]
                
                # Bỏ qua nếu chưa có ngày hợp lệ
                if not current_date:
                    continue
                    
                subject = str(row[col_subject]).strip() if col_subject != -1 and row[col_subject] is not None else ""
                # Chỉ lấy các chữ in hoa, dấu chấm và dấu gạch ngang (ví dụ: VB.NN-TH)
                subject = "".join([c for c in subject if c.isupper() or c in ['.', '-']])
                lecturer = str(row[col_lecturer]).strip() if col_lecturer != -1 and row[col_lecturer] is not None else ""
                details = str(row[col_details]).strip() if col_details != -1 and row[col_details] is not None else ""
                room = str(row[col_room]).strip() if col_room != -1 and row[col_room] is not None else ""
                
                # Bỏ qua các buổi nghỉ trống hoàn toàn
                if not subject and not lecturer and not details and not room:
                    continue
                    
                unique_classes.add(class_name_clean)
                
                event = {
                    "class_name": class_name_clean,
                    "subject": subject,
                    "date": current_date,
                    "weekday": str(row[col_weekday]).strip() if col_weekday != -1 and row[col_weekday] is not None else "",
                    "session": str(row[col_session]).strip() if col_session != -1 and row[col_session] is not None else "",
                    "periods": int(row[col_periods]) if col_periods != -1 and row[col_periods] is not None and str(row[col_periods]).isdigit() else 0,
                    "details": details,
                    "lecturer": lecturer,
                    "department": str(row[col_dept]).strip() if col_dept != -1 and row[col_dept] is not None else "",
                    "room": room,
                    "campus": str(row[col_campus]).strip() if col_campus != -1 and row[col_campus] is not None else "",
                    "sheet": sheetname
                }
                all_events.append(event)
                
        # Gom nhóm và chuẩn hóa học phần theo tuần cho từng lớp
        def get_monday_str(date_str):
            try:
                dt = datetime.strptime(date_str, "%Y-%m-%d").date()
                monday = dt - timedelta(days=dt.weekday())
                return monday.strftime("%Y-%m-%d")
            except Exception:
                return None
        
        # Nhóm các sự kiện theo (class_name, monday_date)
        groups = {}
        for evt in all_events:
            cls = evt["class_name"]
            m_str = get_monday_str(evt["date"])
            if not m_str:
                continue
            key = (cls, m_str)
            if key not in groups:
                groups[key] = []
            groups[key].append(evt)
            
        # Chuẩn hóa học phần trong mỗi nhóm tuần của mỗi lớp
        for key, group_events in groups.items():
            subjects = [e["subject"] for e in group_events if e["subject"]]
            unique_subjects = set(subjects)
            if len(unique_subjects) == 1:
                single_subject = list(unique_subjects)[0]
                for e in group_events:
                    e["subject"] = single_subject
                
        result = {
            "classes": sorted(list(unique_classes)),
            "events": all_events
        }
        
        _schedule_cache["data"] = result
        _schedule_cache["last_mtime"] = mtime
        return result
        
    except Exception as e:
        print("Lỗi phân tích thời khóa biểu:", e)
        return {"error": f"Lỗi đọc file Excel: {str(e)}", "classes": [], "events": []}

@schedule_bp.route('/api/schedule', methods=['GET'])
@login_required()
def get_schedule():
    data = _parse_lichhoc_file()
    if "error" in data:
        return jsonify(data), 500
    return jsonify(data)

@schedule_bp.route('/api/schedule/upload', methods=['POST'])
@login_required(roles=['admin'])
def upload_schedule_file():
    if 'file' not in request.files:
        return jsonify({'error': 'Không tìm thấy file tải lên'}), 400
        
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'Tên file trống'}), 400
        
    if not file.filename.endswith('.xlsx'):
        return jsonify({'error': 'Định dạng file không hợp lệ. Chỉ hỗ trợ tệp Excel (.xlsx)'}), 400
        
    try:
        filepath = os.path.join(current_app.root_path, 'data', 'lichhoc.xlsx')
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        file.save(filepath)
        
        # Reset cache
        global _schedule_cache
        _schedule_cache["data"] = None
        _schedule_cache["last_mtime"] = 0
        
        return jsonify({'message': 'Cập nhật tệp thời khóa biểu thành công!'})
    except Exception as e:
        return jsonify({'error': f'Lỗi lưu file: {str(e)}'}), 500
