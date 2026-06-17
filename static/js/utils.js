function mapDeptAbbreviation(dept) {
    if (!dept) return '';
    const d = dept.trim().toLowerCase();
    const map = {
        'k.llct': 'Khoa Lý luận chính trị',
        'k.luật': 'Khoa Luật',
        'k.nvcb': 'Khoa Nghiệp vụ cơ bản',
        'k.nn-th': 'Khoa Ngoại ngữ - Tin học',
        'k.csvt': 'Khoa Cảnh sát vũ trang',
        'k.kths': 'Khoa Kỹ thuật hình sự',
        'k.csgt': 'Khoa Cảnh sát giao thông',
        'k.thahs': 'Khoa Thi hành án hình sự',
        'k.qlhc': 'Khoa Quản lý hành chính',
        'k. qlhc': 'Khoa Quản lý hành chính',
        'k. nv đths': 'Khoa Nghiệp vụ Điều tra hình sự',
        'k.nv đths': 'Khoa Nghiệp vụ Điều tra hình sự',
        'hs/kt/mt': 'Bộ môn Hồ sơ - Kỹ thuật - Môi trường',
        'khác': 'Bộ môn Khác',
        'tự chọn/khác': 'Bộ môn Khác'
    };
    return map[d] || dept;
}

function isAdminOrHighLeader(user) {
    if (!user) return false;
    const pos = (user.position || '').trim().toLowerCase();
    return user.role === 'admin' || pos === 'hiệu trưởng' || pos === 'phó hiệu trưởng';
}

