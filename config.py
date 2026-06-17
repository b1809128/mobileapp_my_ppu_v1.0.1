"""
config.py — Cấu hình tập trung cho ứng dụng my_ppu
Tất cả hằng số và cấu hình đều được định nghĩa tại đây.
"""

import os

# --- Đường dẫn cơ sở ---
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')

# --- Cơ sở dữ liệu ---
DATABASE_PATH = os.path.join(DATA_DIR, 'database.db')

# --- Bảo mật ---
SECRET_KEY = 'my_ppu_secret_key_for_sessions_offline_lan'

# --- Upload ---
UPLOAD_FOLDER = os.path.join(BASE_DIR, 'static', 'uploads')
ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

# --- Ứng dụng ---
HOST = '0.0.0.0'
PORT = 5003
DEBUG = True

# --- Kế hoạch học tập mặc định ---
DEFAULT_CURRICULUM = {
    'ĐTHS': 'khht_dths.xlsx',
    'DTHS': 'khht_dths.xlsx',
    'QLHC': 'khht_qlhc.xlsx',
}
