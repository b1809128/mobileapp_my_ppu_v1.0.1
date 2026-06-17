# Kiến trúc Kỹ thuật Hệ thống my_ppu

Tài liệu này mô tả chi tiết kiến trúc hệ thống, sơ đồ mạng, thiết kế cơ sở dữ liệu SQLite đầy đủ, các quy tắc nghiệp vụ tính điểm tín chỉ, danh sách API RESTful và cơ chế vận hành của ứng dụng **my_ppu**.

---

## 1. Tổng quan Hệ thống

Dự án **my_ppu** được xây dựng nhằm hỗ trợ quản lý học tập cá nhân, theo dõi tiến độ tích lũy 84 tín chỉ và lập kế hoạch đạt điểm số/GPA mục tiêu cho học viên Trường Đại học Cảnh sát Nhân dân (PPU). Hệ thống hoạt động offline hoàn toàn để bảo đảm tính bảo mật dữ liệu, cho phép một máy chủ LAN phục vụ nhiều máy trạm trong đơn vị qua trình duyệt web.

---

## 2. Kiến trúc Mạng Nội bộ (LAN)

Mô hình triển khai offline trong mạng nội bộ giúp bảo mật thông tin tối đa trong môi trường lực lượng vũ trang:

```mermaid
graph TD
    subgraph Mạng LAN Nội bộ đơn vị / phòng
        Host["Máy chủ trung tâm (Host PC)<br/>Chạy Python Flask & SQLite<br/>IP LAN: 172.20.10.6:5006"]
        
        Client1["Học viên A (PC/Laptop)<br/>Trình duyệt Web"]
        Client2["Học viên B (Smartphone)<br/>Trình duyệt Web"]
        Client3["Giảng viên / Admin (PC)<br/>Trình duyệt Web"]
        
        Client1 -- "HTTP Request (SPA / API)" --> Host
        Client2 -- "HTTP Request (SPA / API)" --> Host
        Client3 -- "HTTP Request (SPA / API)" --> Host
        
        Host -- "Đọc/Ghi SQL" --> DB[(database.db)]
    end
```

---

## 3. Kiến trúc Phần mềm (Software Architecture)

Hệ thống sử dụng mô hình kết hợp SPA (Single Page Application) ở Frontend và RESTful API ở Backend:

```mermaid
flowchart TD
    subgraph Frontend [Client - Trình duyệt Web (SPA)]
        UI["templates/index.html<br/>(screens/ & modals/ partials)"]
        CSS["static/css/style.css<br/>(Premium green-gold flat layout)"]
        Controller["static/js/app.js & modules/*.js<br/>(State management & Routing JS)"]
        API_Client["static/js/api.js<br/>(Fetch wrapper gọi REST API)"]
        
        Controller --> UI
        Controller --> CSS
        Controller --> API_Client
    end

    subgraph Backend [Flask Server (Python)]
        Server["app.py (Flask Entrypoint)"]
        Config["config.py (Hệ thống cấu hình)"]
        Routes["routes/*.py (Blueprints định tuyến)"]
        DB_Core["core/database.py & db.py (SQLite wrapper)"]
        Curriculum["core/curriculum.py (Excel parser)"]
        
        Server --> Config
        Server --> Routes
        Routes --> DB_Core
        Routes --> Curriculum
    end
    
    subgraph Storage [Lưu trữ dữ liệu máy chủ]
        SQLite[(data/database.db)]
        Excel_Files["data/*.xlsx (TKB, Lịch thi, KHHT mẫu)"]
        JSON_Schema["data/*.json (Chương trình học đã lưu)"]
        Uploads["static/uploads/ (Ảnh minh chứng hoạt động)"]
    end
    
    API_Client -- "Gửi nhận JSON qua HTTP" --> Routes
    DB_Core -- "Đọc/Ghi dữ liệu" --> SQLite
    Curriculum -- "Phân tích file" --> Excel_Files
    Routes -- "Override/Đọc khung" --> JSON_Schema
    Routes -- "Lưu trữ file" --> Uploads
```

