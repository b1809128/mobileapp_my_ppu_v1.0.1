/**
 * my_ppu - Phân hệ Thư viện số (Digital Library Module)
 * Quản lý giao diện, sự kiện và liên kết API của Thư viện
 */

let libraryBooks = [];
let libraryLoans = [];
let activeLibraryTab = 'catalog';


function isPlatoonLeader(user) {
    if (!user) return false;
    const pos = (user.position || '').toLowerCase();
    return pos.includes('trung đội trưởng') || pos.includes('trung đội phó');
}

function isLibraryOfficer(user) {
    if (!user) return false;
    return user.student_id === 'thuvien';
}

// ─── KHỞI TẠO MÀN HÌNH THƯ VIỆN SỐ ───
function initLibraryScreen() {
    const user = state.sessionUser;
    if (!user) return;

    const libAdminTabBtn = document.getElementById('lib-admin-tab-btn');
    const libOfficerActions = document.getElementById('lib-officer-actions');
    const btnShowAddBook = document.getElementById('btn-show-add-book');

    const isOfficer = isLibraryOfficer(user);
    const isGvDept = user.role === 'lecturer' && !!user.department;

    if (isOfficer) {
        if (libAdminTabBtn) libAdminTabBtn.style.display = 'inline-block';
        if (libOfficerActions) libOfficerActions.style.display = 'inline-block';
        if (btnShowAddBook) {
            btnShowAddBook.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg> Thêm sách mới
            `;
        }
        switchLibraryTab('admin-portal');
    } else if (isGvDept) {
        if (libAdminTabBtn) libAdminTabBtn.style.display = 'none';
        if (libOfficerActions) libOfficerActions.style.display = 'inline-block';
        if (btnShowAddBook) {
            btnShowAddBook.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg> Đề xuất sách mới
            `;
        }
        switchLibraryTab('catalog');
    } else {
        if (libAdminTabBtn) libAdminTabBtn.style.display = 'none';
        if (libOfficerActions) libOfficerActions.style.display = 'none';
        switchLibraryTab('catalog');
    }

    setupLibraryEventListeners();
    loadLibraryData();
}