// --- HÀM ĐIỀU KHIỂN CHUYỂN MÀN HÌNH ---
function showScreen(screenId) {
    if (screenId && screenId !== 'login-screen' && screenId !== 'welcome-screen') {
        sessionStorage.setItem('my_ppu_active_screen', screenId);
    }
    document.querySelectorAll('.screen').forEach(scr => {
        scr.classList.remove('active');
        scr.style.display = 'none';
    });
    
    // Toggle global app header visibility
    const appHeader = document.querySelector('.app-header');
    if (appHeader) {
        if (screenId === 'login-screen') {
            appHeader.style.display = 'none';
        } else {
            appHeader.style.display = 'flex';
        }
    }
    
    // Toggle active user header visibility inside top navbar
    const headerUser = document.getElementById('active-user-header');
    if (headerUser) {
        if (screenId === 'login-screen' || screenId === 'welcome-screen') {
            headerUser.style.display = 'none';
        } else {
            headerUser.style.display = 'flex';
        }
    }

    // Toggle sub-navigation bar visibility & active class
    const subNavBar = document.getElementById('sub-nav-bar');
    if (subNavBar) {
        if (screenId === 'login-screen' || screenId === 'welcome-screen' || 
            screenId === 'quick-hub-screen' || screenId === 'lecturer-hub-screen' || 
            screenId === 'admin-screen') {
            subNavBar.style.display = 'none';
        } else {
            subNavBar.style.display = 'block';
            
            // Customize the first nav item dynamically based on sessionUser role
            const firstNavItem = subNavBar.querySelector('.sub-nav-item:first-child');
            if (firstNavItem) {
                if (state.sessionUser && isAdminOrHighLeader(state.sessionUser)) {
                    firstNavItem.dataset.screen = 'admin-screen';
                    const span = firstNavItem.querySelector('span');
                    if (span) span.innerText = 'Trang Quản trị';
                    firstNavItem.style.display = 'inline-flex';
                    firstNavItem.classList.remove('active');
                } else if (state.sessionUser && state.sessionUser.role === 'lecturer') {
                    firstNavItem.dataset.screen = 'lecturer-hub-screen';
                    const span = firstNavItem.querySelector('span');
                    if (span) span.innerText = 'Cổng Giảng viên';
                    firstNavItem.style.display = 'inline-flex';
                    firstNavItem.classList.remove('active');
                } else {
                    firstNavItem.dataset.screen = 'quick-hub-screen';
                    const span = firstNavItem.querySelector('span');
                    if (span) span.innerText = 'Trang chủ';
                    firstNavItem.style.display = 'inline-flex';
                    firstNavItem.classList.remove('active');
                }
            }

            subNavBar.querySelectorAll('.sub-nav-item').forEach((item, index) => {
                if (index === 0) return; // Skip the first item (Hub button) since we handled it
                const targetScreen = item.dataset.screen;
                if (targetScreen === screenId) {
                    item.style.display = 'inline-flex';
                    item.classList.add('active');
                } else {
                    item.style.display = 'none';
                    item.classList.remove('active');
                }
            });
        }
    }
    
    // Đồng bộ hiển thị Mobile Top Bar và cập nhật tiêu đề màn hình
    const mobileHeader = document.getElementById('mobile-app-header');
    const mobileTitle = document.getElementById('mobile-screen-title');
    if (mobileHeader) {
        if (screenId === 'login-screen' || screenId === 'welcome-screen') {
            mobileHeader.style.display = 'none';
        } else {
            mobileHeader.style.display = 'flex';
            
            let titleText = 'MY PPU';
            if (screenId === 'quick-hub-screen') titleText = 'TRANG CHỦ';
            else if (screenId === 'study-plan-screen') titleText = 'KẾ HOẠCH HỌC TẬP';
            else if (screenId === 'study-results-screen') titleText = 'KẾT QUẢ HỌC TẬP';
            else if (screenId === 'youth-union-screen') titleText = 'PHONG TRÀO ĐOÀN';
            else if (screenId === 'awards-screen') titleText = 'KHEN THƯỞNG';
            else if (screenId === 'schedule-screen') titleText = 'THỜI KHÓA BIỂU';
            else if (screenId === 'exam-schedule-screen') titleText = 'LỊCH THI';
            else if (screenId === 'duty-gate-screen') titleText = 'TRỰC GÁC & RA VÀO';
            else if (screenId === 'library-screen') titleText = 'THƯ VIỆN SỐ';
            else if (screenId === 'lecturer-screen') titleText = 'LỚP CHỦ NHIỆM';
            else if (screenId === 'lecturer-grades-screen') titleText = 'NHẬP ĐIỂM';
            else if (screenId === 'lecturer-hub-screen') titleText = 'CỔNG GIẢNG VIÊN';
            else if (screenId === 'admin-screen') titleText = 'CỔNG QUẢN TRỊ';
            
            if (mobileTitle) mobileTitle.innerText = titleText;
        }
    }
    
    // Đồng bộ hiển thị Bottom Navigation trên di động
    const mobileBottomNav = document.getElementById('mobile-bottom-nav');
    if (mobileBottomNav) {
        if (screenId === 'login-screen' || screenId === 'welcome-screen') {
            mobileBottomNav.style.display = 'none';
        } else {
            mobileBottomNav.style.display = 'flex';
            
            // Xác định tab nào cần highlight dựa trên screenId
            let targetTab = '';
            if (['quick-hub-screen', 'lecturer-hub-screen', 'admin-screen'].includes(screenId)) {
                targetTab = 'home';
            } else if (['study-plan-screen', 'study-results-screen', 'lecturer-grades-screen'].includes(screenId)) {
                targetTab = 'learning';
            } else if (['schedule-screen', 'exam-schedule-screen'].includes(screenId)) {
                targetTab = 'schedule';
            } else if (['youth-union-screen', 'awards-screen'].includes(screenId)) {
                targetTab = 'activities';
            } else if (['duty-gate-screen', 'library-screen', 'lecturer-screen'].includes(screenId)) {
                targetTab = 'services';
            }
            
            mobileBottomNav.querySelectorAll('.bottom-nav-item').forEach(item => {
                if (item.dataset.mobileTab === targetTab) {
                    item.classList.add('active');
                } else {
                    item.classList.remove('active');
                }
            });
        }
    }
    
    // Toggle header back button dynamically
    const backBtn = document.getElementById('btn-back-to-dashboard');
    if (backBtn) {
        if (state.sessionUser && isAdminOrHighLeader(state.sessionUser)) {
            const isViewingStudent = state.currentUser && state.currentUser.id !== state.sessionUser.id;
            if (screenId === 'admin-screen') {
                backBtn.style.display = 'none';
            } else if (isViewingStudent) {
                backBtn.style.display = 'inline-flex';
                backBtn.innerText = '← Trở lại danh sách';
            } else {
                backBtn.style.display = 'none';
            }
        } else if (state.sessionUser && state.sessionUser.role === 'lecturer') {
            const isViewingStudent = state.currentUser && state.currentUser.id !== state.sessionUser.id;
            if (isViewingStudent) {
                backBtn.style.display = 'inline-flex';
                backBtn.innerText = '← Trở lại danh sách lớp';
            } else {
                backBtn.style.display = 'none';
            }
        } else {
            backBtn.style.display = 'none';
        }
    }
    
    const activeScr = document.getElementById(screenId);
    if (activeScr) {
        activeScr.style.display = (screenId === 'welcome-screen' || screenId === 'quick-hub-screen' || screenId === 'lecturer-hub-screen' || screenId === 'login-screen') ? 'flex' : 'block';
        setTimeout(() => activeScr.classList.add('active'), 50);
    }
    
    // Cập nhật hiển thị nút đăng xuất dựa trên màn hình hoạt động
    if (typeof updateLogoutButtonVisibility === 'function') {
        updateLogoutButtonVisibility();
    }
}

// --- ĐIỀU KHIỂN BẬT TẮT MODALS ---
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(modal => {
        modal.classList.remove('active');
    });
}

// --- THÔNG BÁO NHANH (TOAST NOTIFICATIONS) ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const iconSvg = type === 'success' 
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
        
    toast.innerHTML = `${iconSvg} <span>${message}</span>`;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'toast-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// --- QUY ĐỔI NGÀY SANG HỌC KỲ ---
function getSemesterFromDate(dateStr) {
    if (!dateStr) return 'Khác';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'Khác';
    const year = date.getFullYear();
    const month = date.getMonth() + 1; // 1-12
    const day = date.getDate();
    
    const dateVal = year * 10000 + month * 100 + day;
    
    if (dateVal < 20260101) return 'Trước khóa học';
    if (dateVal <= 20260731) return 'I';
    if (dateVal <= 20261231) return 'II';
    if (dateVal <= 20270731) return 'III';
    if (dateVal <= 20271031) return 'IV';
    return 'Tốt nghiệp';
}

// --- HÀM TRÌ HOÃN THỰC THI (DEBOUNCE) ---
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}