---

## 4. Thiết kế Cơ sở dữ liệu (Database Schema)

Cơ sở dữ liệu SQLite được thiết kế chuẩn hóa, ràng buộc tính toàn vẹn thông qua khóa ngoại (`PRAGMA foreign_keys = ON;`) và cơ chế tự động xóa theo tầng (`ON DELETE CASCADE`).

```mermaid
erDiagram
    users ||--o{ user_courses : "tích lũy (ON DELETE CASCADE)"
    users ||--o{ youth_union_activities : "tham gia (ON DELETE CASCADE)"
    users ||--o{ user_awards : "nhận (ON DELETE CASCADE)"
    users ||--o{ guard_schedules : "được phân công (ON DELETE CASCADE)"
    users ||--o{ gate_passes : "xin phép / đăng ký (ON DELETE CASCADE)"
    
    classes ||--o{ users : "thuộc về (Logic gán lớp)"
    
    users {
        int id PK
        text student_id UK
        text name
        text class_name
        text role
        text password
        text rank
        text position
        text email
        text phone
        int is_active
        text department
        timestamp created_at
    }
    
    user_courses {
        int id PK
        int user_id FK
        text course_code
        text course_name
        int credits
        int hours
        text department
        text semester
        text status
        real midterm_grade
        real exam_grade
        real final_grade
        real grade_four
        text grade_letter
        int is_custom
        int is_edited
        timestamp updated_at
    }
    
    youth_union_activities {
        int id PK
        int user_id FK
        text registration_date
        text activity_name
        text organizer
        text participation_date
        text proof_image
        text status
        timestamp created_at
    }
    
    user_awards {
        int id PK
        int user_id FK
        text award_date
        text award_name
        text awarding_body
        text decision_number
        text proof_image
        text status
        timestamp created_at
    }
    
    classes {
        int id PK
        text class_name UK
        text curriculum_file
        timestamp created_at
    }
    
    access_logs {
        int id PK
        text username
        text role
        text action
        text ip_address
        timestamp timestamp
    }
    
    announcements {
        int id PK
        text title
        text content
        text target_role
        text target_class
        timestamp created_at
    }
    
    guard_schedules {
        int id PK
        text class_name
        int user_id FK
        text duty_date
        text shift
        text location
        text status
        int created_by FK
        timestamp created_at
    }
    
    gate_passes {
        int id PK
        int user_id FK
        text class_name
        text exit_date
        text reason
        text expected_exit_time
        text expected_return_time
        text actual_exit_time
        text actual_return_time
        text status
        int created_by FK
        timestamp created_at
    }
```

### Chi tiết các bảng CSDL

#### 4.1 Bảng `users` (Thông tin tài khoản hệ thống)
Lưu trữ thông tin của học viên, giảng viên và quản trị viên hệ thống.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính tự sinh |
| `student_id` | TEXT | UNIQUE NOT NULL | Mã đăng nhập hệ thống (MSSV của học viên, mã GV...) |
| `name` | TEXT | NOT NULL | Họ và tên |
| `class_name` | TEXT | NULLABLE | Lớp học (Học viên gán 1 lớp; GVCN gán danh sách lớp ngăn cách bởi dấu phẩy) |
| `role` | TEXT | DEFAULT `'student'` | Vai trò: `'admin'`, `'lecturer'` (GVCN/Bộ môn), `'student'` |
| `password` | TEXT | NULLABLE | Mật khẩu tài khoản (dạng văn bản gốc/mã hóa đơn giản) |
| `rank` | TEXT | NULLABLE | Cấp bậc / Học hàm học vị (ví dụ: Trung úy, Thượng úy...) |
| `position` | TEXT | NULLABLE | Chức vụ (ví dụ: Lớp trưởng, Giảng viên...) |
| `email` | TEXT | NULLABLE | Địa chỉ thư điện tử |
| `phone` | TEXT | NULLABLE | Số điện thoại liên lạc |
| `is_active` | INTEGER | DEFAULT `1` | Trạng thái tài khoản: `1` (Đang hoạt động), `0` (Bị khóa) |
| `department` | TEXT | NULLABLE | Khoa/Bộ môn phụ trách (chỉ áp dụng cho Giảng viên khoa) |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm tạo bản ghi |

