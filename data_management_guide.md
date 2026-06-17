# Cẩm nang Quản lý Dữ liệu Hệ thống my_ppu

Tài liệu này hướng dẫn chi tiết quy trình Thêm, Sửa, Xóa (CRUD) và quản lý dữ liệu trên hệ thống **my_ppu** dành cho cả 3 vai trò: **Quản trị viên (Admin)**, **Giảng viên (Chủ nhiệm/Bộ môn)** và **Học viên**.

---

## MỤC LỤC
1. [Dành cho Quản trị viên (Admin)](#1-danh-cho-quan-tri-vien-admin)
   - [1.1 Quản lý tài khoản người dùng](#11-quan-ly-tai-khoan-nguoi-dung)
   - [1.2 Quản lý Lớp học & Nhập học viên hàng loạt](#12-quan-ly-lop-hoc--nhap-hoc-vien-hang-loat)
   - [1.3 Quản lý Chương trình Đào tạo khung](#13-quan-ly-chuong-trinh-dao-tao-khung)
   - [1.4 Quản lý Lịch thi toàn trường](#14-quan-ly-lich-thi-toan-truong)
   - [1.5 Đăng thông báo & Xem Nhật ký hệ thống](#15-dang-thong-bao--xem-nhat-ky-he-thong)
   - [1.6 Quản lý lịch trực gác toàn trường & phê duyệt yêu cầu](#16-quan-ly-lich-truc-gac-toan-truong--phe-duyet-yeu-cau)
2. [Dành cho Giảng viên](#2-danh-cho-giang-vien)
   - [2.1 Giảng viên Chủ nhiệm (GVCN)](#21-giang-vien-chu-nhiem-gvcn)
   - [2.2 Giảng viên Bộ môn / Khoa](#22-giang-vien-bo-mon--khoa)
   - [2.3 Phê duyệt các yêu cầu và xếp lịch gác lớp](#23-phe-duyet-cac-yeu-cau-va-xep-lich-gac-lop)
3. [Dành cho Học viên](#3-danh-cho-hoc-vien)
   - [3.1 Cập nhật điểm & Giả lập điểm mục tiêu](#31-cap-nhat-diem--gia-lap-diem-muc-tieu)
   - [3.2 Quản lý Học phần tự chọn (Môn tự do)](#32-quan-ly-hoc-phan-tu-chon-mon-tu-do)
   - [3.3 Quản lý Hoạt động Đoàn thanh niên](#33-quan-ly-hoat-dong-doan-thanh-nien)
   - [3.4 Quản lý thành tích Thi đua Khen thưởng](#34-quan-ly-thanh-tich-thi-dua-khen-thuong)
   - [3.5 Tra cứu Thời khóa biểu & Lịch thi](#35-tra-cuu-thoi-khoa-bieu--lich-thi)
   - [3.6 Xem lịch trực gác cá nhân & đăng ký ra vào cổng](#36-xem-lich-truc-gac-ca-nhan--dang-ky-ra-vao-cong)

---

## 1. DÀNH CHO QUẢN TRỊ VIÊN (ADMIN)

Admin thực hiện quản trị toàn hệ thống thông qua giao diện **Quản lý hệ thống** (được chia nhỏ thành các thẻ và thanh điều hướng phụ).

### 1.1 Quản lý tài khoản người dùng
Nằm tại mục điều hướng **Học viên** và **Giảng viên** trên thanh điều hướng phụ.

#### A. Thêm tài khoản mới:
1. Nhấn nút **"Cấp tài khoản mới"** (dành cho Học viên) hoặc **"Cấp tài khoản giảng viên"**.
2. Điền đầy đủ thông tin vào hộp thoại (Modal):
   - **Mã đăng nhập**: MSSV đối với học viên; Mã GV đối với giảng viên.
   - **Họ và tên**: Điền tên đầy đủ.
   - **Mật khẩu**: Thiết lập mật khẩu mặc định ban đầu.
   - **Vai trò**: Chọn *Học viên*, *Quản trị viên* hoặc các phân loại *Giảng viên* (Chủ nhiệm/Bộ môn).
   - **Thông tin bổ sung**: Số điện thoại, email, cấp bậc, chức vụ...
3. Nếu chọn vai trò:
   - *Học viên*: Lựa chọn lớp học tương ứng từ dropdown **"Lớp học"**.
   - *Giảng viên chủ nhiệm*: Tích chọn một hoặc nhiều lớp được phân công chủ nhiệm ở danh sách checkbox phía dưới.
   - *Giảng viên bộ môn/khoa*: Lựa chọn Khoa phụ trách (ví dụ: Khoa Luật, Lý luận chính trị...).
4. Nhấn **"Lưu tài khoản"** để hoàn thành. Hệ thống sẽ tự động tạo bảng điểm gồm 40 môn học mặc định nếu tài khoản được tạo là Học viên.

#### B. Sửa tài khoản:
1. Tìm tài khoản cần chỉnh sửa bằng thanh tìm kiếm (hỗ trợ tìm theo tên, MSSV, hoặc lớp).
2. Nhấn nút **"Sửa"** trên card thông tin tài khoản.
3. Cập nhật các trường thông tin cần sửa đổi.
4. Nhấn **"Lưu thay đổi"**.

#### C. Khóa hoặc Mở khóa tài khoản:
1. Nhấn nút **"Sửa"** trên card tài khoản.
2. Tìm trường **"Trạng thái hoạt động"** và chọn *Hoạt động* hoặc *Khóa*.
3. Nhấn **"Lưu thay đổi"**. Khi bị khóa, tài khoản đó sẽ không thể đăng nhập và card tài khoản sẽ bị mờ đi trên giao diện Admin.

#### D. Xóa tài khoản:
> [!WARNING]
> Hành động xóa tài khoản là vĩnh viễn. Tất cả thông tin học tập, bảng điểm, hoạt động Đoàn, ảnh minh chứng liên quan của tài khoản sẽ bị xóa sạch khỏi cơ sở dữ liệu (Cascade Delete).
1. Nhấn nút **"Xóa"** màu đỏ trên card tài khoản cần xóa.
2. Hộp thoại xác nhận của trình duyệt sẽ hiển thị. Nhấn **"OK"** để đồng ý xóa.

---

### 1.2 Quản lý Lớp học & Nhập học viên hàng loạt
Nằm tại mục điều hướng **Lớp học** trên thanh điều hướng phụ.

#### A. Tạo lớp học mới:
1. Nhấn nút **"Thêm lớp học mới"**.
2. Điền **Tên lớp học** (ví dụ: `D5S-VB2A-ĐTHS4`).
3. Chọn **Kế hoạch học tập** (Khung chương trình Excel gán cho lớp này, ví dụ: `khht_dths.xlsx` hoặc `khht_qlhc.xlsx`).
4. Tích chọn giảng viên chủ nhiệm phụ trách lớp.
5. Nhấn **"Tạo lớp"**.

#### B. Nhập danh sách học viên hàng loạt từ Excel:
1. Trong danh sách lớp học, tìm lớp cần nhập học viên và nhấn **"Xem danh sách"**.
2. Bảng danh sách chi tiết học viên của lớp sẽ hiển thị phía dưới. Nhấn **"Tải file mẫu"** để tải về tệp Excel cấu trúc chuẩn.
3. Điền thông tin học viên vào file Excel đã tải về (gồm: Mã đăng nhập, Họ tên, Mật khẩu mặc định, Cấp bậc, Chức vụ...). Lưu file.
4. Nhấn nút **"Nhập Excel"**, chọn file Excel vừa điền thông tin và tải lên. Hệ thống sẽ tự động tạo hàng loạt tài khoản học viên và nạp bảng điểm khung học tập tương ứng.

#### C. Bật/Khóa trạng thái hàng loạt học viên trong lớp:
1. Tại bảng chi tiết danh sách học viên của lớp, nhấn nút **"Trạng thái (Hàng loạt)"**.
2. Hộp thoại xác nhận sẽ hỏi bạn muốn kích hoạt hay khóa:
   - Nhấn **OK** (Kích hoạt): Bật hoạt động cho toàn bộ học viên trong lớp.
   - Nhấn **Cancel** (Ngừng kích hoạt): Khóa toàn bộ tài khoản học viên trong lớp.

#### D. Sửa và Xóa lớp học:
- **Sửa**: Nhấn nút **"Sửa"** tại dòng lớp học để cập nhật tên lớp, đổi GVCN chủ nhiệm hoặc gán lại file Excel khung chương trình đào tạo.
- **Xóa**: Nhấn nút **"Xóa"** màu đỏ. Khi xóa lớp, hệ thống sẽ tự động gán trạng thái lớp học của các học viên thuộc lớp này thành *Trống* (không xóa tài khoản học viên).

---

### 1.3 Quản lý Chương trình Đào tạo khung
Nằm tại mục điều hướng **Chương trình học** trên thanh điều hướng phụ.

#### A. Thêm môn học khung chuẩn:
1. Chọn tệp chương trình đào tạo cần chỉnh sửa trong dropdown **"Quản lý Chương trình học"** (ví dụ: `courses.json` hoặc cấu trúc riêng biệt).
2. Nhấn nút **"+ Thêm môn học"**. Một dòng mới sẽ xuất hiện cuối bảng.
3. Nhập đầy đủ thông tin: *Mã môn*, *Tên môn*, *Tín chỉ*, *Số tiết*, *Khoa phụ trách* và *Học kỳ phân bổ* (ví dụ: `I`, `II`...).
4. Nhấn nút **"💾 Lưu thay đổi"** màu xanh để đồng bộ dữ liệu vào file JSON cấu hình của hệ thống.

#### B. Sửa môn học khung:
1. Click trực tiếp vào các ô nhập liệu của môn học tương ứng trong bảng để chỉnh sửa thông tin trực tiếp.
2. Nhấn **"💾 Lưu thay đổi"** để lưu lại.

#### C. Xóa môn học khung:
1. Nhấn nút **"Xóa"** màu đỏ tại cột cuối cùng của môn học tương ứng.
2. Nhấn **"💾 Lưu thay đổi"** để cập nhật cấu trúc file chương trình chuẩn.

---

### 1.4 Quản lý Lịch thi toàn trường
Nằm tại mục điều hướng **Lịch thi** trên thanh điều hướng phụ.

#### A. Nhập lịch thi từ Excel:
1. Nhấn nút **"Nhập dữ liệu từ Excel"**.
2. Chọn tệp lịch thi định dạng Excel chuẩn (`lichthi.xlsx`). Hệ thống sẽ tự động phân tích và import toàn bộ lịch thi của các lớp học vào cơ sở dữ liệu.

#### B. Thêm lịch thi thủ công:
1. Nhấn nút **"Thêm lịch thi thủ công"**. Một dòng trống mới sẽ xuất hiện ở đầu bảng lịch thi.
2. Điền đầy đủ thông tin thi: *Lớp học*, *Học phần*, *Ngày thi* (YYYY-MM-DD), *Buổi* (Sáng/Chiều), *Ca thi/Phòng*, *Cơ sở*.
3. Nhấn nút **"Lưu"** màu xanh ở cột cuối cùng để thêm bản ghi vào database.

#### C. Sửa và Xóa lịch thi:
- **Sửa**: Nhấn nút **"Sửa"** tại dòng lịch thi tương ứng, cập nhật thông tin trong các ô nhập liệu và nhấn **"Lưu"** để hoàn tất.
- **Xóa**: Nhấn nút **"Xóa"** màu đỏ để gỡ bỏ lịch thi đó khỏi hệ thống.

---

### 1.5 Đăng thông báo & Xem Nhật ký hệ thống
- **Đăng thông báo** (mục *Thông báo*): Điền tiêu đề, nội dung, chọn đối tượng nhận (*Tất cả*, *Học viên* hoặc *Giảng viên*), có thể lọc riêng cho một lớp cụ thể. Nhấn **"Gửi thông báo"**. Muốn gỡ bỏ thông báo, nhấn nút **"Thùng rác"** màu đỏ tại danh sách lịch sử thông báo đã gửi.
- **Xem Nhật ký** (mục *Nhật ký*): Xem biểu đồ phân tích hoạt động và bảng chi tiết logs. Sử dụng ô tìm kiếm và dropdown bộ lọc vai trò để truy vết các thao tác nhạy cảm (Đăng nhập, nhập điểm, xóa tài khoản...).

### 1.6 Quản lý lịch trực gác toàn trường & phê duyệt yêu cầu
Nằm tại Trang chủ -> chọn card **"🛡️ Lịch Trực & Ra Vào"** hoặc từ Sub Navigation Bar -> chọn **"Trực & Ra Vào"**.

#### A. Xem và Xếp lịch trực gác toàn trường:
1. Chọn tab **"📅 Lịch Trực Gác Lớp"**.
2. Sử dụng bộ lọc ngày hoặc nút mũi tên (◀ / ▶) để xem danh sách ca trực.
3. Chọn lớp từ dropdown **"Tất cả các lớp"** nếu muốn lọc chi tiết theo lớp.
4. Để xếp lịch trực mới: Nhấn **"➕ Thêm Lịch Gác Lớp"**, điền MSSV học viên, chọn ngày, ca trực, vị trí gác, chọn trạng thái *Đã duyệt*, rồi nhấn **"Lưu lịch gác"**.
5. Để sửa hoặc xóa ca trực gác: Sử dụng nút bút chì (sửa) hoặc nút thùng rác (xóa) tại cột Hành động.

#### B. Phê duyệt các yêu cầu ra vào cổng hoặc lịch gác của Trung đội trưởng gửi lên:
1. Từ Quản lý hệ thống -> thanh điều hướng phụ -> chọn **"Duyệt yêu cầu"** (hoặc truy cập trực tiếp danh sách yêu cầu chờ duyệt).
2. Hệ thống sẽ liệt kê các yêu cầu trực gác và ra vào cổng có trạng thái *Chờ phê duyệt*.
3. Nhấn **"Phê duyệt"** (màu xanh) hoặc **"Từ chối"** (màu đỏ) cho từng yêu cầu.

---

## 2. DÀNH CHO GIẢNG VIÊN

### 2.1 Giảng viên Chủ nhiệm (GVCN)
GVCN đăng nhập vào hệ thống để quản lý lớp học phụ trách:
1. Giao diện trang chủ sẽ hiển thị danh sách tất cả học viên thuộc các lớp do mình phụ trách chủ nhiệm.
2. GVCN sử dụng thanh tìm kiếm và bộ lọc lớp học để tìm nhanh học viên.
3. Click vào card thông tin của học viên bất kỳ để **Xem chi tiết hồ sơ**.
4. Khi đang xem hồ sơ học viên, GVCN có thể duyệt qua các tab: *Kế hoạch học tập*, *Kết quả học tập*, *Hoạt động Đoàn*, *Khen thưởng* của học viên đó để theo dõi kết quả thi đua và học vụ.
5. Nhấn nút **"← Trở lại Quản trị"** ở góc trên cùng để quay lại danh sách lớp chủ nhiệm.

### 2.2 Giảng viên Bộ môn / Khoa
Giảng viên bộ môn/khoa đăng nhập để nhập điểm môn học do khoa mình phụ trách và quản lý tài liệu Thư viện:
1. Hệ thống tự động nhận diện Khoa của giảng viên và hiển thị phân hệ nhập điểm (**lecturer-grades-screen**) cũng như Thư viện số.
2. Lọc danh sách lớp học cần nhập điểm bằng dropdown **"Lớp học"**.
3. Chọn môn học cần nhập điểm từ dropdown **"Môn học"** (chỉ hiển thị những môn do khoa của giảng viên phụ trách).
4. Danh sách học viên của lớp đã chọn sẽ hiển thị. Nhập điểm tổng kết (hệ 10) trực tiếp vào ô nhập liệu tương ứng của từng học viên.
5. Nhấn nút **"Cập nhật bảng điểm"** ở góc phải để lưu toàn bộ điểm số vào cơ sở dữ liệu. Hệ thống sẽ tự động quy đổi điểm chữ và hệ 4 cho từng học viên.
6. **Thư viện số**: Giảng viên Khoa có thể truy cập hệ thống Thư viện số PPU để thêm/đề xuất sách chuyên ngành mới cho khoa mình, phục vụ mục đích giảng dạy và lưu trữ.

### 2.3 Cán bộ Thư viện
Tài khoản mang vai trò `thuvien` (Cán bộ Thư viện) thực hiện quản lý kho sách và mượn trả:
1. Có đặc quyền quản lý cao nhất đối với Thư viện số PPU.
2. Quản lý kho sách: Thêm đầu sách mới, chỉnh sửa thông tin sách, thay đổi trạng thái hoặc phân loại (Sách Bình thường / Sách Mật).
3. Quản lý mượn/trả: Kiểm duyệt các yêu cầu đăng ký mượn sách từ học viên, đánh dấu trạng thái Đang mượn, và xác nhận Đã trả sách.
4. Theo dõi hệ thống biểu đồ tổng quan về đầu sách và trạng thái mượn trả theo thời gian thực.

### 2.4 Phê duyệt các yêu cầu và xếp lịch gác lớp (Dành cho GVCN)
GVCN đăng nhập và quản lý lịch trực gác lớp mình chủ nhiệm, đồng thời duyệt các yêu cầu của học viên:

#### A. Phê duyệt yêu cầu chờ duyệt:
1. Tại màn hình chính của giảng viên (GVCN), chọn tab **"Phê duyệt yêu cầu"** (nằm trên menu tab cùng với danh sách học viên).
2. Hệ thống hiển thị 4 nhóm yêu cầu chờ duyệt dưới dạng bảng:
   - **Hoạt động Đoàn**: Minh chứng tham gia hoạt động Đoàn.
   - **Khen thưởng thi đua**: Minh chứng giấy khen/quyết định.
   - **Lịch trực gác lớp**: Các ca trực gác do Trung đội trưởng tự xếp cho học viên trong lớp.
   - **Phiếu ra vào cổng**: Các phiếu xin ra ngoài do học viên tự đăng ký.
3. GVCN kiểm tra thông tin, ảnh minh chứng (nếu có), nhấn nút **"Duyệt"** (để phê chuẩn) hoặc **"Từ chối"** (để bác bỏ). Yêu cầu sau khi duyệt sẽ tự động cập nhật trạng thái hoạt động thực tế của học viên.

#### B. Xếp lịch trực gác lớp chủ nhiệm:
1. Vào Trang chủ -> chọn card **"🛡️ Lịch Trực & Ra Vào"**.
2. Chọn tab **"📅 Lịch Trực Gác Lớp"**.
3. Chọn lớp chủ nhiệm từ dropdown bộ lọc lớp.
4. Nhấn nút **"➕ Thêm Lịch Gác Lớp"** -> Nhập MSSV học viên lớp mình, chọn ngày, ca trực, vị trí gác, trạng thái mặc định *Đã duyệt* -> nhấn **"Lưu lịch gác"**.

---

## 3. DÀNH CHO HỌC VIÊN

Học viên đăng nhập bằng tài khoản cá nhân do Admin cung cấp để theo dõi và quản lý toàn bộ lộ trình học tập.

### 3.1 Cập nhật điểm & Giả lập điểm mục tiêu
Nằm tại mục **Kết quả học tập** hoặc **Kế hoạch học tập** trên thanh điều hướng phụ.

#### A. Cập nhật điểm thực tế:
1. Tại bảng danh sách môn học theo từng học kỳ, tìm môn học đã có điểm.
2. Thay đổi trạng thái môn học thành **"Đã hoàn thành"** và nhập điểm tổng kết hệ 10 (ví dụ: `8.2`) vào ô **Điểm tổng kết**.
3. Nhấn nút cập nhật / Lưu. Hệ thống sẽ ngay lập tức quy đổi điểm chữ (`B`), điểm hệ 4 (`3.0`) và tự động tính toán lại GPA học kỳ cũng như CGPA tích lũy toàn khóa học của bạn ở bảng thống kê phía trên.

#### B. Giả lập điểm số để đạt GPA mục tiêu:
1. Tại khu vực thống kê đầu trang Kết quả học tập, nhập số **GPA mục tiêu** bạn mong muốn đạt được khi ra trường (ví dụ: `3.20`).
2. Nhấn nút **"Giả lập GPA mục tiêu"**.
3. Hệ thống sẽ phân tích số tín chỉ bạn đã tích lũy và đưa ra tính toán thông minh: thông báo bạn cần đạt điểm số trung bình tối thiểu bao nhiêu (hệ 4) cho tất cả các môn học chưa học còn lại để cán mốc mục tiêu đề ra.

---

### 3.2 Quản lý Học phần tự chọn (Môn tự do)
Học viên có thể tự thêm các môn học tự chọn ngoài khung chương trình đào tạo chuẩn 84 tín chỉ.

#### A. Thêm môn tự chọn:
1. Nhấn nút **"+ Thêm môn tự chọn"** tại góc trên bảng Kế hoạch học tập.
2. Nhập thông tin môn học: *Mã môn*, *Tên môn học*, *Số tín chỉ*, *Số tiết*, *Khoa phụ trách*, *Học kỳ đăng ký học*.
3. Nhấn **"Thêm môn học"**. Môn học tự chọn sẽ được hiển thị kèm nhãn màu cam `Tự chọn` để phân biệt với môn chuẩn.

#### B. Sửa và Xóa môn tự chọn:
- **Sửa**: Đổi trực tiếp trạng thái, điểm số của môn tự chọn trong bảng điểm học kỳ.
- **Xóa**: Nhấn nút **"Xóa"** (biểu tượng thùng rác hoặc nút xóa tương ứng) bên cạnh môn học tự chọn để gỡ bỏ hoàn toàn khỏi bảng điểm cá nhân.

---

### 3.3 Quản lý Hoạt động Đoàn thanh niên
Nằm tại mục **Hoạt động Đoàn** trên thanh điều hướng phụ.

#### A. Đăng ký hoạt động Đoàn mới:
1. Nhấn nút **"Đăng ký hoạt động mới"**.
2. Điền thông tin phong trào: *Tên hoạt động*, *Đơn vị tổ chức*, *Ngày đăng ký*.
3. Chọn trạng thái: *Chưa tham gia* hoặc *Đã tham gia*.
4. Nhấn **"Lưu hoạt động"**.

#### B. Cập nhật hoạt động & Tải lên ảnh minh chứng:
1. Tìm hoạt động Đoàn cần cập nhật trong danh sách, nhấn nút **"Chỉnh sửa"** (biểu tượng bút chì).
2. Thay đổi thông tin, ngày tham gia thực tế, chuyển trạng thái thành *Đã tham gia*.
3. Nhấn vào vùng tải ảnh minh chứng để chọn ảnh minh chứng thực tế hoạt động từ thiết bị (hỗ trợ định dạng ảnh `.jpg`, `.png`).
4. Nhấn **"Lưu thay đổi"**. Ảnh minh chứng sẽ được lưu và hiển thị dạng xem trước (preview) thu nhỏ bên cạnh thông tin hoạt động.

#### C. Xóa hoạt động Đoàn:
1. Nhấn nút **"Xóa"** (biểu tượng thùng rác màu đỏ) tại dòng hoạt động Đoàn.
2. Xác nhận xóa. Hệ thống sẽ tự động giải phóng bộ nhớ bằng cách xóa cả file ảnh minh chứng đã tải lên máy chủ.

---

### 3.4 Quản lý thành tích Thi đua Khen thưởng
Nằm tại mục **Khen thưởng** trên thanh điều hướng phụ.

#### A. Ghi nhận khen thưởng mới:
1. Nhấn nút **"Ghi nhận khen thưởng mới"**.
2. Điền thông tin thành tích: *Tên danh hiệu/Bằng khen/Giấy khen*, *Đơn vị cấp quyết định*, *Ngày quyết định*, *Số hiệu quyết định*.
3. Nhấn **"Lưu thành tích"**.

#### B. Sửa đổi thông tin & Tải lên ảnh quyết định:
1. Nhấn nút **"Chỉnh sửa"** bên cạnh dòng thành tích thi đua khen thưởng tương ứng.
2. Chỉnh sửa thông tin quyết định và chọn ảnh chụp bằng khen/quyết định minh chứng để tải lên hệ thống.
3. Nhấn **"Lưu thay đổi"**.

#### C. Xóa thành tích khen thưởng:
1. Nhấn nút **"Xóa"** (biểu tượng thùng rác) bên cạnh thành tích tương ứng.
2. Xác nhận xóa để gỡ bỏ thành tích và giải phóng tệp ảnh đính kèm khỏi máy chủ.

---

### 3.5 Tra cứu Thời khóa biểu & Lịch thi
- **Thời khóa biểu** (mục *Thời khóa biểu*): Nhập tên lớp học của bạn vào ô tìm kiếm hoặc chọn lớp từ dropdown gợi ý để tra cứu lịch học từng tuần, phòng học, giáo viên dạy. Sử dụng tính năng **"Ghim lớp học của tôi"** để hệ thống tự động tải thời khóa biểu của lớp bạn ngay khi mở phân hệ này ở các lần sau.
- **Lịch thi** (mục Lịch thi trên thanh subnav học viên hoặc mục lịch thi trong Trang chủ): Hệ thống tự động lọc theo lớp học của bạn để hiển thị chính xác danh sách các ca thi, ngày thi, phòng thi, số báo danh và cơ sở tổ chức thi sắp tới để bạn chuẩn bị.

### 3.6 Xem lịch trực gác cá nhân & đăng ký ra vào cổng
Học viên tra cứu lịch trực gác cá nhân hằng ngày và đăng ký phiếu ra vào cổng khi cần ra ngoài đơn vị:

#### A. Xem lịch trực gác và phiếu ra ngoài trong ngày tại Trang chủ:
1. Sau khi đăng nhập, tại màn hình **Trang chủ** (Trang chủ học viên), phần **"Tiện ích hôm nay"** sẽ hiển thị:
   - **Lịch trực gác hôm nay**: Ca trực và vị trí gác nếu đồng chí có lịch gác đã duyệt.
   - **Đăng ký ra vào hôm nay**: Thông tin giờ giấc, lý do và trạng thái phiếu xin ra ngoài trong ngày.

#### B. Tự đăng ký ra vào cổng đơn vị:
1. Vào Trang chủ -> chọn card **"🛡️ Lịch Trực & Ra Vào"** -> Chọn tab **"🚪 Đăng Ký Ra Vào Cổng"**.
2. Nhấn nút **"➕ Đăng Ký Ra Vào"**.
3. Điền các thông tin: Ngày ra, Giờ ra dự kiến, Giờ vào dự kiến, Lý do ra ngoài. (MSSV mặc định được điền là MSSV của đồng chí và không thể chỉnh sửa).
4. Nhấn **"Lưu đăng ký"**. Trạng thái phiếu sẽ là *Chờ phê duyệt* và gửi tới GVCN của đồng chí.
5. Học viên có thể tự sửa đổi hoặc xóa phiếu đăng ký của mình khi phiếu đang ở trạng thái *Chờ phê duyệt*.

#### C. Đối với Trung đội trưởng / Trung đội phó (Cán bộ lớp):
1. **Xếp lịch trực gác lớp**: TĐT/TĐP được hiện nút **"➕ Thêm Lịch Gác Lớp"** ở tab Lịch trực gác. Nhấn nút để xếp lịch gác cho học viên cùng lớp, trạng thái sau khi xếp là *Chờ phê duyệt* (chờ GVCN duyệt thông qua). TĐT/TĐP có quyền sửa/xóa các ca trực gác này.
2. **Đăng ký ra ngoài thay học viên**: TĐT/TĐP được phép sửa trường MSSV khi đăng ký ra vào cổng để đăng ký phiếu ra ngoài cho học viên khác thuộc lớp mình quản lý.
3. **Ghi nhận thời gian ra/vào thực tế**: Khi học viên ra/vào qua cổng gác vệ binh, TĐT/TĐP có quyền nhấn nút Sửa phiếu ra vào của học viên trong lớp để điền **Giờ ra thực tế** và **Giờ vào thực tế** nhằm quản lý quân số chính xác.