// ─── THIẾT LẬP CÁC SỰ KIỆN TƯƠNG TÁC ───
function setupLibraryEventListeners() {
    // 1. Chuyển tab nội bộ
    document.querySelectorAll('#library-tabs-container .tab-btn').forEach(btn => {
        btn.onclick = (e) => {
            const tabName = btn.dataset.tab;
            switchLibraryTab(tabName);
        };
    });

    // 2. Bộ lọc tìm kiếm sách trong catalog
    const searchInput = document.getElementById('lib-search-input');
    const filterSecurity = document.getElementById('lib-filter-security');
    const filterDept = document.getElementById('lib-filter-department');

    if (searchInput) {
        searchInput.oninput = () => filterAndRenderBooks();
    }
    if (filterSecurity) {
        filterSecurity.onchange = () => filterAndRenderBooks();
    }
    if (filterDept) {
        filterDept.onchange = () => filterAndRenderBooks();
    }

    // 3. Mở modal thêm sách mới (Dành cho cán bộ thuvien và đề xuất sách mới của giảng viên khoa)
    const btnShowAddBook = document.getElementById('btn-show-add-book');
    if (btnShowAddBook) {
        btnShowAddBook.onclick = () => {
            const user = state.sessionUser;
            document.getElementById('form-book-manage').reset();
            document.getElementById('manage-book-id').value = '';
            document.getElementById('manage-book-code').readOnly = false;
            document.getElementById('manage-book-code').style.background = '#ffffff';
            
            const isOfficer = isLibraryOfficer(user);
            const isGvDept = user && user.role === 'lecturer' && !!user.department;
            
            const deptSelect = document.getElementById('manage-book-dept');
            if (isGvDept) {
                document.getElementById('modal-book-title').innerText = 'Đề Xuất Sách Mới';
                const depts = user.department.split(',').map(d => d.trim()).filter(Boolean);
                if (depts.length > 0) {
                    deptSelect.value = mapDeptAbbreviation(depts[0]);
                }
                deptSelect.disabled = true;
                deptSelect.style.background = '#f1f5f9';
                deptSelect.style.cursor = 'not-allowed';
            } else {
                document.getElementById('modal-book-title').innerText = 'Thêm Sách / Tài Liệu Mới';
                deptSelect.disabled = false;
                deptSelect.style.background = '#ffffff';
                deptSelect.style.cursor = 'default';
            }
            showModal('modal-book-manage');
        };
    }

    // 4. Submit form Đăng ký Mượn sách
    const formBookLoan = document.getElementById('form-book-loan');
    if (formBookLoan) {
        formBookLoan.onsubmit = async (e) => {
            e.preventDefault();
            const loanData = {
                book_id: parseInt(document.getElementById('loan-book-id').value),
                borrow_qty: parseInt(document.getElementById('loan-qty').value),
                borrowing_unit: document.getElementById('loan-unit').value.trim(),
                request_borrow_date: document.getElementById('loan-borrow-date').value,
                request_return_date: document.getElementById('loan-return-date').value
            };

            try {
                const res = await API.createBookLoan(loanData);
                showToast(res.message || 'Đăng ký mượn sách thành công!');
                closeAllModals();
                loadLibraryData();
            } catch (err) {
                showToast(err.message, 'error');
            }
        };
    }

    // 5. Submit form Quản lý Sách (Thêm / Sửa)
    const formBookManage = document.getElementById('form-book-manage');
    if (formBookManage) {
        formBookManage.onsubmit = async (e) => {
            e.preventDefault();
            const bookId = document.getElementById('manage-book-id').value;
            const bookData = {
                book_code: document.getElementById('manage-book-code').value.trim().toUpperCase(),
                title: document.getElementById('manage-book-title-input').value.trim(),
                security_level: document.getElementById('manage-book-security').value,
                total_qty: parseInt(document.getElementById('manage-book-qty').value),
                shelf_location: document.getElementById('manage-book-location').value.trim(),
                department: document.getElementById('manage-book-dept').value
            };

            try {
                let res;
                if (bookId) {
                    res = await API.updateBook(bookId, bookData);
                    showToast(res.message || 'Cập nhật thông tin sách thành công!');
                } else {
                    res = await API.createBook(bookData);
                    showToast(res.message || 'Thêm sách mới thành công!');
                }
                closeAllModals();
                loadLibraryData();
            } catch (err) {
                showToast(err.message, 'error');
            }
        };
    }
}

