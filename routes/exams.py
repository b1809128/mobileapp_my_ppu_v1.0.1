import os
import pandas as pd
import openpyxl
from flask import Blueprint, jsonify, request, current_app, session
from werkzeug.utils import secure_filename
from routes.auth import login_required

exams_bp = Blueprint('exams_bp', __name__)

def get_exams_file_path():
    return os.path.join(current_app.root_path, 'data', 'lichthi.xlsx')

def find_header_row(df):
    """Finds the index of the header row in the DataFrame."""
    for idx, row in df.iterrows():
        # Check if any cell in the row contains "LỚP HỌC"
        for cell in row.values:
            if pd.notna(cell) and str(cell).strip().upper() == "LỚP HỌC":
                return idx
    return -1

def read_exams_data():
    """Reads exam schedules from the Excel file and returns a list of dicts."""
    file_path = get_exams_file_path()
    if not os.path.exists(file_path):
        return []
        
    try:
        # Read without header first to find where the actual table starts
        df_raw = pd.read_excel(file_path, header=None)
        header_idx = find_header_row(df_raw)
        
        if header_idx == -1:
            return []
            
        # Read again with the correct header
        df = pd.read_excel(file_path, header=header_idx)
        
        # Clean up column names
        import re
        df.columns = [re.sub(r'\s+', ' ', str(c)).strip() for c in df.columns]
        
        exams = []
        for idx, row in df.iterrows():
            # Skip empty rows or rows without class name
            if pd.isna(row.get('LỚP HỌC')) or str(row.get('LỚP HỌC')).strip() == '':
                continue
                
            exam = {
                'row_index': idx + header_idx + 2, # 1-based index in Excel (header is header_idx + 1)
                'class_name': str(row.get('LỚP HỌC', '')).strip(),
                'students_count': str(row.get('SL HV', '')).strip(),
                'course_name': str(row.get('TÊN HỌC PHẦN', '')).strip(),
                'course_code': str(row.get('MÃ HỌC PHẦN', '')).strip(),
                'credits': str(row.get('SỐ TÍN CHỈ', '')).strip(),
                'exam_date': str(row.get('NGÀY THI', '')).strip(),
                'exam_session': str(row.get('BUỔI THI', '')).strip(),
                'exam_time': str(row.get('CA THI', '')).strip() if pd.notna(row.get('CA THI')) else '',
                'location': str(row.get('CƠ SỞ THI', '')).strip() if pd.notna(row.get('CƠ SỞ THI')) else '',
                'notes': str(row.get('GHI CHÚ', '')).strip() if pd.notna(row.get('GHI CHÚ')) else ''
            }
            # Clean 'nan' strings
            for k, v in exam.items():
                if str(v).lower() == 'nan':
                    exam[k] = ''
            
            exams.append(exam)
            
        return exams
    except Exception as e:
        print(f"Error reading exams: {e}")
        return []

@exams_bp.route('/api/exams', methods=['GET'])
@login_required()
def get_exams():
    """Get exam schedules, optionally filtered by class_name"""
    try:
        exams = read_exams_data()
        class_name = request.args.get('class_name', '').strip()
        
        if class_name:
            exams = [e for e in exams if class_name.lower() in e['class_name'].lower()]
            
        return jsonify(exams)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@exams_bp.route('/api/exams/upload', methods=['POST'])
