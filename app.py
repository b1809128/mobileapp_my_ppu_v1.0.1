"""
app.py — Entry point của ứng dụng my_ppu (Flask)
"""

import os
from flask import Flask, render_template, request

from config import SECRET_KEY, UPLOAD_FOLDER, HOST, PORT, DEBUG
from core.database import init_db

# Đăng ký các blueprints từ routes
from routes import (
    schedule_bp, users_bp, courses_bp, activities_bp, 
    awards_bp, auth_bp, admin_bp, exams_bp, lecturer_bp, duty_gate_bp, library_bp
)

app = Flask(__name__, template_folder='templates', static_folder='static')
app.secret_key = SECRET_KEY

# Cấu hình thư mục tải lên hình ảnh
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Khởi tạo cơ sở dữ liệu khi bắt đầu ứng dụng
init_db()

# Đăng ký Blueprints
app.register_blueprint(schedule_bp)
app.register_blueprint(users_bp)
app.register_blueprint(courses_bp)
app.register_blueprint(activities_bp)
app.register_blueprint(awards_bp)
app.register_blueprint(auth_bp)
app.register_blueprint(admin_bp)
app.register_blueprint(exams_bp)
app.register_blueprint(lecturer_bp)
app.register_blueprint(duty_gate_bp)
app.register_blueprint(library_bp)


@app.after_request
def add_no_cache_headers(response):
    """Ngăn trình duyệt cache HTML, JS, CSS trong môi trường dev"""
    if DEBUG and not request.path.startswith('/static/image') and not request.path.startswith('/static/uploads'):
        response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        response.headers['Pragma'] = 'no-cache'
        response.headers['Expires'] = '0'
    return response


@app.route('/')
def index():
    """Trang chủ — render SPA index.html"""
    return render_template('index.html')


@app.route('/manifest.json')
def serve_manifest():
    response = app.send_static_file('manifest.json')
    response.headers['Content-Type'] = 'application/json'
    return response


@app.route('/sw.js')
def serve_sw():
    response = app.send_static_file('js/sw.js')
    response.headers['Content-Type'] = 'application/javascript'
    return response


@app.route('/favicon.ico')
def favicon():
    return app.send_static_file('image/t05.png')


if __name__ == '__main__':
    # Chạy trên 0.0.0.0 để lắng nghe trong mạng nội bộ (LAN)
    app.run(host=HOST, port=PORT, debug=DEBUG)