#### 4.2 Bảng `user_courses` (Bảng điểm và kế hoạch học tập của học viên)
Lưu trữ bảng điểm tích lũy của học viên. Hỗ trợ cascade delete khi học viên bị xóa.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính tự sinh |
| `user_id` | INTEGER | FOREIGN KEY -> `users(id)` ON DELETE CASCADE | Khóa ngoại liên kết học viên |
| `course_code` | TEXT | NOT NULL | Mã môn học chuẩn (ví dụ: `VB.LLCT01`) |
| `course_name` | TEXT | NOT NULL | Tên môn học / học phần |
| `credits` | INTEGER | NOT NULL | Số tín chỉ học phần |
| `hours` | INTEGER | NOT NULL | Số tiết giảng dạy |
| `department` | TEXT | NOT NULL | Khoa / Bộ môn chuyên môn phụ trách môn học |
| `semester` | TEXT | NOT NULL | Học kỳ phân bổ (`I` -> `VIII`, `Tốt nghiệp`) |
| `status` | TEXT | DEFAULT `'Chưa học'` | Trạng thái: `'Chưa học'`, `'Đang học'`, `'Đã hoàn thành'` |
| `midterm_grade`| REAL | NULLABLE | Điểm quá trình (dự phòng) |
| `exam_grade` | REAL | NULLABLE | Điểm thi kết thúc học phần (dự phòng) |
| `final_grade` | REAL | NULLABLE | Điểm tổng kết môn học (hệ 10) |
| `grade_four` | REAL | NULLABLE | Điểm quy đổi hệ 4.0 |
| `grade_letter` | TEXT | NULLABLE | Điểm chữ tương ứng (`A`, `B+`, `B`, `C+`, `C`, `D+`, `D`, `F`) |
| `is_custom` | INTEGER | DEFAULT `0` | `1` nếu học viên tự thêm môn tự chọn, `0` nếu là môn học khung |
| `is_edited` | INTEGER | DEFAULT `0` | `1` nếu môn học đã được giảng viên nhập điểm hoặc học viên chỉnh sửa |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời gian cập nhật gần nhất |

#### 4.3 Bảng `youth_union_activities` (Hoạt động phong trào Đoàn)
Lưu trữ thông tin hoạt động Đoàn và minh chứng.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính tự sinh |
| `user_id` | INTEGER | FOREIGN KEY -> `users(id)` ON DELETE CASCADE | Khóa ngoại liên kết học viên |
| `registration_date` | TEXT | NOT NULL | Ngày đăng ký tham gia |
| `activity_name` | TEXT | NOT NULL | Tên chương trình, hoạt động phong trào |
| `organizer` | TEXT | NOT NULL | Chi đoàn, đơn vị đứng ra tổ chức |
| `participation_date`| TEXT | NULLABLE | Ngày tham gia thực tế |
| `proof_image` | TEXT | NULLABLE | Đường dẫn ảnh minh chứng lưu trên server |
| `status` | TEXT | DEFAULT `'Chưa tham gia'` | Trạng thái: `'Chưa tham gia'`, `'Đã tham gia'` |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm tạo bản ghi |

#### 4.4 Bảng `user_awards` (Thành tích thi đua khen thưởng)
Lưu trữ khen thưởng của học viên kèm minh chứng số hiệu quyết định.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính |
| `user_id` | INTEGER | FOREIGN KEY -> `users(id)` ON DELETE CASCADE | Khóa ngoại |
| `award_date` | TEXT | NOT NULL | Ngày ký quyết định khen thưởng |
| `award_name` | TEXT | NOT NULL | Danh hiệu khen thưởng (Bằng khen, Giấy khen...) |
| `awarding_body` | TEXT | NOT NULL | Cơ quan ra quyết định khen thưởng |
| `decision_number`| TEXT | NULLABLE | Số quyết định khen thưởng |
| `proof_image` | TEXT | NULLABLE | Đường dẫn ảnh quyết định/giấy khen minh chứng |
| `status` | TEXT | DEFAULT `'Đã nhận'` | Trạng thái nhận: `'Đã nhận'`, `'Chưa nhận'` |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm tạo bản ghi |

