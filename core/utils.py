"""
core/utils.py — Hàm tiện ích dùng chung
"""

from config import ALLOWED_IMAGE_EXTENSIONS


def allowed_file(filename: str) -> bool:
    """Kiểm tra xem file có phần mở rộng hình ảnh hợp lệ hay không."""
    return (
        '.' in filename
        and filename.rsplit('.', 1)[1].lower() in ALLOWED_IMAGE_EXTENSIONS
    )


def calculate_grades(midterm, exam, final_direct=None):
    """
    Tính điểm cuối kỳ và quy đổi sang hệ chữ / hệ 4.

    Args:
        midterm: Điểm giữa kỳ
        exam: Điểm thi
        final_direct: Điểm tổng kết trực tiếp (nếu có, bỏ qua midterm/exam)

    Returns:
        Tuple (final_grade, grade_four, grade_letter) hoặc (None, None, None) nếu thiếu dữ liệu
    """
    if final_direct is not None:
        final_grade = round(float(final_direct), 1)
    elif midterm is not None and exam is not None:
        final_grade = round(float(midterm) * 0.3 + float(exam) * 0.7, 1)
    else:
        return None, None, None

    # Quy đổi sang hệ chữ và hệ 4
    if final_grade >= 9.0:
        grade_letter, grade_four = 'A', 4.0
    elif final_grade >= 8.5:
        grade_letter, grade_four = 'B+', 3.5
    elif final_grade >= 7.0:
        grade_letter, grade_four = 'B', 3.0
    elif final_grade >= 6.5:
        grade_letter, grade_four = 'C+', 2.5
    elif final_grade >= 5.5:
        grade_letter, grade_four = 'C', 2.0
    elif final_grade >= 5.0:
        grade_letter, grade_four = 'D+', 1.5
    elif final_grade >= 4.0:
        grade_letter, grade_four = 'D', 1.0
    else:
        grade_letter, grade_four = 'F', 0.0

    return final_grade, grade_four, grade_letter