@login_required(roles=['admin'])
def upload_exams():
    """Upload a new lichthi.xlsx file"""
    if 'file' not in request.files:
        return jsonify({'error': 'Không tìm thấy file'}), 400
        
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'Chưa chọn file'}), 400
        
    if not file.filename.endswith('.xlsx'):
        return jsonify({'error': 'Chỉ chấp nhận định dạng .xlsx'}), 400
        
    try:
        file_path = get_exams_file_path()
        file.save(file_path)
        return jsonify({'message': 'Tải lên danh sách lịch thi thành công!'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def get_col_letter_by_header(ws, header_name, header_row=9):
    """Find column letter by header name"""
    for cell in ws[header_row]:
        val = str(cell.value).replace('\n', ' ').strip() if cell.value else ''
        if header_name.upper() in val.upper():
            return cell.column_letter
    return None

@exams_bp.route('/api/exams/<int:row_index>', methods=['PUT'])
@login_required(roles=['admin'])
def update_exam(row_index):
    """Update a specific row in the excel file"""
    data = request.get_json()
    file_path = get_exams_file_path()
    
    if not os.path.exists(file_path):
        return jsonify({'error': 'Không tìm thấy file lịch thi'}), 404
        
    try:
        wb = openpyxl.load_workbook(file_path)
        ws = wb.active
        
        # We need to find the header row first
        header_row = 1
        for row in range(1, 20):
            has_lop_hoc = False
            for col in range(1, 20):
                cell_val = str(ws.cell(row=row, column=col).value or '').replace('\n', ' ').strip()
                if "LỚP HỌC" in cell_val.upper():
                    has_lop_hoc = True
                    break
            if has_lop_hoc:
                header_row = row
                break
                
        # Map our JSON fields to Excel headers
        field_mapping = {
            'class_name': 'LỚP HỌC',
            'students_count': 'SL HV',
            'course_name': 'TÊN HỌC PHẦN',
            'course_code': 'MÃ HỌC PHẦN',
            'credits': 'SỐ TÍN CHỈ',
            'exam_date': 'NGÀY THI',
            'exam_session': 'BUỔI THI',
            'exam_time': 'CA THI',
            'location': 'CƠ SỞ THI',
            'notes': 'GHI CHÚ'
        }
        
        # Update the row
        for field, header in field_mapping.items():
            if field in data:
                col_letter = get_col_letter_by_header(ws, header, header_row)
                if col_letter:
                    ws[f'{col_letter}{row_index}'] = data[field]
                    
        wb.save(file_path)
        return jsonify({'message': 'Cập nhật thành công!'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@exams_bp.route('/api/exams/<int:row_index>', methods=['DELETE'])
@login_required(roles=['admin'])
def delete_exam(row_index):
    """Delete a specific row in the excel file"""
    file_path = get_exams_file_path()
    
    if not os.path.exists(file_path):
        return jsonify({'error': 'Không tìm thấy file lịch thi'}), 404
        
    try:
        wb = openpyxl.load_workbook(file_path)
        ws = wb.active
        ws.delete_rows(row_index, 1)
        wb.save(file_path)
        return jsonify({'message': 'Xoá lịch thi thành công!'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@exams_bp.route('/api/exams', methods=['POST'])
@login_required(roles=['admin'])
def add_exam():
    """Add a new row to the excel file"""
    data = request.get_json()
    file_path = get_exams_file_path()
    
    if not os.path.exists(file_path):
        return jsonify({'error': 'Không tìm thấy file lịch thi'}), 404
        
    try:
        wb = openpyxl.load_workbook(file_path)
        ws = wb.active
        
        # Find header row
        header_row = 1
        for row in range(1, 20):
            has_lop_hoc = False
            for col in range(1, 20):
                cell_val = str(ws.cell(row=row, column=col).value or '').replace('\n', ' ').strip()
                if "LỚP HỌC" in cell_val.upper():
                    has_lop_hoc = True
                    break
            if has_lop_hoc:
                header_row = row
                break
                
        field_mapping = {
            'class_name': 'LỚP HỌC',
            'students_count': 'SL HV',
            'course_name': 'TÊN HỌC PHẦN',
            'course_code': 'MÃ HỌC PHẦN',
            'credits': 'SỐ TÍN CHỈ',
            'exam_date': 'NGÀY THI',
            'exam_session': 'BUỔI THI',
            'exam_time': 'CA THI',
            'location': 'CƠ SỞ THI',
            'notes': 'GHI CHÚ'
        }
        
        # Find the last row with data
        max_row = ws.max_row
        new_row = max_row + 1
        
        # Write TT if possible
        tt_col = get_col_letter_by_header(ws, 'TT', header_row)
        if tt_col:
            # try to find max TT
            max_tt = 0
            for r in range(header_row + 1, max_row + 1):
                val = ws[f'{tt_col}{r}'].value
                if val and str(val).isdigit():
                    max_tt = max(max_tt, int(val))
            ws[f'{tt_col}{new_row}'] = max_tt + 1
            
        for field, header in field_mapping.items():
            if field in data:
                col_letter = get_col_letter_by_header(ws, header, header_row)
                if col_letter:
                    ws[f'{col_letter}{new_row}'] = data[field]
                    
        wb.save(file_path)
        return jsonify({'message': 'Thêm lịch thi thành công!'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