#### 4.5 Bảng `classes` (Danh sách lớp học và Khung chương trình)
Quản lý các lớp học và liên kết chương trình học Excel.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính |
| `class_name` | TEXT | UNIQUE NOT NULL | Tên lớp (Ví dụ: `D5S-VB2A-ĐTHS1`) |
| `curriculum_file`| TEXT | DEFAULT NULL | Tên file Excel khung chương trình (Ví dụ: `khht_dths.xlsx`) |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm tạo bản ghi |

#### 4.6 Bảng `access_logs` (Nhật ký truy cập và hoạt động)
Phục vụ công tác giám sát, ghi nhận hành động nhạy cảm.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính |
| `username` | TEXT | NOT NULL | Mã số tài khoản thực hiện hành động |
| `role` | TEXT | NOT NULL | Vai trò tại thời điểm thực hiện |
| `action` | TEXT | NOT NULL | Mô tả chi tiết hành động (ví dụ: Đăng nhập thành công, Cập nhật điểm...) |
| `ip_address` | TEXT | NULLABLE | Địa chỉ IP của máy khách kết nối |
| `timestamp` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm ghi nhận nhật ký |

#### 4.7 Bảng `announcements` (Thông báo nội bộ)
Lưu trữ bảng tin chung do Admin phát hành.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính |
| `title` | TEXT | NOT NULL | Tiêu đề thông báo |
| `content` | TEXT | NOT NULL | Nội dung chi tiết thông báo |
| `target_role` | TEXT | DEFAULT `'ALL'` | Nhóm đối tượng nhận: `'ALL'`, `'student'`, `'lecturer'` |
| `target_class`| TEXT | DEFAULT `'ALL'` | Gửi riêng cho lớp cụ thể (tên lớp) hoặc tất cả (`'ALL'`) |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm đăng thông báo |

#### 4.8 Bảng `guard_schedules` (Lịch trực gác học viên)
Lưu lịch trực gác của từng học viên được xếp theo ngày, ca, và vị trí gác.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính tự sinh |
| `class_name` | TEXT | NOT NULL | Tên lớp học được phân công ca trực |
| `user_id` | INTEGER | FOREIGN KEY -> `users(id)` ON DELETE CASCADE | Khóa ngoại liên kết tới học viên trực |
| `duty_date` | TEXT | NOT NULL | Ngày trực gác (dạng `YYYY-MM-DD`) |
| `shift` | TEXT | NOT NULL | Ca trực gác (ví dụ: `Ca 1 (11h00 - 13h00)`) |
| `location` | TEXT | NOT NULL | Vị trí gác (ví dụ: `Cổng số 1`) |
| `status` | TEXT | DEFAULT `'Chờ phê duyệt'` | Trạng thái: `'Chờ phê duyệt'`, `'Đã duyệt'`, `'Từ chối'` |
| `created_by` | INTEGER | FOREIGN KEY -> `users(id)` ON DELETE CASCADE | Khóa ngoại liên kết người xếp lịch |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm tạo bản ghi |

