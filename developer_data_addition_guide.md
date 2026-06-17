# Hướng dẫn Từng bước Thêm Cấu trúc Dữ liệu / Tính năng Mới (Dành cho Lập trình viên)

Tài liệu này hướng dẫn chi tiết quy trình mở rộng hệ thống **my_ppu** bằng cách thêm một bảng cơ sở dữ liệu (CSDL) mới, xây dựng các API Backend, thiết kế giao diện Frontend SPA và cấu hình đóng gói ứng dụng.

---

## QUY TRÌNH PHÁT TRIỂN 8 BƯỚC

```mermaid
flowchart TD
    Step1["Bước 1: Khai báo Schema CSDL<br/>(core/database.py)"]
    Step2["Bước 2: Viết Seeding Dữ liệu mẫu<br/>(core/seed.py)"]
    Step3["Bước 3: Tạo REST API Routes<br/>(routes/new_feature.py)"]
    Step4["Bước 4: Đăng ký Blueprints<br/>(routes/__init__.py & app.py)"]
    Step5["Bước 5: Tạo Giao diện UI Screens/Modals<br/>(templates/)"]
    Step6["Bước 6: Khai báo API Client-side<br/>(static/js/api.js)"]
    Step7["Bước 7: Viết Client-side Module Logic<br/>(static/js/modules/)"]
    Step8["Bước 8: Cấu hình Đóng gói Ứng dụng<br/>(MyPPU.spec)"]

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Step6 --> Step7 --> Step8
```

---

### Bước 1: Khai báo Schema & Migration CSDL (`core/database.py`)

Hệ thống sử dụng SQLite làm hệ quản trị cơ sở dữ liệu chính. Khi thêm một bảng dữ liệu hoặc cột mới, cần cập nhật tệp [core/database.py](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/core/database.py).

#### A. Tạo bảng mới:
Thêm câu lệnh `CREATE TABLE IF NOT EXISTS` bên trong hàm `_create_tables(cursor)`:
```python
def _create_tables(cursor: sqlite3.Cursor) -> None:
    # ... Các bảng cũ ...

    # Bảng mới (Ví dụ: guard_schedules)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS guard_schedules (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            class_name   TEXT    NOT NULL,
            user_id      INTEGER NOT NULL,
            duty_date    TEXT    NOT NULL,
            shift        TEXT    NOT NULL,
            location     TEXT    NOT NULL,
            status       TEXT    DEFAULT 'Chờ phê duyệt',
            created_by   INTEGER NOT NULL,
            created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')
```
*Lưu ý:* Luôn cấu hình khóa ngoại `FOREIGN KEY (...) REFERENCES ... ON DELETE CASCADE` để hệ thống tự giải phóng dữ liệu liên quan khi tài khoản cha bị xóa.

#### B. Migration (Thêm cột cho bảng cũ):
Nếu cần thêm cột vào một bảng đã tồn tại (để tương thích ngược với các file database cũ của người dùng mà không cần xóa đi tạo lại), hãy viết code nâng cấp trong hàm `_run_migrations(cursor)`:
```python
def _run_migrations(cursor: sqlite3.Cursor) -> None:
    # Migration: thêm cột curriculum_file vào bảng classes
    try:
        cursor.execute('ALTER TABLE classes ADD COLUMN curriculum_file TEXT DEFAULT NULL')
    except sqlite3.OperationalError:
        pass  # Cột đã tồn tại từ trước
```

---

### Bước 2: Nạp Dữ liệu Mẫu / Khởi tạo mặc định (`core/seed.py`)

Nếu tính năng mới cần dữ liệu mẫu khởi tạo lúc chạy hệ thống lần đầu, hãy cập nhật [core/seed.py](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/core/seed.py):
1. Viết một hàm chèn dữ liệu mẫu nếu bảng đó rỗng.
2. Gọi hàm đó bên trong hàm tổng thể `seed_all(cursor)`.

*Ví dụ:*
```python
def seed_duty_gate_data(cursor: sqlite3.Cursor) -> None:
    # Kiểm tra xem bảng có dữ liệu chưa
    cursor.execute("SELECT COUNT(*) FROM guard_schedules")
    if cursor.fetchone()[0] == 0:
        # Thực hiện INSERT các bản ghi mẫu
        cursor.execute("""
            INSERT INTO guard_schedules (class_name, user_id, duty_date, shift, location, status, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, ('D5S-VB2A-ĐTHS1', 3, '2026-06-16', 'Ca 1 (11h00 - 13h00)', 'Cổng số 1', 'Đã duyệt', 1))

def seed_all(cursor: sqlite3.Cursor) -> None:
    # ... các hàm seed cũ ...
    seed_duty_gate_data(cursor)
```

---

### Bước 3: Tạo REST API Routes (`routes/`)

Tạo một tệp định tuyến Python mới trong thư mục `routes/` (Ví dụ: `routes/duty_gate.py`) để viết các endpoints xử lý yêu cầu HTTP.

1. Sử dụng Blueprint của Flask.
2. Sử dụng kết nối CSDL qua hàm `get_db_connection()`.
3. Kiểm tra đăng nhập và phân quyền bằng decorator `@login_required()`.

*Ví dụ cấu trúc file route:*
```python
from flask import Blueprint, jsonify, request, session
from core.database import get_db_connection
from routes.auth import login_required, log_access

duty_gate_bp = Blueprint('duty_gate', __name__)

@duty_gate_bp.route('/api/duty/schedules', methods=['GET'])
@login_required() # Chỉ cho phép người dùng đã đăng nhập gọi API
def get_guard_schedules():
    curr_user = session.get('user')
    conn = get_db_connection()
    try:
        # Logic truy vấn SQLite
        rows = conn.execute("SELECT * FROM guard_schedules").fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()
```

