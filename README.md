# MY PPU — Hệ thống Quản lý Học tập Cá nhân PPU

> **Flask + SQLite + Vanilla JS** · Ứng dụng chạy offline/online trong mạng nội bộ (LAN) phục vụ công tác quản lý và giả lập học tập tại PPU.

---

## Mục lục
- [Giới thiệu](#giới-thiệu)
- [Tính năng chính](#tính-năng-chính)
- [Mô hình Phân quyền Người dùng](#mô-hình-phân-quyền-người-dùng)
- [Cấu trúc Thư mục Dự án](#cấu-trúc-thư-mục-dự-án)
- [Cài đặt & Khởi chạy](#cài-đặt--khởi-chạy)
- [Dữ liệu & Cấu hình mẫu](#dữ-liệu--cấu-hình-mẫu)
- [Ghi chú Kỹ thuật](#ghi-chú-kỹ-thuật)

---

## Giới thiệu
**my_ppu** là hệ thống Cổng thông tin & Quản lý Học tập Cá nhân dành cho học viên và giảng viên Trường Đại học Cảnh sát Nhân dân (PPU). Hệ thống hỗ trợ đắc lực cho học viên trong việc theo dõi tiến độ tích lũy 84 tín chỉ của chương trình đào tạo, giả lập điểm mục tiêu, và quản lý các hoạt động Đoàn thể, khen thưởng, lịch thi, thời khóa biểu trực tuyến. Ngoài ra, hệ thống cung cấp giao diện quản trị toàn diện cho quản trị viên và giảng viên chủ nhiệm/bộ môn.

---

## Tính năng chính

| Phân hệ | Tính năng | Mô tả chi tiết |
|:---|:---|:---|
| 🔐 **Hệ thống** | Đăng nhập đa vai trò | Hỗ trợ 4 nhóm quyền chính: Quản trị viên (Admin), Giảng viên chủ nhiệm (GVCN), Giảng viên khoa/bộ môn, và Học viên. |
| 📊 **Quản lý hệ thống** | Dashboard trung tâm | Hiển thị các khối chức năng trực quan dưới dạng thẻ (cards) kết hợp thanh điều hướng phụ chuyển nhanh phân hệ tiện lợi. |
| 📈 **Tổng quan** | Thống kê học lực | Biểu đồ trực quan phân bố điểm toàn trường (A, B, C, D, F), danh sách Top sinh viên xuất sắc (CGPA cao) và cảnh báo học vụ tự động (CGPA < 2.0). |
| 📚 **KH Học tập** | Quản lý khung chương trình | Theo dõi tiến độ tích lũy 84 tín chỉ. Cho phép học viên tự thêm/xóa môn học tự chọn ngoài chương trình khung chuẩn. |
| 📝 **KQ Học tập** | Giả lập điểm số & GPA | Nhập điểm tổng kết hệ 10, tự động quy đổi điểm chữ (A, B+, B...) và hệ 4. Công cụ tính toán điểm số cần đạt để đạt mục tiêu GPA mong muốn. |
| 🏅 **Đoàn thanh niên** | Quản lý hoạt động Đoàn | Đăng ký tham gia phong trào, cập nhật ngày tham gia, lưu trữ và hiển thị ảnh chụp minh chứng trực tiếp trên giao diện. |
| 🎖️ **Khen thưởng** | Thi đua khen thưởng | Ghi nhận các quyết định khen thưởng, bằng khen, giấy khen kèm theo số hiệu quyết định và ảnh chụp quyết định/giấy khen làm minh chứng. |
| 📅 **Lịch học** | Thời khóa biểu học tập | Hỗ trợ ghim lớp học học viên, tra cứu thời khóa biểu linh hoạt từ tệp dữ liệu Excel (`lichhoc.xlsx`). |
| 📝 **Lịch thi** | Quản lý lịch thi | Phân bổ phòng thi, ca thi, ngày thi và cơ sở tổ chức thi cho từng lớp. Hỗ trợ import lịch thi từ file Excel (`lichthi.xlsx`). |
| 📣 **Thông tin** | Bảng tin & Thông báo | Admin tạo thông báo và gửi đến toàn trường hoặc lọc theo vai trò (Học viên/Giảng viên), hoặc gửi đích danh lớp học cụ thể. |
| 👤 **Tài khoản** | Quản lý người dùng | Tạo mới, cập nhật, xóa tài khoản học viên và giảng viên. Khóa/mở khóa tài khoản linh hoạt. Xuất danh sách tài khoản ra file CSV. |
| 🏫 **Lớp học** | Quản lý lớp học nâng cao | Tạo lớp học mới, gán tệp chương trình đào tạo riêng biệt cho từng lớp, phân công GVCN chủ nhiệm lớp, nhập học viên hàng loạt bằng Excel mẫu. |
| 🛡️ **Trực ban & Gác cổng** | Lịch trực gác & Ra vào cổng | Quản lý việc xếp lịch trực gác điều lệnh của lớp và cho phép học viên đăng ký phiếu ra vào cổng kèm giờ ra/vào thực tế qua vệ binh. |
| 📚 **Thư viện số** | Thư viện số PPU | Kho tài liệu số dành cho học viên và giảng viên. Quản lý sách theo đầu mục, phân loại sách bình thường và sách mật. Hỗ trợ mượn/trả sách, duyệt yêu cầu và phân quyền truy cập. |
| ⚙️ **Nhật ký** | Access & Action Logs | Ghi nhận thời gian, tài khoản, vai trò, địa chỉ IP và chi tiết hành động của người dùng trên hệ thống để phục vụ giám sát bảo mật. |

---

## Mô hình Phân quyền Người dùng

Hệ thống được thiết kế phân quyền chặt chẽ trên cả giao diện (Frontend SPA) và các API bảo mật (Backend Endpoints):

1. **Quản trị viên (Admin) & Ban Giám Hiệu**
   - Đăng nhập: Tài khoản mặc định `sysdhcs` (Mật khẩu: `sysdhcs`). Các chức vụ Hiệu trưởng, Phó Hiệu trưởng, Trưởng khoa được phân quyền tương đương Admin.
   - Có toàn quyền CRUD tài khoản hệ thống (Admin, Giảng viên, Học viên).
   - Quản lý danh mục lớp học, thiết lập tệp khung chương trình học áp dụng cho từng lớp.
   - Quản lý chương trình học mặc định (thêm/sửa/xóa môn học khung và lưu xuống file cấu hình JSON).
   - Nhập danh sách học viên vào lớp hàng loạt từ file Excel.
   - Nhập lịch thi từ Excel và chỉnh sửa thủ công.
   - Gửi thông báo hệ thống và xem nhật ký hoạt động hệ thống (`access_logs`).
   - Quản lý lịch trực gác toàn trường và có quyền duyệt/từ chối các phiếu đăng ký ra vào cổng.

2. **Giảng viên Chủ nhiệm (GVCN)**
   - Đăng nhập: Tài khoản mặc định `gvdhcs` (Mật khẩu: `gvdhcs`).
   - Được phân công quản lý một hoặc nhiều lớp học cụ thể.
   - Xem danh sách học viên, xem chi tiết hồ sơ học tập (KHHT, kết quả học tập, hoạt động Đoàn, khen thưởng) của từng học viên thuộc lớp mình chủ nhiệm để theo dõi, đôn đốc.
   - Xếp lịch trực gác lớp và thực hiện phê duyệt/từ chối các yêu cầu (Đoàn thể, Khen thưởng, Trực gác, Ra vào cổng) của học viên lớp mình chủ nhiệm tại trung tâm phê duyệt.
   - Bổ nhiệm cán sự lớp (Trung đội trưởng, Trung đội phó).

3. **Giảng viên Khoa/Bộ môn (Lecturer)**
   - Đăng nhập: Các tài khoản khoa mẫu như `gvllct`, `gvluat`, `gvtinhoc`... (Mật khẩu trùng mã đăng nhập).
   - Quản lý việc nhập điểm cho các môn học thuộc khoa/bộ môn phụ trách.
   - Tìm kiếm, lọc lớp học và điền điểm tổng kết trực tiếp cho học viên trong danh sách.
   - Có quyền truy cập Thư viện số để quản lý và đề xuất sách cho khoa của mình.

4. **Cán bộ Thư viện**
   - Đăng nhập: Tài khoản có role `thuvien` (Ví dụ: `cbthuvien`).
   - Có quyền quản trị cao nhất trong phân hệ Thư viện số PPU.
   - Phê duyệt yêu cầu mượn trả sách, thêm sách mới, quản lý kho sách và cập nhật trạng thái kho tài liệu.

5. **Học viên (Student)**
   - Đăng nhập: Tài khoản do Admin cấp (Ví dụ: các tài khoản mẫu `PPU001`, `PPU002`, `PPU003`).
   - Xem và quản lý kế hoạch học tập của bản thân.
   - Cập nhật điểm số thực tế, tự do thêm/xóa học phần tự chọn.
   - Sử dụng công cụ giả lập điểm số mục tiêu.
   - Đăng ký và cập nhật hoạt động Đoàn, thông tin khen thưởng (có tải lên ảnh minh chứng).
   - Tra cứu thời khóa biểu cá nhân và lịch thi lớp học của mình.
   - Tự đăng ký ra vào cổng (trạng thái chờ duyệt), xem lịch trực gác cá nhân ngay tại Trang chủ.
   - Đăng ký mượn tài liệu từ Thư viện số PPU.
   - Đối với cán bộ lớp (Trung đội trưởng/Trung đội phó): Được quyền xếp lịch gác lớp cho các học viên cùng lớp và đăng ký ra vào cổng thay cho học viên trong lớp (sau khi được GVCN bổ nhiệm).

---

## Cấu trúc Thư mục Dự án

```text
my_ppu/
├── core/                   # Tầng xử lý logic nghiệp vụ và cơ sở dữ liệu
│   ├── database.py         # Khởi tạo SQLite schema, chạy migrations, cấu hình khóa ngoại
│   ├── seed.py             # Nạp dữ liệu mặc định ban đầu khi dựng hệ thống
│   ├── curriculum.py       # Phân tích, nạp chương trình học từ tệp Excel/JSON
│   └── utils.py            # Các hàm dùng chung (tính điểm, kiểm tra định dạng file...)
├── routes/                 # Module định tuyến Flask (Blueprints / RESTful API)
│   ├── admin.py            # API dành cho quản trị viên: tài khoản, lớp, chương trình học
│   ├── auth.py             # API xác thực, đăng nhập, đăng xuất, phiên làm việc
│   ├── courses.py          # API cập nhật điểm số, quản lý kế hoạch học tập cá nhân
│   ├── users.py            # API quản lý và tìm kiếm thông tin học viên
│   ├── activities.py       # API quản lý hoạt động Đoàn và lưu trữ ảnh minh chứng
│   ├── awards.py           # API quản lý danh hiệu thi đua, khen thưởng
│   ├── schedule.py         # API phân tích và tra cứu thời khóa biểu từ Excel
│   ├── exams.py            # API quản lý và tra cứu lịch thi
│   ├── duty_gate.py        # API quản lý trực gác, ra vào cổng và phê duyệt yêu cầu
│   └── lecturer.py         # API phân hệ giảng viên chủ nhiệm và bộ môn
├── static/                 # Tài nguyên tĩnh phục vụ phía máy khách (Client)
│   ├── css/
│   │   ├── index.css       # Các biến CSS tùy chỉnh
│   │   └── style.css       # File CSS giao diện chính (Premium theme)
│   ├── js/
│   │   ├── app.js          # Controller điều khiển chính (routing, state management, event bindings)
│   │   ├── api.js          # Thư viện đóng gói các hàm gọi fetch API lên backend
│   │   ├── utils.js        # Tiện ích JS: hiển thị thông báo (toast), modal, quy đổi học kỳ
│   │   └── modules/        # Các module Javascript tách biệt theo nghiệp vụ
│   │       ├── admin.js    # Logic giao diện Admin: quản lý lớp, học viên, lịch thi, log...
│   │       ├── lecturer.js # Logic giao diện Giảng viên chủ nhiệm & bộ môn
│   │       ├── learning.js # Xử lý giao diện kế hoạch học tập và tích lũy tín chỉ
│   │       ├── grades.js   # Xử lý giao diện kết quả học tập & giả lập GPA
│   │       ├── youth.js    # Xử lý giao diện đăng ký hoạt động Đoàn và tải ảnh
│   │       ├── awards.js   # Xử lý giao diện ghi nhận khen thưởng và minh chứng
│   │       ├── schedule.js # Xử lý giao diện thời khóa biểu, bộ lọc và ghim lớp
│   │       ├── exams.js    # Xử lý giao diện lịch thi học viên
│   │       ├── duty_gate.js# Xử lý giao diện lịch trực gác, đăng ký ra vào cổng
│   │       ├── profile.js  # Xử lý xem thông tin và đổi mật khẩu hồ sơ cá nhân
│   │       └── drag-drop.js# Tiện ích kéo thả giao diện
│   └── uploads/            # Thư mục lưu trữ hình ảnh minh chứng do người dùng tải lên
├── templates/              # Giao diện HTML (Jinja2 Templates)
│   ├── index.html          # SPA Single Page chính nạp toàn bộ thư viện & cấu trúc trang
│   └── partials/           # Các phần giao diện con được include vào trang chính
│       ├── _header.html    # Thanh điều hướng trên (Top navigation bar)
│       ├── _subnav.html    # Thanh điều hướng phụ của Học viên (Sub-navigation bar)
│       ├── _scripts.html   # Nạp các tệp JavaScript cuối trang
│       ├── screens/        # Các phân hệ màn hình (login, admin, lecturer, learning...)
│       └── modals/         # Hộp thoại modal tương tác (modals_all.html)
├── data/                   # Nơi chứa cơ sở dữ liệu và các tệp Excel cấu hình hệ thống
│   ├── database.db         # Cơ sở dữ liệu SQLite tự sinh khi khởi chạy hệ thống
│   ├── khht_dths.xlsx      # Khung chương trình đào tạo chuẩn ngành ĐTHS
│   ├── khht_qlhc.xlsx      # Khung chương trình đào tạo chuẩn ngành QLHC
│   ├── lichhoc.xlsx        # File Excel TKB học tập toàn trường
│   └── lichthi.xlsx        # File Excel lịch thi toàn trường
├── app.py                  # Entrypoint khởi tạo Flask App, cấu hình CORS, khởi chạy máy chủ
├── config.py               # Cấu hình tập trung toàn hệ thống (Cổng, đường dẫn dữ liệu...)
├── db.py                   # Module tương thích ngược kết nối DB
└── system_architecture.md   # Tài liệu chi tiết kiến trúc kỹ thuật hệ thống
```

---

## Cài đặt & Khởi chạy

### Yêu cầu hệ thống
- Máy tính chạy hệ điều hành macOS, Linux, hoặc Windows.
- Đã cài đặt **Python 3.9** trở lên.
- Trình duyệt Web hiện đại (Chrome, Edge, Safari, Firefox).

### Các bước cài đặt
1. Mở Terminal và di chuyển vào thư mục dự án:
   ```bash
   cd my_ppu
   ```
2. Tạo môi trường ảo Python và kích hoạt:
   ```bash
   # Tạo môi trường ảo .venv
   python3 -m venv .venv

   # Kích hoạt môi trường ảo (macOS/Linux)
   source .venv/bin/activate

   # Đối với Windows (Command Prompt)
   .venv\Scripts\activate.bat
   ```
3. Cài đặt các thư viện cần thiết:
   ```bash
   pip install -r requirements.txt
   # Hoặc cài đặt trực tiếp nếu chưa có file requirements:
   pip install flask openpyxl pandas
   ```

### Khởi chạy máy chủ
Khởi chạy Flask server bằng lệnh:
```bash
python app.py
```
Hệ thống sẽ chạy trên cổng được cấu hình mặc định (ví dụ: `http://localhost:5006`). Nếu chạy trong mạng nội bộ, các thiết bị khác truy cập qua IP của máy chủ (ví dụ: `http://192.168.1.100:5006`).

Để tắt máy chủ đang chạy ẩn:
```bash
# macOS/Linux
pkill -f "app.py"
```

---

## Dữ liệu & Cấu hình mẫu

Hệ thống được lập trình để tự động tạo dữ liệu mẫu cực kỳ đầy đủ khi khởi chạy lần đầu:
- **Tài khoản quản trị**: `sysdhcs` / mật khẩu `sysdhcs`.
- **Tài khoản GVCN**: `gvdhcs` / mật khẩu `gvdhcs` (Quản lý các lớp `D5S-VB2A-ĐTHS1` và `D5S-VB2A-ĐTHS3`).
- **Tài khoản Giảng viên khoa**: Tự động tạo 12 tài khoản giảng viên đại diện cho các khoa chính:
  - `gvllct` (Khoa Lý luận chính trị)
  - `gvluat` (Khoa Luật)
  - `gvtinhoc` (Khoa Tin học & Ngoại ngữ)
  - ... (Mật khẩu đăng nhập mặc định trùng với tên đăng nhập).
- **Học viên mẫu**: Tạo sẵn 3 học viên demo (`PPU001` - Nguyễn Văn A, `PPU002` - Trần Thị B, `PPU003` - Lê Văn C) cùng với bảng điểm đã nạp đầy đủ từ file Excel chương trình đào tạo để người dùng dễ dàng trải nghiệm các tính năng lập kế hoạch học tập, tính toán GPA và biểu đồ thống kê.

---

## Ghi chú Kỹ thuật

- **Kiến trúc SPA (Single Page Application)**: Hệ thống sử dụng một trang duy nhất để tối ưu hóa hiệu năng và tốc độ phản hồi. Việc chuyển đổi qua lại giữa các màn hình và tab chức năng được thực hiện hoàn toàn ở phía máy khách bằng cách thay đổi class `active` và thuộc tính hiển thị CSS (`display: block/none/flex`) thông qua JavaScript, giúp mang lại trải nghiệm mượt mà không bị gián đoạn do tải lại trang.
- **SQLite Database**: SQLite được tích hợp sẵn giúp hệ thống hoạt động hoàn toàn độc lập, gọn nhẹ, không yêu cầu cài đặt và vận hành các hệ quản trị cơ sở dữ liệu phức tạp. Cơ chế `PRAGMA foreign_keys = ON;` được kích hoạt ở mỗi kết nối để đảm bảo tính toàn vẹn dữ liệu (ví dụ: xóa học viên sẽ tự động xóa sạch bảng điểm, hoạt động Đoàn và khen thưởng liên quan nhờ ràng buộc `ON DELETE CASCADE`).
- **Cơ chế Override chương trình học**: Khung chương trình đào tạo mặc định được lưu dưới dạng file JSON. Khi Admin chỉnh sửa chương trình học thông qua giao diện Quản lý Chương trình đào tạo và lưu lại, hệ thống sẽ lưu thông tin này vào tệp cấu hình JSON tương ứng (ví dụ: `data/courses.json` hoặc file tương ứng lớp học). Điều này cho phép dễ dàng phân tách và tùy chỉnh chương trình học mà không cần can thiệp vào mã nguồn Python hay SQL.

# created_3/6/2026# mobileapp_mobileapp_my_ppu_v1.0.1.1