#### 4.9 Bảng `gate_passes` (Phiếu đăng ký ra vào cổng)
Lưu thông tin đăng ký ra vào cổng đơn vị của học viên.

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
|:---|:---|:---|:---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Khóa chính tự sinh |
| `user_id` | INTEGER | FOREIGN KEY -> `users(id)` ON DELETE CASCADE | Khóa ngoại liên kết tới học viên xin ra |
| `class_name` | TEXT | NOT NULL | Tên lớp học của học viên tại thời điểm xin |
| `exit_date` | TEXT | NOT NULL | Ngày ra ngoài (dạng `YYYY-MM-DD`) |
| `reason` | TEXT | NOT NULL | Lý do ra ngoài |
| `expected_exit_time` | TEXT | NOT NULL | Giờ ra dự kiến (dạng `HH:MM`) |
| `expected_return_time` | TEXT | NOT NULL | Giờ vào dự kiến (dạng `HH:MM`) |
| `actual_exit_time` | TEXT | NULLABLE | Giờ ra thực tế (dạng `HH:MM`, điền bởi TĐT/Vệ binh/Admin) |
| `actual_return_time` | TEXT | NULLABLE | Giờ vào thực tế (dạng `HH:MM`, điền bởi TĐT/Vệ binh/Admin) |
| `status` | TEXT | DEFAULT `'Chờ phê duyệt'` | Trạng thái: `'Chờ phê duyệt'`, `'Đã duyệt'`, `'Từ chối'` |
| `created_by` | INTEGER | FOREIGN KEY -> `users(id)` ON DELETE CASCADE | Khóa ngoại liên kết người tạo phiếu |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Thời điểm tạo bản ghi |

---

## 5. Quy tắc Nghiệp vụ Điểm số (Grading Rules)

Mỗi điểm tổng kết môn học (hệ 10) do người dùng hoặc giảng viên khoa nhập vào sẽ lập tức được quy đổi tự động dựa trên bảng sau:

| Điểm Hệ 10 | Điểm Chữ | Điểm Hệ 4 | Học lực học phần |
| :--- | :--- | :--- | :--- |
| `[9.0 - 10.0]` | **A** | **4.0** | Xuất sắc |
| `[8.5 - 8.9]` | **B+** | **3.5** | Giỏi |
| `[7.0 - 8.4]` | **B** | **3.0** | Khá |
| `[6.5 - 6.9]` | **C+** | **2.5** | Trung bình khá |
| `[5.5 - 6.4]` | **C** | **2.0** | Trung bình |
| `[5.0 - 5.4]` | **D+** | **1.5** | Trung bình yếu |
| `[4.0 - 4.9]` | **D** | **1.0** | Yếu |
| `< 4.0` | **F** | **0.0** | Kém (Không đạt) |

### Thuật toán tính GPA tích lũy
Chỉ những học phần có trạng thái `'Đã hoàn thành'` mới được đưa vào tính điểm trung bình tích lũy:

$$CGPA = \frac{\sum (grade\_four_{completed} \times credits)}{\sum credits_{completed}}$$

---

## 6. Danh sách REST API Endpoints

Hệ thống cung cấp các API JSON chuẩn phục vụ giao diện SPA thông qua thư viện `api.js`:

### 6.1 Nhóm API Xác thực & Tài khoản (`routes/auth.py`)
- `POST /api/auth/login`: Xác thực thông tin đăng nhập và tạo session.
- `POST /api/auth/logout`: Hủy session đăng nhập hiện tại.
- `GET /api/auth/session`: Lấy thông tin tài khoản đang đăng nhập trong session.
- `POST /api/auth/change_password`: Thay đổi mật khẩu tài khoản hiện tại.