// ─── CHUYỂN TAB ───
function switchLibraryTab(tabName) {
    activeLibraryTab = tabName;
    
    // Đổi trạng thái active nút bấm
    document.querySelectorAll('#library-tabs-container .tab-btn').forEach(btn => {
        if (btn.dataset.tab === tabName) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Ẩn/hiện bộ lọc
    const catalogFilters = document.getElementById('lib-catalog-filters');
    if (tabName === 'catalog') {
        catalogFilters.style.display = 'flex';
    } else {
        catalogFilters.style.display = 'none';
    }

    // Ẩn/hiện nội dung tab
    document.querySelectorAll('.lib-tab-content').forEach(content => {
        if (content.id === `lib-tab-content-${tabName}`) {
            content.style.display = 'block';
        } else {
            content.style.display = 'none';
        }
    });

    // Tải dữ liệu tương ứng khi đổi tab
    if (tabName === 'catalog') {
        loadLibraryBooks();
    } else if (tabName === 'my-loans') {
        loadLibraryLoans();
    } else if (tabName === 'admin-portal') {
        loadLibraryAdminPortal();
    }
}

// ─── TẢI DỮ LIỆU TỔNG THỂ ───
async function loadLibraryData() {
    try {
        // Cập nhật thống kê sơ bộ (gọi đồng thời hai bảng sách và mượn)
        const books = await API.getBooks();
        const loans = await API.getBookLoans();

        // 1. Thống kê sách
        const totalBooks = books.length;
        const normalBooks = books.filter(b => b.security_level === 'Bình thường').length;
        const confidentialBooks = books.filter(b => b.security_level === 'Mật').length;

        document.getElementById('lib-stat-total-books').innerText = totalBooks;
        
        const pctNormal = totalBooks > 0 ? Math.round((normalBooks / totalBooks) * 100) : 0;
        const pctConfidential = totalBooks > 0 ? Math.round((confidentialBooks / totalBooks) * 100) : 0;
        
        const elBarNormal = document.getElementById('chart-bar-lib-normal');
        const elStatNormal = document.getElementById('stat-val-lib-normal');
        if (elBarNormal) elBarNormal.style.width = `${pctNormal}%`;
        if (elStatNormal) elStatNormal.innerText = `${normalBooks} (${pctNormal}%)`;
        
        const elBarConfidential = document.getElementById('chart-bar-lib-confidential');
        const elStatConfidential = document.getElementById('stat-val-lib-confidential');
        if (elBarConfidential) elBarConfidential.style.width = `${pctConfidential}%`;
        if (elStatConfidential) elStatConfidential.innerText = `${confidentialBooks} (${pctConfidential}%)`;

        // 2. Thống kê mượn trả
        const pendingLoans = loans.filter(l => l.status === 'Chờ phê duyệt').length;
        const activeLoans = loans.filter(l => l.status === 'Đã duyệt mượn').length;
        const returnedLoans = loans.filter(l => l.status === 'Đã trả').length;
        
        const totalLoans = loans.length;
        const elTotalLoans = document.getElementById('lib-stat-total-loans');
        if (elTotalLoans) elTotalLoans.innerText = totalLoans;

        const pctPending = totalLoans > 0 ? Math.round((pendingLoans / totalLoans) * 100) : 0;
        const pctActive = totalLoans > 0 ? Math.round((activeLoans / totalLoans) * 100) : 0;
        const pctReturned = totalLoans > 0 ? Math.round((returnedLoans / totalLoans) * 100) : 0;

        const elBarPending = document.getElementById('chart-bar-lib-pending-loans');
        const elStatPending = document.getElementById('stat-val-lib-pending-loans');
        if (elBarPending) elBarPending.style.width = `${pctPending}%`;
        if (elStatPending) elStatPending.innerText = `${pendingLoans} (${pctPending}%)`;
        
        const elBarActive = document.getElementById('chart-bar-lib-active-loans');
        const elStatActive = document.getElementById('stat-val-lib-active-loans');
        if (elBarActive) elBarActive.style.width = `${pctActive}%`;
        if (elStatActive) elStatActive.innerText = `${activeLoans} (${pctActive}%)`;
        
        const elBarReturned = document.getElementById('chart-bar-lib-returned-loans');
        const elStatReturned = document.getElementById('stat-val-lib-returned-loans');
        if (elBarReturned) elBarReturned.style.width = `${pctReturned}%`;
        if (elStatReturned) elStatReturned.innerText = `${returnedLoans} (${pctReturned}%)`;

        // Lưu dữ liệu vào cache để lọc offline
        libraryBooks = books;
        libraryLoans = loans;

        // Render tab hiện tại
        if (activeLibraryTab === 'catalog') {
            renderBooksTable(libraryBooks);
        } else if (activeLibraryTab === 'my-loans') {
            renderLoansTable(libraryLoans);
        } else if (activeLibraryTab === 'admin-portal') {
            renderAdminPortal(libraryLoans);
        }
    } catch (err) {
        console.error('Lỗi khi tải dữ liệu thư viện:', err);
    }
}

// ─── LOẠT HÀM DÀNH CHO TAB KHO SÁCH (CATALOG) ───
async function loadLibraryBooks() {
    try {
        const query = document.getElementById('lib-search-input').value.trim();
        const security = document.getElementById('lib-filter-security').value;
        const dept = document.getElementById('lib-filter-department').value;
        
        const books = await API.getBooks(query, security, dept);
        libraryBooks = books;
        renderBooksTable(libraryBooks);
    } catch (err) {
        showToast('Không thể tải danh sách sách.', 'error');
    }
}

function filterAndRenderBooks() {
    const query = document.getElementById('lib-search-input').value.trim().toLowerCase();
    const security = document.getElementById('lib-filter-security').value;
    const dept = document.getElementById('lib-filter-department').value;

    let filtered = libraryBooks;

    if (query) {
        filtered = filtered.filter(b => 
            b.book_code.toLowerCase().includes(query) || 
            b.title.toLowerCase().includes(query)
        );
    }
    if (security) {
        filtered = filtered.filter(b => b.security_level === security);
    }
    if (dept) {
        filtered = filtered.filter(b => b.department === dept);
    }

    renderBooksTable(filtered);
}

function renderBooksTable(books) {
    const container = document.getElementById('lib-catalog-cards');
    if (!container) return;
    container.innerHTML = '';

    if (books.length === 0) {
        container.innerHTML = '<div class="empty-state">Không tìm thấy sách nào phù hợp.</div>';
        return;
    }

    const currUser = state.sessionUser;

    books.forEach(book => {
        const card = document.createElement('div');
        card.className = 'course-card book-card card';
        
        // Độ mật badge
        let securityBadge = '';
        let securityClass = '';
        if (book.security_level === 'Mật') {
            securityBadge = 'MẬT';
            securityClass = 'fail';
        } else {
            securityBadge = 'THƯỜNG';
            securityClass = 'completed';
        }

        // Tình trạng số lượng khả dụng
        const isOutOfStock = book.available_qty <= 0;
        const qtyDisplay = `<strong style="color: ${isOutOfStock ? 'var(--accent-red)' : 'var(--gov-green-dark)'}">${book.available_qty}</strong> / ${book.total_qty}`;

        // Cấu hình nút Hành động
        let actionBtnHtml = '';
        if (isLibraryOfficer(currUser)) {
            // Tài khoản thuvien chuyên trách có nút Sửa & Xóa
            actionBtnHtml = `
                <button class="btn btn-secondary btn-sm" onclick="openEditBookModal(${book.id})">Sửa</button>
                <button class="btn btn-danger btn-sm" onclick="deleteBook(${book.id})">Xóa</button>
            `;
        } else if (currUser && currUser.role === 'lecturer' && !!currUser.department && book.status === 'Chờ phê duyệt') {
            // Nếu là GV bộ môn và sách này là sách đề xuất Chờ phê duyệt thuộc khoa của họ
            const userDepts = currUser.department.split(',').map(d => d.trim()).filter(Boolean);
            const userFullDepts = userDepts.map(d => mapDeptAbbreviation(d));
            if (userDepts.includes(book.department) || userFullDepts.includes(book.department)) {
                actionBtnHtml = `
                    <button class="btn btn-secondary btn-sm" onclick="openEditBookModal(${book.id})">Sửa</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteBook(${book.id})">Xóa</button>
                `;
            } else {
                actionBtnHtml = `<span class="text-muted" style="font-size:11px;">Chờ duyệt</span>`;
            }
        } else {
            // Tài khoản học viên hoặc giảng viên
            const isMật = book.security_level === 'Mật';
            const canBorrow = !isMật || isPlatoonLeader(currUser) || (currUser && currUser.role === 'lecturer');

            if (book.status === 'Chờ phê duyệt') {
                actionBtnHtml = `<span class="text-muted" style="font-size:11px;">Chờ duyệt</span>`;
            } else if (isOutOfStock) {
                actionBtnHtml = `<button class="btn btn-secondary" style="font-size:11px; padding:4px 8px; cursor:not-allowed; opacity:0.6;" disabled>Hết sách</button>`;
            } else if (!canBorrow) {
                actionBtnHtml = `
                    <button class="btn btn-secondary" style="font-size:11px; padding:4px 8px; cursor:not-allowed; opacity:0.6; display:inline-flex; align-items:center; gap:4px;" disabled title="Chỉ cán bộ trung đội và giảng viên được mượn tài liệu mật">
                        🔒 Khóa mượn
                    </button>
                `;
            } else {
                actionBtnHtml = `
                    <button class="btn btn-primary" style="font-size:11px; padding:6px 12px; font-weight:700;" onclick="openBorrowModal(${book.id})">
                        Mượn sách
                    </button>
                `;
            }
        }

        const statusBadge = book.status === 'Chờ phê duyệt' ? ' <span class="status-badge" style="background: #fff3e0; color: #e65100; border: 1px solid #ffe0b2; font-size: 10px; padding: 2px 6px; font-weight: 700; margin-left: 6px;">CHỜ PHÊ DUYỆT</span>' : '';
        
        card.innerHTML = `
            <div class="card-header">
                <span class="semester-tag">${book.book_code}</span>
                <div style="display: flex; gap: 4px; align-items: center;">
                    ${statusBadge}
                    <span class="tag tag-${securityClass}">${securityBadge}</span>
                </div>
            </div>
            <div class="course-name-title" style="margin-bottom: 8px;">${book.title}</div>
            <div class="card-details-grid">
                <div class="detail-item">
                    <span class="detail-label">SL khả dụng</span>
                    <span class="detail-val">${qtyDisplay}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Vị trí Kệ</span>
                    <span class="detail-val">${book.shelf_location || '--'}</span>
                </div>
                <div class="detail-item full-width">
                    <span class="detail-label">Khoa phụ trách</span>
                    <span class="detail-val" style="font-size:12.5px; color:var(--text-secondary);">${book.department}</span>
                </div>
            </div>
            <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px;">
                ${actionBtnHtml}
            </div>
        `;
        container.appendChild(card);
    });
}

// ─── LOẠT HÀM DÀNH CHO TAB LỊCH SỬ MƯỢN TRẢ ───
async function loadLibraryLoans() {
    try {
        const loans = await API.getBookLoans();
        libraryLoans = loans;
        renderLoansTable(libraryLoans);
    } catch (err) {
        showToast('Không thể tải lịch sử mượn trả.', 'error');
    }
}

function renderLoansTable(loans) {
    const container = document.getElementById('lib-loan-cards');
    if (!container) return;
    container.innerHTML = '';

    if (loans.length === 0) {
        container.innerHTML = '<div class="empty-state">Đồng chí chưa đăng ký mượn sách nào.</div>';
        return;
    }

    const currUser = state.sessionUser;

    loans.forEach(loan => {
        const card = document.createElement('div');
        card.className = 'course-card loan-card card';

        // Render trạng thái badge
        let statusBadge = '';
        let statusClass = '';
        if (loan.status === 'Chờ phê duyệt') {
            statusBadge = 'Chờ duyệt';
            statusClass = 'in-progress';
        } else if (loan.status === 'Đã duyệt mượn') {
            statusBadge = 'Đang mượn';
            statusClass = 'completed';
        } else if (loan.status === 'Đã trả') {
            statusBadge = 'Đã trả';
            statusClass = 'completed';
        } else if (loan.status === 'Từ chối') {
            statusBadge = 'Từ chối';
            statusClass = 'fail';
        }

        // Render nút Hành động (Hủy yêu cầu nếu chờ duyệt)
        let actionBtnHtml = '';
        const isOwner = loan.user_id === currUser.id;
        const isOfficer = isLibraryOfficer(currUser);

        if (isOfficer) {
            actionBtnHtml = `
                <button class="btn btn-danger btn-sm" onclick="deleteLoan(${loan.id})">
                    Xóa phiếu
                </button>
            `;
        } else if (isOwner && loan.status === 'Chờ phê duyệt') {
            actionBtnHtml = `
                <button class="btn btn-danger btn-sm" onclick="deleteLoan(${loan.id})">
                    Hủy mượn
                </button>
            `;
        }

        card.innerHTML = `
            <div class="card-header">
                <span class="semester-tag">Phiếu #${loan.id}</span>
                <span class="tag tag-${statusClass}">${statusBadge}</span>
            </div>
            <div class="course-name-title" style="margin-bottom: 8px;">${loan.book_title}</div>
            <div class="card-details-grid">
                <div class="detail-item">
                    <span class="detail-label">Mã sách</span>
                    <span class="detail-val font-monospace font-weight-bold">${loan.book_code}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Số lượng</span>
                    <span class="detail-val font-weight-bold" style="color: var(--gov-green-dark);">${loan.borrow_qty}</span>
                </div>
                <div class="detail-item full-width">
                    <span class="detail-label">Người mượn</span>
                    <span class="detail-val"><strong>${loan.borrower_name}</strong> (${loan.borrower_sid} - ${loan.borrower_class})</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Ngày mượn</span>
                    <span class="detail-val font-monospace">${loan.request_borrow_date}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Hạn trả</span>
                    <span class="detail-val font-monospace">${loan.request_return_date}</span>
                </div>
                <div class="detail-item full-width">
                    <span class="detail-label">Ngày trả thực tế</span>
                    <span class="detail-val font-monospace">${loan.actual_return_date || '<span class="text-muted">-</span>'}</span>
                </div>
            </div>
            ${actionBtnHtml ? `
                <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px;">
                    ${actionBtnHtml}
                </div>
            ` : ''}
        `;
        container.appendChild(card);
    });
}

// ─── LOẠT HÀM DÀNH CHO TAB QUẢN TRỊ DUYỆT MƯỢN TRẢ (ADMIN PORTAL) ───
async function loadLibraryAdminPortal() {
    try {
        const loans = await API.getBookLoans();
        libraryLoans = loans;
        renderAdminPortal(libraryLoans);
    } catch (err) {
        showToast('Không thể tải dữ liệu quản trị thư viện.', 'error');
    }
}

function renderAdminPortal(loans) {
    const pendingContainer = document.getElementById('lib-admin-pending-cards');
    const activeContainer = document.getElementById('lib-admin-active-cards');

    if (pendingContainer) pendingContainer.innerHTML = '';
    if (activeContainer) activeContainer.innerHTML = '';

    const pendingLoans = loans.filter(l => l.status === 'Chờ phê duyệt');
    const activeLoans = loans.filter(l => l.status === 'Đã duyệt mượn');

    // 1. Render danh sách chờ duyệt
    if (pendingContainer) {
        if (pendingLoans.length === 0) {
            pendingContainer.innerHTML = '<div class="empty-state">Không có yêu cầu mượn sách nào cần phê duyệt.</div>';
        } else {
            pendingLoans.forEach(loan => {
                const card = document.createElement('div');
                card.className = 'course-card loan-card card';
                card.innerHTML = `
                    <div class="card-header">
                        <span class="semester-tag">Mã phiếu: #${loan.id}</span>
                        <span class="tag tag-in-progress">Chờ duyệt</span>
                    </div>
                    <div class="course-name-title" style="margin-bottom: 8px;">${loan.book_title}</div>
                    <div class="card-details-grid">
                        <div class="detail-item">
                            <span class="detail-label">Mã sách</span>
                            <span class="detail-val font-monospace font-weight-bold">${loan.book_code}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">SL mượn</span>
                            <span class="detail-val font-weight-bold">${loan.borrow_qty}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Người mượn</span>
                            <span class="detail-val"><strong>${loan.borrower_name}</strong></span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Đơn vị</span>
                            <span class="detail-val">${loan.borrowing_unit}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Ngày mượn</span>
                            <span class="detail-val font-monospace">${loan.request_borrow_date}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Hạn trả</span>
                            <span class="detail-val font-monospace">${loan.request_return_date}</span>
                        </div>
                    </div>
                    <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px;">
                        <button class="btn btn-primary btn-sm" style="background:var(--gov-green);" onclick="processLoan(${loan.id}, 'approve_borrow')">Duyệt mượn</button>
                        <button class="btn btn-danger btn-sm" onclick="processLoan(${loan.id}, 'reject')">Từ chối</button>
                    </div>
                `;
                pendingContainer.appendChild(card);
            });
        }
    }

    // 2. Render danh sách đề xuất sách mới chờ phê duyệt
    const proposalsContainer = document.getElementById('lib-admin-book-proposals-cards');
    if (proposalsContainer) {
        proposalsContainer.innerHTML = '';
        const pendingProposals = libraryBooks.filter(b => b.status === 'Chờ phê duyệt');

        if (pendingProposals.length === 0) {
            proposalsContainer.innerHTML = '<div class="empty-state">Không có đề xuất sách mới nào đang chờ duyệt.</div>';
        } else {
            pendingProposals.forEach(book => {
                const card = document.createElement('div');
                card.className = 'course-card book-card card';
                
                let securityBadge = '';
                let securityClass = '';
                if (book.security_level === 'Mật') {
                    securityBadge = 'MẬT';
                    securityClass = 'fail';
                } else {
                    securityBadge = 'THƯỜNG';
                    securityClass = 'completed';
                }

                card.innerHTML = `
                    <div class="card-header">
                        <span class="semester-tag">Mã sách: ${book.book_code}</span>
                        <span class="tag tag-${securityClass}">${securityBadge}</span>
                    </div>
                    <div class="course-name-title" style="margin-bottom: 8px;">${book.title}</div>
                    <div class="card-details-grid">
                        <div class="detail-item">
                            <span class="detail-label">SL đề xuất</span>
                            <span class="detail-val font-weight-bold">${book.total_qty}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Vị trí kệ</span>
                            <span class="detail-val">${book.shelf_location || '--'}</span>
                        </div>
                        <div class="detail-item full-width">
                            <span class="detail-label">Khoa đề xuất</span>
                            <span class="detail-val" style="font-size: 12.5px; color: var(--text-secondary);">${book.department}</span>
                        </div>
                    </div>
                    <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px;">
                        <button class="btn btn-primary btn-sm" style="background:var(--gov-green);" onclick="processBookProposal(${book.id}, 'approve')">Duyệt</button>
                        <button class="btn btn-danger btn-sm" onclick="processBookProposal(${book.id}, 'reject')">Từ chối</button>
                    </div>
                `;
                proposalsContainer.appendChild(card);
            });
        }
    }

    // 3. Render danh sách đang mượn
    if (activeContainer) {
        if (activeLoans.length === 0) {
            activeContainer.innerHTML = '<div class="empty-state">Không có đầu sách nào đang được mượn.</div>';
        } else {
            activeLoans.forEach(loan => {
                const card = document.createElement('div');
                card.className = 'course-card loan-card card';
                card.innerHTML = `
                    <div class="card-header">
                        <span class="semester-tag">Mã phiếu: #${loan.id}</span>
                        <span class="tag tag-completed">Đang mượn</span>
                    </div>
                    <div class="course-name-title" style="margin-bottom: 8px;">${loan.book_title}</div>
                    <div class="card-details-grid">
                        <div class="detail-item">
                            <span class="detail-label">Mã sách</span>
                            <span class="detail-val font-monospace font-weight-bold">${loan.book_code}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">SL mượn</span>
                            <span class="detail-val font-weight-bold">${loan.borrow_qty}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Người mượn</span>
                            <span class="detail-val"><strong>${loan.borrower_name}</strong></span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Đơn vị</span>
                            <span class="detail-val">${loan.borrowing_unit}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Ngày mượn</span>
                            <span class="detail-val font-monospace">${loan.request_borrow_date}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Hạn trả</span>
                            <span class="detail-val font-monospace">${loan.request_return_date}</span>
                        </div>
                    </div>
                    <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px;">
                        <button class="btn btn-primary btn-sm" onclick="processLoan(${loan.id}, 'approve_return')">Xác nhận trả sách</button>
                    </div>
                `;
                activeContainer.appendChild(card);
            });
        }
    }
}

// ─── PHÊ DUYỆT MƯỢN TRẢ (Chỉ dành cho thuvien) ───
async function processLoan(loanId, action) {
    let confirmMsg = 'Đồng chí chắc chắn phê duyệt yêu cầu này?';
    if (action === 'reject') confirmMsg = 'Đồng chí chắc chắn từ chối yêu cầu mượn sách này?';
    if (action === 'approve_return') confirmMsg = 'Xác nhận học viên đã hoàn trả đầy đủ sách lên kệ?';

    if (!confirm(confirmMsg)) return;

    try {
        const res = await API.processBookLoan(loanId, action);
        showToast(res.message || 'Xử lý thành công!');
        loadLibraryData();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ─── HỦY HOẶC XÓA PHIẾU MƯỢN ───
async function deleteLoan(loanId) {
    if (!confirm('Đồng chí chắc chắn muốn hủy/xóa phiếu mượn sách này?')) return;

    try {
        const res = await API.deleteBookLoan(loanId);
        showToast(res.message || 'Hủy phiếu mượn thành công!');
        loadLibraryData();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ─── CHỈNH SỬA / XÓA ĐẦU SÁCH (CÁN BỘ THƯ VIỆN & GIẢNG VIÊN ĐỀ XUẤT) ───
function openEditBookModal(bookId) {
    const book = libraryBooks.find(b => b.id === bookId);
    if (!book) return;

    const user = state.sessionUser;
    const isOfficer = isLibraryOfficer(user);

    document.getElementById('manage-book-id').value = book.id;
    document.getElementById('manage-book-code').value = book.book_code;
    // Khóa mã sách không cho sửa để tránh sai lệch CSDL
    document.getElementById('manage-book-code').readOnly = true;
    document.getElementById('manage-book-code').style.background = '#f1f5f9';
    
    document.getElementById('manage-book-title-input').value = book.title;
    document.getElementById('manage-book-security').value = book.security_level;
    document.getElementById('manage-book-qty').value = book.total_qty;
    document.getElementById('manage-book-location').value = book.shelf_location || '';
    document.getElementById('manage-book-dept').value = book.department;

    const deptSelect = document.getElementById('manage-book-dept');
    if (!isOfficer) {
        document.getElementById('modal-book-title').innerText = 'Chỉnh Sửa Đề Xuất Sách';
        deptSelect.disabled = true;
        deptSelect.style.background = '#f1f5f9';
        deptSelect.style.cursor = 'not-allowed';
    } else {
        document.getElementById('modal-book-title').innerText = 'Chỉnh Sửa Thông Tin Đầu Sách';
        deptSelect.disabled = false;
        deptSelect.style.background = '#ffffff';
        deptSelect.style.cursor = 'default';
    }
    showModal('modal-book-manage');
}

async function deleteBook(bookId) {
    const book = libraryBooks.find(b => b.id === bookId);
    if (!book) return;

    if (!confirm(`Đồng chí chắc chắn muốn xóa đầu sách "${book.title}" khỏi hệ thống?`)) return;

    try {
        const res = await API.deleteBook(bookId);
        showToast(res.message || 'Xóa đầu sách thành công!');
        loadLibraryData();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ─── MỞ MODAL ĐĂNG KÝ MƯỢN SÁCH (HỌC VIÊN) ───
function openBorrowModal(bookId) {
    const book = libraryBooks.find(b => b.id === bookId);
    if (!book) return;

    const currUser = state.sessionUser;

    document.getElementById('loan-book-id').value = book.id;
    document.getElementById('loan-book-title').value = book.title;
    document.getElementById('loan-book-code').value = book.book_code;
    document.getElementById('loan-book-security').value = book.security_level;
    document.getElementById('loan-qty').value = 1;
    document.getElementById('loan-qty-help').innerText = `Khả dụng hiện tại: ${book.available_qty} cuốn`;
    document.getElementById('loan-unit').value = currUser.class_name || '';

    // Thiết lập ngày mượn mặc định là hôm nay, hạn trả là hôm nay + 7 ngày
    const today = new Date();
    const returnDate = new Date();
    returnDate.setDate(today.getDate() + 7);

    document.getElementById('loan-borrow-date').value = today.toISOString().split('T')[0];
    document.getElementById('loan-return-date').value = returnDate.toISOString().split('T')[0];

    // Hiển thị cảnh báo độ mật
    const warningDiv = document.getElementById('loan-security-warning');
    const submitBtn = document.getElementById('btn-submit-loan');

    if (book.security_level === 'Mật') {
        warningDiv.style.display = 'block';
        if (isPlatoonLeader(currUser) || (currUser && currUser.role === 'lecturer')) {
            submitBtn.disabled = false;
            submitBtn.style.opacity = '1';
            submitBtn.style.cursor = 'pointer';
        } else {
            submitBtn.disabled = true;
            submitBtn.style.opacity = '0.5';
            submitBtn.style.cursor = 'not-allowed';
            showToast('Tài liệu mật chỉ dành cho Cán bộ trung đội và giảng viên mượn.', 'warning');
        }
    } else {
        warningDiv.style.display = 'none';
        submitBtn.disabled = false;
        submitBtn.style.opacity = '1';
        submitBtn.style.cursor = 'pointer';
    }

    showModal('modal-book-loan');
}

// ─── PHÊ DUYỆT ĐỀ XUẤT SÁCH MỚI (Chỉ dành cho thuvien) ───
async function processBookProposal(bookId, action) {
    let confirmMsg = 'Đồng chí chắc chắn phê duyệt đề xuất sách mới này?';
    if (action === 'reject') confirmMsg = 'Đồng chí chắc chắn từ chối và xóa đề xuất sách mới này?';

    if (!confirm(confirmMsg)) return;

    try {
        const res = await API.processBookProposal(bookId, action);
        showToast(res.message || 'Xử lý đề xuất thành công!');
        loadLibraryData();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// Xuất các hàm ra phạm vi toàn cục để tương tác từ HTML (onclick)
window.openBorrowModal = openBorrowModal;
window.openEditBookModal = openEditBookModal;
window.deleteBook = deleteBook;
window.processLoan = processLoan;
window.deleteLoan = deleteLoan;
window.processBookProposal = processBookProposal;
