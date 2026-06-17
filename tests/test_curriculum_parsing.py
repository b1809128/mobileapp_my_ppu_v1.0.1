#!/usr/bin/env python3
"""
Test script to verify Excel curriculum parsing logic
"""

import os
import sys
import openpyxl

# Add project to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def test_parse_excel(filename):
    """Test parsing Excel file"""
    file_path = os.path.join('data', filename)
    
    if not os.path.exists(file_path):
        print(f"❌ File not found: {file_path}")
        return False
    
    print(f"\n{'='*60}")
    print(f"Testing: {filename}")
    print(f"{'='*60}")
    
    try:
        wb = openpyxl.load_workbook(file_path, data_only=True)
        ws = wb.active
        
        courses = []
        current_semester = 'I'
        
        for row_idx, row in enumerate(ws.iter_rows(values_only=True)):
            # Bỏ qua dòng rỗng
            if not any(row):
                continue
            
            # Bỏ qua header
            if row[3] == 'Tên học phần':
                print(f"Row {row_idx}: Header -> skip")
                continue
            
            # Cập nhật semester
            if row[1] and isinstance(row[1], str):
                old_sem = current_semester
                current_semester = str(row[1]).strip()
                if old_sem != current_semester:
                    print(f"Row {row_idx}: Update semester {old_sem} -> {current_semester}")
            
            # Bỏ qua nếu không có code
            code = row[4]
            if not code or code == 'Mã học phần':
                if row[3]:
                    print(f"Row {row_idx}: '{row[3][:30]}...' -> skip (no code)")
                continue
            
            # Parse course
            try:
                credits_val = int(row[5]) if row[5] else 0
                hours_val = int(row[6]) if row[6] else 0
                dept = str(row[7]).strip() if row[7] else 'Khác'
                
                course = {
                    'code': str(code).strip(),
                    'name': str(row[3]).strip(),
                    'credits': credits_val,
                    'hours': hours_val,
                    'department': dept,
                    'semester': current_semester
                }
                courses.append(course)
                print(f"Row {row_idx}: {code} - {row[3][:40]}... ({current_semester})")
            except Exception as parse_err:
                print(f"Row {row_idx}: ERROR - {parse_err}")
                continue
        
        print(f"\n✅ Total courses parsed: {len(courses)}")
        
        # Group by semester
        by_sem = {}
        for c in courses:
            sem = c['semester']
            if sem not in by_sem:
                by_sem[sem] = []
            by_sem[sem].append(c)
        
        for sem in sorted(by_sem.keys()):
            print(f"   Semester {sem}: {len(by_sem[sem])} courses")
        
        return len(courses) > 0
        
    except Exception as e:
        print(f"❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    # Test all .xlsx files
    files = ['khht_dths.xlsx', 'khht_qlhc.xlsx']
    
    results = {}
    for f in files:
        results[f] = test_parse_excel(f)
    
    print(f"\n{'='*60}")
    print("SUMMARY")
    print(f"{'='*60}")
    for f, ok in results.items():
        status = "✅ PASS" if ok else "❌ FAIL"
        print(f"{f}: {status}")