### 6.2 Nhóm API Quản trị Tài khoản & Lớp học (`routes/admin.py`)
- `GET /api/admin/accounts`: Lấy danh sách tài khoản hệ thống (hỗ trợ tìm kiếm, lọc).
- `POST /api/admin/accounts`: Tạo tài khoản mới (Admin, Giảng viên, Học viên).
- `PUT /api/admin/accounts/<id>`: Cập nhật thông tin tài khoản và phân công lớp/khoa.
- `DELETE /api/admin/accounts/<id>`: Xóa vĩnh viễn tài khoản và toàn bộ dữ liệu liên quan.
- `GET /api/admin/classes`: Lấy danh sách lớp học và sĩ số tương ứng.
- `POST /api/admin/classes`: Tạo lớp học mới và liên kết file Excel chương trình đào tạo.
- `PUT /api/admin/classes/<id>`: Cập nhật tên lớp, phân công GVCN và gán khung chương trình.
- `DELETE /api/admin/classes/<id>`: Xóa lớp học (cập nhật lớp của học viên thuộc lớp này thành Trống).
- `POST /api/admin/classes/<class_id>/import_students`: Nhập học viên hàng loạt từ tệp Excel mẫu vào lớp.
- `GET /api/admin/classes/<class_id>/export_students`: Xuất danh sách học viên của lớp thành file Excel.
- `GET /api/admin/classes/<class_id>/sample_excel`: Tải file Excel mẫu để nhập học viên.
- `POST /api/admin/classes/<class_id>/bulk_status`: Bật/Khóa trạng thái hàng loạt học viên trong lớp.
- `GET /api/admin/dashboard`: Lấy số liệu tổng hợp thống kê học lực và top học viên.
- `GET /api/admin/warnings`: Lấy danh sách học viên rơi vào danh sách cảnh báo học vụ.
- `GET /api/admin/curriculums/files`: Danh sách các file Excel chương trình đào tạo khả dụng trong thư mục `data/`.
- `GET /api/admin/curriculum/<filename>`: Tải khung chương trình đào tạo chuẩn từ file JSON/Excel.
- `POST /api/admin/curriculum/<filename>`: Lưu cập nhật thay đổi cấu trúc khung môn học.
- `GET /api/admin/logs`: Xem danh sách nhật ký hoạt động hệ thống.
- `GET /api/admin/announcements`: Lấy lịch sử thông báo đã gửi.
- `POST /api/admin/announcements`: Tạo và gửi thông báo mới.
- `DELETE /api/admin/announcements/<id>`: Xóa thông báo nội bộ.

### 6.3 Nhóm API Hồ sơ Học viên (`routes/users.py`)
- `GET /api/users/<user_id>`: Xem hồ sơ cá nhân học viên.
- `POST /api/users/<user_id>/import`: Nhập đè dữ liệu bảng điểm học viên bằng file JSON dự phòng.

### 6.4 Nhóm API Kế hoạch & Kết quả Học tập (`routes/courses.py`)
- `GET /api/users/<user_id>/courses`: Lấy danh sách điểm số và môn học của học viên.
- `POST /api/users/<user_id>/courses`: Học viên tự thêm học phần tùy chỉnh ngoài khung chương trình.
- `PUT /api/users/<user_id>/courses/<course_code>`: Chỉnh sửa điểm tổng kết, tín chỉ, trạng thái của môn học.
- `DELETE /api/users/<user_id>/courses/<course_code>`: Xóa môn học tự chọn tùy chỉnh.

### 6.5 Nhóm API Hoạt động Đoàn (`routes/activities.py`)
- `GET /api/users/<user_id>/activities`: Lấy danh sách hoạt động Đoàn của học viên.
- `POST /api/users/<user_id>/activities`: Thêm hoạt động Đoàn mới (hỗ trợ upload ảnh minh chứng dạng Multipart Form).
- `POST /api/users/<user_id>/activities/<id>`: Cập nhật thông tin và sửa đổi ảnh minh chứng hoạt động.
- `DELETE /api/users/<user_id>/activities/<id>`: Xóa hoạt động Đoàn.

### 6.6 Nhóm API Thi đua Khen thưởng (`routes/awards.py`)
- `GET /api/users/<user_id>/awards`: Lấy danh sách khen thưởng của học viên.
- `POST /api/users/<user_id>/awards`: Thêm thành tích khen thưởng mới (hỗ trợ tải lên ảnh chụp quyết định).
- `POST /api/users/<user_id>/awards/<id>`: Chỉnh sửa thông tin khen thưởng và thay đổi ảnh minh chứng.
- `DELETE /api/users/<user_id>/awards/<id>`: Xóa thông tin khen thưởng.