---

### Bước 4: Đăng ký định tuyến (`routes/__init__.py` & `app.py`)

Để Flask nhận diện và nạp các endpoints mới, ta thực hiện đăng ký ở cả file cấu trúc và file chạy chính:

#### A. Khai báo Blueprint trong [routes/__init__.py](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/routes/__init__.py):
```python
from .schedule import schedule_bp
from .duty_gate import duty_gate_bp  # Import blueprint mới

__all__ = [
    'schedule_bp',
    'duty_gate_bp'  # Phơi bày blueprint mới
]
```

#### B. Đăng ký Blueprint trong [app.py](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/app.py):
```python
from routes import schedule_bp, users_bp, duty_gate_bp # Import từ package routes

# Đăng ký Blueprints vào Flask app
app.register_blueprint(schedule_bp)
app.register_blueprint(duty_gate_bp)
```

---

### Bước 5: Tạo Giao diện SPA Screens/Modals (`templates/`)

Ứng dụng chạy theo cơ chế SPA (Single Page Application). Việc thêm màn hình và modal được chia nhỏ vào các phần giao diện con (partials):

#### A. Tạo màn hình mới:
Tạo tệp HTML màn hình trong thư mục `templates/partials/screens/` (Ví dụ: `duty_gate.html`). Cấu trúc gồm một thẻ div bọc ngoài có class `screen` và thuộc tính ID duy nhất:
```html
<div id="duty-gate-screen" class="screen">
    <h2>🛡️ PHÂN HỆ LỊCH TRỰC GÁC & RA VÀO CỔNG</h2>
    <!-- Bảng biểu và các nút tương tác -->
</div>
```

#### B. Tải màn hình vào trang chính [templates/index.html](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/templates/index.html):
```html
    {# ── CÁC MÀN HÌNH CHÍNH ── #}
    {% include 'partials/screens/welcome.html' %}
    {% include 'partials/screens/duty_gate.html' %} {# Thêm vào đây #}
```

#### C. Bổ sung Modal tương tác (nếu có):
Nếu cần hiển thị hộp thoại pop-up để điền form (thêm/sửa dữ liệu), hãy viết modal đó vào [templates/partials/modals/modals_all.html](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/templates/partials/modals/modals_all.html):
```html
<!-- Modal Thêm Lịch Trực Gác -->
<div id="modal-add-duty" class="modal">
    <div class="modal-content">
        <span class="btn-close-modal">&times;</span>
        <h3 id="modal-duty-title">Xếp Lịch Trực Gác</h3>
        <form id="form-add-duty">
            <!-- Form inputs -->
        </form>
    </div>
</div>
```

---

### Bước 6: Khai báo API Client-side (`static/js/api.js`)

Cập nhật thư viện AJAX gọi API lên Backend tại [static/js/api.js](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/static/js/api.js). Thêm các hàm fetch dữ liệu vào đối tượng toàn cục `API`:

```javascript
const API = {
    // ... Các hàm gọi API cũ ...

    async getGuardSchedules(date = '', className = '') {
        try {
            const url = `${API_BASE}/duty/schedules?date=${encodeURIComponent(date)}&class_name=${encodeURIComponent(className)}`;
            const response = await fetch(url);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể lấy lịch trực gác');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },
};
```

---

### Bước 7: Viết Client-side Module Logic (`static/js/modules/`)

Để quản lý trạng thái, cập nhật dữ liệu DOM và lắng nghe sự kiện (Event Listener), hãy tạo một module JS riêng biệt:

1. Tạo file JavaScript mới trong `static/js/modules/` (Ví dụ: `static/js/modules/duty_gate.js`).
2. Viết hàm thiết lập sự kiện như `setupDutyGateEventListeners()` để gắn sự kiện click cho các nút và submit cho form.
3. Viết hàm render dữ liệu ra bảng từ kết quả gọi API.
4. Đăng ký module JS mới vào [templates/partials/_scripts.html](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/templates/partials/_scripts.html):
   ```html
       <script src="/static/js/modules/duty_gate.js?v=1"></script>
   ```
5. Liên kết sự kiện chuyển hướng trang trong [static/js/app.js](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/static/js/app.js) để khi nhấn menu điều hướng hoặc card Trang chủ, hàm hiển thị màn hình `showScreen('duty-gate-screen')` được gọi, đồng thời kích hoạt các hàm tải dữ liệu ban đầu.

---

### Bước 8: Cấu hình Đóng gói Ứng dụng (`MyPPU.spec`)

Do ứng dụng được đóng gói thành phần mềm chạy offline độc lập bằng **PyInstaller**, ta cần cập nhật tệp [MyPPU.spec](file:///Users/quochuy/QH_Code/PPU_SYSTEM/mobileapp_my_ppu_v1.0.1/MyPPU.spec) để trình biên dịch đóng gói đầy đủ:

1. Thêm tên các Blueprint Python mới vào mảng `hiddenimports` để PyInstaller theo dõi được các import động của Flask:
   ```python
   a = Analysis(
       ['desktop_app.py'],
       pathex=[],
       binaries=[],
       datas=[('templates', 'templates'), ('static', 'static'), ('data', 'data')],
       hiddenimports=['routes.duty_gate', 'routes.lecturer'], # Thêm module mới vào đây
       # ...
   )
   ```
2. Thực hiện lệnh build đóng gói (yêu cầu cài đặt môi trường ảo `.venv` đầy đủ thư viện `pyinstaller`, `pywebview`, `pandas`, `openpyxl`):
   ```bash
   pyinstaller MyPPU.spec --clean
   ```

---
*Cẩm nang hỗ trợ phát triển hệ thống my_ppu - 2026*