### 6.7 Nhóm API Thời khóa biểu & Lịch thi (`routes/schedule.py` & `routes/exams.py`)
- `GET /api/schedule/classes`: Lấy danh sách lớp học có lịch học trong file `lichhoc.xlsx`.
- `GET /api/schedule/lookup`: Tra cứu lịch học theo lớp học hoặc giáo viên dạy.
- `GET /api/exams/lookup`: Tra cứu lịch thi của lớp học hoặc học viên.
- `POST /api/exams/import`: (Admin) Nhập lịch thi toàn trường từ file Excel `lichthi.xlsx`.
- `POST /api/exams/manual`: (Admin) Thêm dòng lịch thi thủ công.
- `PUT /api/exams/<id>`: (Admin) Sửa thông tin ca thi, phòng thi, ngày thi của một lịch thi.
- `DELETE /api/exams/<id>`: (Admin) Xóa lịch thi.

### 6.8 Nhóm API Giảng viên (`routes/lecturer.py`)
- `GET /api/lecturer/students`: Lấy danh sách học viên thuộc các lớp do GVCN quản lý.
- `GET /api/lecturer/classes`: Lấy danh sách lớp học và học phần thuộc khoa/bộ môn mà Giảng viên bộ môn phụ trách để chuẩn bị nhập điểm.

### 6.9 Nhóm API Lịch trực gác & Ra vào cổng (`routes/duty_gate.py`)
- `GET /api/duty/schedules`: Tra cứu lịch trực gác lớp theo bộ lọc ngày và tên lớp.
- `POST /api/duty/schedules`: Xếp lịch trực gác lớp mới (TĐT/TĐP xếp lớp mình ở trạng thái Chờ phê duyệt, GVCN/Admin ở trạng thái Đã duyệt).
- `PUT /api/duty/schedules/<id>`: Cập nhật thông tin/trạng thái ca trực gác.
- `DELETE /api/duty/schedules/<id>`: Xóa ca trực gác.
- `GET /api/gate/passes`: Tra cứu danh sách phiếu ra vào cổng theo ngày, lớp và mã học viên.
- `POST /api/gate/passes`: Đăng ký phiếu ra vào cổng mới (tự đăng ký hoặc đăng ký hộ học viên cùng lớp).
- `PUT /api/gate/passes/<id>`: Cập nhật thông tin phiếu ra vào cổng (hoặc cập nhật giờ ra/vào thực tế).
- `DELETE /api/gate/passes/<id>`: Hủy/Xóa phiếu ra vào cổng.
- `GET /api/lecturer/pending-approvals`: Lấy danh sách tất cả yêu cầu chờ duyệt thuộc quyền quản lý (hoạt động Đoàn, khen thưởng, lịch trực gác, ra vào cổng).
- `POST /api/lecturer/approve`: Duyệt hoặc từ chối một yêu cầu (hoạt động Đoàn, khen thưởng, lịch trực gác, ra vào cổng).

---

## 7. Triển khai Hệ thống và Vận hành máy chủ LAN

1. **Khởi chạy SQLite**: Lần đầu tiên chạy Flask (`python app.py`), hàm `init_db()` trong `core/database.py` tự động quét thư mục `data/`, tạo file `database.db`, dựng toàn bộ bảng CSDL, nạp dữ liệu mẫu ban đầu (`core/seed.py`) và tự động đồng bộ gán khung chương trình mặc định (`khht_dths.xlsx` hoặc `khht_qlhc.xlsx`) cho các lớp phát hiện trong hệ thống.
2. **Triển khai mạng LAN**: Cấu hình chạy Flask lắng nghe trên địa chỉ host `0.0.0.0` tại cổng `5006` (`config.py`). Để máy khách trong LAN truy cập, tường lửa của máy chủ phải được cấu hình mở cổng kết nối inbound `5006`.
3. **Quản lý Upload**: Hình ảnh minh chứng hoạt động Đoàn và Khen thưởng được lưu trữ tại thư mục `static/uploads/`. Hệ thống kiểm soát bảo mật tệp tin đầu vào bằng cách giới hạn phần mở rộng tệp (`allowed_file` chỉ chấp nhận các đuôi ảnh: `.png`, `.jpg`, `.jpeg`, `.gif`) để tránh rủi ro bảo mật thực thi mã độc.
