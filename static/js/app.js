/**
 * my_ppu - Main Application Controller
 * Bộ điều khiển trung tâm quản lý luồng ứng dụng và trạng thái
 */

// --- QUỸ THỜI GIAN HỌC KỲ (TỪ EXCEL) ---
const SEMESTER_TIMELINES = {
    'I': 'Từ T1/2026 đến T7/2026',
    'II': 'Từ T8/2026 đến T12/2026',
    'III': 'Từ T1/2027 đến T7/2027',
    'IV': 'Từ T8/2027 đến T10/2027',
    'Tốt nghiệp': 'Dự kiến T10/2027 - T2/2028'
};

// --- TRẠNG THÁI CỦA ỨNG DỤNG (STATE) ---
let state = {
    users: [],
    currentUser: null,
    courses: [],
    accountsViewStyle: localStorage.getItem('my_ppu_accounts_view_style') || 'card',
    lecturersViewStyle: localStorage.getItem('my_ppu_lecturers_view_style') || 'card',
    activePlanSemester: 'ALL',
    planSearchQuery: '',
    planStatusFilter: 'ALL',
    planDepartmentFilter: 'ALL',
    
    activeResultsSemester: 'ALL',
    resultsSearchQuery: '',
    resultsDepartmentFilter: 'ALL',
    isEditingCourse: false,
    editingCourseCode: null,
    
    // Trạng thái Phân hệ Hoạt động Đoàn
    activities: [],
    activeActivitySemester: 'ALL',
    activitySearchQuery: '',
    activityStatusFilter: 'ALL',
    isEditingActivity: false,
    editingActivityId: null,
    
    // Trạng thái Phân hệ Khen thưởng
    awards: [],
    activeAwardSemester: 'ALL',
    awardSearchQuery: '',
    awardStatusFilter: 'ALL',
    isEditingAward: false,
    editingAwardId: null,

    // Trạng thái Phân hệ Thời khóa biểu
    scheduleData: null,
    selectedScheduleClass: '',
    pinnedScheduleClass: '',
    activeScheduleWeek: 0,
    scheduleSessionFilter: 'all',
    scheduleKeywordQuery: '',
    activeProfileMode: 'view',
    classes: [],
    accountsCurrentPage: 1,
    selectedRole: 'ALL',
    activeAdminTab: 'home'
};

// --- KHỞI TẠO KHI TẢI TRANG ---
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
});

// --- KHỞI CHẠY ỨNG DỤNG ---
async function initApp() {
    try {
        const sessionData = await API.getSession();
        if (sessionData && sessionData.user) {
            state.sessionUser = sessionData.user;
            setupSessionUI();
            loadPublicAnnouncements();
            
            // Điều hướng về trang tổng quan tương ứng với vai trò
            if (state.sessionUser.student_id === 'thuvien' || state.sessionUser.role === 'librarian') {
                showScreen('library-screen');
                if (typeof initLibraryScreen === 'function') initLibraryScreen();
            } else if (isAdminOrHighLeader(state.sessionUser)) {
                const savedScreen = sessionStorage.getItem('my_ppu_active_screen');
                const allowedAdminScreens = ['admin-screen', 'study-results-screen', 'study-plan-screen', 'youth-union-screen', 'awards-screen'];
                if (savedScreen && allowedAdminScreens.includes(savedScreen)) {
                    if (savedScreen === 'admin-screen') {
                        showScreen('admin-screen');
                        if (typeof switchAdminTab === 'function') {
                            switchAdminTab(state.activeAdminTab || 'accounts');
                        } else {
                            loadAdminDashboard();
                        }
                    } else {
                        const savedStudentId = localStorage.getItem('my_ppu_user_id');
                        if (savedStudentId) {
                            await selectUser(savedStudentId);
                        } else {
                            showScreen('admin-screen');
                            loadAdminDashboard();
                        }
                    }
                } else {
                    showScreen('admin-screen');
                    if (typeof switchAdminTab === 'function') {
                        switchAdminTab('hub');
                    } else {
                        loadAdminDashboard();
                    }
                }
            } else if (state.sessionUser.role === 'lecturer') {
                const savedScreen = sessionStorage.getItem('my_ppu_active_screen');
                const allowedLecturerScreens = [
                    'lecturer-hub-screen', 'lecturer-screen', 'lecturer-grades-screen',
                    'schedule-screen', 'duty-gate-screen', 'library-screen', 'study-results-screen',
                    'study-plan-screen', 'youth-union-screen', 'awards-screen'
                ];
                if (savedScreen && allowedLecturerScreens.includes(savedScreen)) {
                    if (['study-results-screen', 'study-plan-screen', 'youth-union-screen', 'awards-screen'].includes(savedScreen)) {
                        const savedStudentId = localStorage.getItem('my_ppu_user_id');
                        if (savedStudentId) {
                            await selectUser(savedStudentId);
                        } else {
                            showScreen('lecturer-hub-screen');
                            if (typeof initLecturerHub === 'function') initLecturerHub();
                        }
                    } else {
                        showScreen(savedScreen);
                        if (savedScreen === 'lecturer-hub-screen') {
                            if (typeof initLecturerHub === 'function') initLecturerHub();
                        } else if (savedScreen === 'lecturer-screen') {
                            loadLecturerDashboard();
                        } else if (savedScreen === 'lecturer-grades-screen') {
                            if (typeof loadLecturerClassesForGrades === 'function') loadLecturerClassesForGrades();
                        } else if (savedScreen === 'schedule-screen') {
                            if (typeof initScheduleScreen === 'function') initScheduleScreen();
                        } else if (savedScreen === 'duty-gate-screen') {
                            if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
                        } else if (savedScreen === 'library-screen') {
                            if (typeof initLibraryScreen === 'function') initLibraryScreen();
                        }
                    }
                } else {
                    showScreen('lecturer-hub-screen');
                    if (typeof initLecturerHub === 'function') initLecturerHub();
                }
            } else {
                // Học viên
                await selectUser(state.sessionUser.id);
            }
        } else {
            showScreen('login-screen');
        }
    } catch (error) {
        console.error('Lỗi khởi chạy ứng dụng:', error);
        showScreen('login-screen');
    }
}

// --- THIẾT LẬP CÁC SỰ KIỆN CHUNG ---
function setupEventListeners() {
    // 0. Đăng nhập hệ thống
    document.getElementById('form-login').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value.trim();
        
        const errorMsgEl = document.getElementById('login-error-msg');
        if (errorMsgEl) {
            errorMsgEl.style.display = 'none';
            errorMsgEl.innerText = '';
        }
        
        try {
            const data = await API.login(username, password);
            state.sessionUser = data.user;
            setupSessionUI();
            loadPublicAnnouncements();
            showToast('Đăng nhập thành công!');
            
            if (state.sessionUser.student_id === 'thuvien' || state.sessionUser.role === 'librarian') {
                showScreen('library-screen');
                if (typeof initLibraryScreen === 'function') initLibraryScreen();
            } else if (isAdminOrHighLeader(state.sessionUser)) {
                showScreen('admin-screen');
                if (typeof switchAdminTab === 'function') {
                    switchAdminTab('hub');
                } else {
                    loadAdminDashboard();
                }
            } else if (state.sessionUser.role === 'lecturer') {
                showScreen('lecturer-hub-screen');
                if (typeof initLecturerHub === 'function') initLecturerHub();
            } else {
                await selectUser(state.sessionUser.id);
            }
        } catch (error) {
            if (errorMsgEl) {
                errorMsgEl.innerText = error.message;
                errorMsgEl.style.display = 'block';
            } else {
                showToast(error.message, 'error');
            }
        }
    });

    // 0.1 Toggle ẩn hiện mật khẩu
    const btnTogglePw = document.getElementById('btn-toggle-password');
    if (btnTogglePw) {
        btnTogglePw.addEventListener('click', () => {
            const passwordInput = document.getElementById('login-password');
            if (passwordInput) {
                if (passwordInput.type === 'password') {
                    passwordInput.type = 'text';
                    btnTogglePw.innerText = '🔒';
                } else {
                    passwordInput.type = 'password';
                    btnTogglePw.innerText = '👁️';
                }
            }
        });
    }

    // 0.2 Nút quay lại danh sách chính của giảng viên/admin khi đang xem học viên
    const btnBackDashboard = document.getElementById('btn-back-to-dashboard');
    if (btnBackDashboard) {
        btnBackDashboard.addEventListener('click', () => {
            btnBackDashboard.style.display = 'none';
            const subNavBar = document.getElementById('sub-nav-bar');
            if (subNavBar) subNavBar.style.display = 'none';
            
            // Ẩn banner khi quay lại danh sách
            const banner = document.getElementById('profile-access-banner');
            if (banner) banner.style.display = 'none';
            
            const isViewingStudent = state.sessionUser && state.sessionUser.role !== 'student' && 
                                     state.currentUser && state.currentUser.id !== state.sessionUser.id;
                                     
            if (state.sessionUser && state.sessionUser.role !== 'student') {
                state.currentUser = state.sessionUser; // reset view to self
            }
            
            setupSessionUI();
            loadPublicAnnouncements();
            updateLogoutButtonVisibility();
        
        if (isAdminOrHighLeader(state.sessionUser)) {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') {
                switchAdminTab(state.activeAdminTab || 'accounts');
            } else {
                loadAdminDashboard();
            }
        } else if (state.sessionUser.role === 'lecturer') {
            if (isViewingStudent) {
                const target = state.activeLecturerScreen || 'lecturer-screen';
                showScreen(target);
                if (target === 'lecturer-screen') {
                    loadLecturerDashboard();
                } else if (target === 'lecturer-grades-screen') {
                    if (typeof loadLecturerClassesForGrades === 'function') {
                        loadLecturerClassesForGrades();
                    }
                }
            } else {
                showScreen('lecturer-hub-screen');
                if (typeof initLecturerHub === 'function') initLecturerHub();
            }
        }
        });
    }

    // 0.3 Sự kiện đổi Chế độ Xem / Chỉnh sửa hồ sơ dành cho giảng viên/admin
    const btnModeView = document.getElementById('btn-mode-view');
    const btnModeEdit = document.getElementById('btn-mode-edit');
    if (btnModeView && btnModeEdit) {
        btnModeView.addEventListener('click', () => {
            if (state.activeProfileMode === 'view') return;
            state.activeProfileMode = 'view';
            btnModeView.classList.add('active');
            btnModeEdit.classList.remove('active');
            refreshUI();
            if (typeof refreshYouthUnionUI === 'function') refreshYouthUnionUI();
            if (typeof refreshAwardsUI === 'function') refreshAwardsUI();
            updateLogoutButtonVisibility();
            showToast('Đã chuyển sang chế độ xem');
        });
        btnModeEdit.addEventListener('click', () => {
            if (state.activeProfileMode === 'edit') return;
            state.activeProfileMode = 'edit';
            btnModeEdit.classList.add('active');
            btnModeView.classList.remove('active');
            refreshUI();
            if (typeof refreshYouthUnionUI === 'function') refreshYouthUnionUI();
            if (typeof refreshAwardsUI === 'function') refreshAwardsUI();
            updateLogoutButtonVisibility();
            showToast('Đã chuyển sang chế độ chỉnh sửa');
        });
    }

    // 1. Mở modal khởi tạo hồ sơ ( welcome-screen, nếu dùng )
    const btnShowAddUser = document.getElementById('btn-show-add-user');
    if (btnShowAddUser) {
        btnShowAddUser.addEventListener('click', () => {
            showModal('modal-add-user');
        });
    }

    // 2. Submit tạo hồ sơ
    const formAddUser = document.getElementById('form-add-user');
    if (formAddUser) {
        formAddUser.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('new-user-name').value.trim();
            const studentId = document.getElementById('new-user-id').value.trim();
            
            try {
                const newUser = await API.createUser(name, studentId);
                showToast(`Khởi tạo hồ sơ học viên "${name}" thành công!`);
                closeAllModals();
                document.getElementById('form-add-user').reset();
                await loadUsers();
                await selectUser(newUser.id);
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    // 3. Đóng modals
    document.querySelectorAll('.btn-close-modal').forEach(btn => {
        btn.addEventListener('click', closeAllModals);
    });

    // 4. Đăng xuất tài khoản
    document.getElementById('btn-change-user').addEventListener('click', async () => {
        try {
            await API.logout();
            localStorage.removeItem('my_ppu_user_id');
            sessionStorage.removeItem('my_ppu_active_screen');
            state.sessionUser = null;
            state.currentUser = null;
            state.courses = [];
            state.activities = [];
            state.awards = [];
            document.getElementById('btn-back-to-dashboard').style.display = 'none';
            document.getElementById('sub-nav-bar').style.display = 'none';
            setupSessionUI();
            showScreen('login-screen');
            showToast('Đã đăng xuất hệ thống.');
        } catch (error) {
            showToast('Đăng xuất thất bại.', 'error');
        }
    });

    // 4.5 Thông tin cá nhân
    const btnPersonalProfile = document.getElementById('btn-personal-profile');
    if (btnPersonalProfile) {
        btnPersonalProfile.addEventListener('click', async () => {
            try {
                const profile = await API.getProfile();
                
                // Populate edit inputs
                document.getElementById('personal-name').value = profile.name || '';
                document.getElementById('personal-id').value = profile.student_id || '';
                document.getElementById('personal-rank').value = profile.rank || '';
                document.getElementById('personal-position').value = profile.position || '';
                document.getElementById('personal-email').value = profile.email || '';
                document.getElementById('personal-phone').value = profile.phone || '';
                
                // Populate read-only view labels
                const roleLabel = profile.role === 'admin' ? 'Quản trị viên' :
                    profile.role === 'lecturer' ? (profile.department ? `GV Khoa ${profile.department}` : 'Giảng viên Chủ nhiệm') :
                    profile.student_id === 'thuvien' ? 'Cán bộ Thư viện' : 'Học viên';
                
                const viewName = document.getElementById('personal-view-name');
                if (viewName) viewName.innerText = profile.name || '';
                
                const viewRole = document.getElementById('personal-view-role');
                if (viewRole) viewRole.innerText = roleLabel;
                
                const viewId = document.getElementById('personal-view-id');
                if (viewId) viewId.innerText = profile.student_id || '';
                
                const viewRank = document.getElementById('personal-view-rank');
                if (viewRank) viewRank.innerText = profile.rank || 'Chưa cập nhật';
                
                const viewPosition = document.getElementById('personal-view-position');
                if (viewPosition) viewPosition.innerText = profile.position || 'Chưa cập nhật';
                
                const viewEmail = document.getElementById('personal-view-email');
                if (viewEmail) viewEmail.innerText = profile.email || 'Chưa cập nhật';
                
                const viewPhone = document.getElementById('personal-view-phone');
                if (viewPhone) viewPhone.innerText = profile.phone || 'Chưa cập nhật';
                
                // Avatar character in profile
                const avatarChar = document.getElementById('personal-avatar-char');
                if (avatarChar) {
                    if (profile.role === 'admin') avatarChar.innerText = 'QT';
                    else if (profile.student_id === 'thuvien') avatarChar.innerText = 'TV';
                    else if (profile.role === 'lecturer') avatarChar.innerText = 'GV';
                    else {
                        const nameParts = (profile.name || '').trim().split(' ');
                        avatarChar.innerText = nameParts.length > 0 && nameParts[nameParts.length - 1] ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'SV';
                    }
                }
                
                // Reset display modes back to read-only view
                document.getElementById('profile-view-mode').style.display = 'block';
                document.getElementById('profile-edit-mode').style.display = 'none';
                document.getElementById('profile-password-mode').style.display = 'none';
                
                document.getElementById('form-change-password').reset();
                showModal('modal-personal-profile');
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    const formPersonalProfile = document.getElementById('form-personal-profile');
    if (formPersonalProfile) {
        formPersonalProfile.addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = {
                rank: document.getElementById('personal-rank').value.trim(),
                position: document.getElementById('personal-position').value.trim(),
                email: document.getElementById('personal-email').value.trim(),
                phone: document.getElementById('personal-phone').value.trim()
            };
            try {
                const updatedUser = await API.updateProfile(data);
                if (updatedUser) {
                    state.currentUser = updatedUser;
                    // Cập nhật thông tin trên header
                    const activeNameEl = document.getElementById('active-user-name');
                    if (activeNameEl) {
                        activeNameEl.innerText = updatedUser.name || '';
                        activeNameEl.title = updatedUser.name || '';
                    }
                    const activeIdEl = document.getElementById('active-user-id');
                    if (activeIdEl) {
                        activeIdEl.innerText = `MSSV: ${updatedUser.student_id || ''}`;
                    }
                }
                showToast('Cập nhật thông tin cá nhân thành công!');
                closeAllModals();
                if (typeof updateHomeroomTeacherPanel === 'function') {
                    updateHomeroomTeacherPanel();
                }
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    const formChangePassword = document.getElementById('form-change-password');
    if (formChangePassword) {
        formChangePassword.addEventListener('submit', async (e) => {
            e.preventDefault();
            const currentPassword = document.getElementById('personal-current-password').value;
            const newPassword = document.getElementById('personal-new-password').value;
            const confirmPassword = document.getElementById('personal-confirm-password').value;
            
            if (newPassword !== confirmPassword) {
                showToast('Mật khẩu mới và xác nhận mật khẩu không khớp.', 'error');
                return;
            }
            
            try {
                await API.changePassword(currentPassword, newPassword);
                showToast('Đổi mật khẩu thành công!');
                document.getElementById('form-change-password').reset();
                closeAllModals();
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    // --- SỰ KIỆN GIẢNG VIÊN ---
    // Bộ lọc theo lớp chủ nhiệm
    document.getElementById('lecturer-class-filter').addEventListener('change', () => {
        const selectedClass = document.getElementById('lecturer-class-filter').value;
        const searchQuery = document.getElementById('lecturer-search-input').value.trim().toLowerCase();
        filterLecturerStudents(selectedClass, searchQuery);
    });

    // Tìm kiếm học viên trong lớp
    document.getElementById('lecturer-search-input').addEventListener('input', () => {
        const selectedClass = document.getElementById('lecturer-class-filter').value;
        const searchQuery = document.getElementById('lecturer-search-input').value.trim().toLowerCase();
        filterLecturerStudents(selectedClass, searchQuery);
    });

    function filterLecturerStudents(selectedClass, searchQuery) {
        let filtered = state.lecturerStudents || [];
        if (selectedClass !== 'ALL') {
            filtered = filtered.filter(s => s.class_name === selectedClass);
        }
        if (searchQuery) {
            filtered = filtered.filter(s => 
                s.name.toLowerCase().includes(searchQuery) || 
                s.student_id.toLowerCase().includes(searchQuery)
            );
        }
        renderLecturerStudentsTable(filtered);
    }

    // --- SỰ KIỆN ADMIN ---
    // Bộ chuyển các tab quản trị admin bằng các thẻ Menu (Menu Cards)
    // Bộ chuyển các tab quản trị admin bằng các thẻ Menu (Menu Cards) và Sub-Navigation Bar
    document.querySelectorAll('.admin-menu-card').forEach(card => {
        card.addEventListener('click', () => {
            const tab = card.dataset.tab;
            if (typeof switchAdminTab === 'function') {
                switchAdminTab(tab);
            }
        });
    });

    document.querySelectorAll('#admin-sub-nav-bar .sub-nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const tab = item.dataset.adminTab;
            if (typeof switchAdminTab === 'function') {
                switchAdminTab(tab);
            }
        });
    });

    // Sự kiện mở modal Hướng dẫn nhanh
    const btnShowQuickHelp = document.getElementById('btn-show-quick-help');
    if (btnShowQuickHelp) {
        btnShowQuickHelp.addEventListener('click', () => {
            showModal('modal-quick-help');
        });
    }

    // Nút mở modal thêm tài khoản học viên
    const btnShowAddAccount = document.getElementById('admin-btn-show-add-account');
    if (btnShowAddAccount) {
        btnShowAddAccount.addEventListener('click', openAddAccountModal);
    }

    // Nút mở modal thêm tài khoản giảng viên
    const btnShowAddLecturer = document.getElementById('admin-btn-show-add-lecturer');
    if (btnShowAddLecturer) {
        btnShowAddLecturer.addEventListener('click', () => {
            openAddAccountModal();
            document.getElementById('modal-account-title').innerText = 'Cấp tài khoản giảng viên';
            document.getElementById('account-role').value = 'lecturer_homeroom';
            toggleModalClassInput('lecturer_homeroom');
        });
    }

    // Bật tắt/thay đổi nhãn input lớp học khi đổi vai trò trong modal
    document.getElementById('account-role').addEventListener('change', (e) => {
        toggleModalClassInput(e.target.value);
    });

    // Submit lưu tài khoản mới / cập nhật tài khoản
    document.getElementById('form-account').addEventListener('submit', async (e) => {
        e.preventDefault();
        const userId = document.getElementById('account-user-id').value;
        const name = document.getElementById('account-name').value.trim();
        const studentId = document.getElementById('account-username').value.trim();
        const uiRole = document.getElementById('account-role').value;
        const password = document.getElementById('account-password').value.trim();
        const is_active = parseInt(document.getElementById('account-status').value || '1');
        const rank = document.getElementById('account-rank').value.trim();
        const position = document.getElementById('account-position').value.trim();
        const email = document.getElementById('account-email').value.trim();
        const phone = document.getElementById('account-phone').value.trim();
        
        let role = uiRole;
        let class_name = '';
        let department = '';
        
        if (uiRole === 'lecturer_homeroom') {
            role = 'lecturer';
            class_name = document.getElementById('account-class').value.trim();
        } else if (uiRole === 'lecturer_department') {
            role = 'lecturer';
            department = document.getElementById('account-department-select').value;
        } else if (uiRole === 'student') {
            role = 'student';
            class_name = document.getElementById('account-class').value.trim();
        } else if (uiRole === 'admin') {
            role = 'admin';
        }
        
        const accountData = { name, student_id: studentId, role, class_name, department, password, rank, position, email, phone, is_active };
        
        try {
            if (userId) {
                await API.updateAccount(userId, accountData);
                showToast(`Cập nhật tài khoản "${name}" thành công!`);
            } else {
                await API.createAccount(accountData);
                showToast(`Cấp tài khoản mới cho "${name}" thành công!`);
            }
            closeAllModals();
            loadAdminAccounts();
            if (typeof loadUsers === 'function') {
                await loadUsers();
            }
            if (userId && state.currentUser && state.currentUser.id === parseInt(userId)) {
                await selectUser(state.currentUser.id);
            }
        } catch (error) {
            showToast(error.message, 'error');
        }
    });

    // Tìm kiếm nhật ký logs
    document.getElementById('admin-logs-search').addEventListener('input', () => {
        loadAdminLogs();
    });
    
    // Lọc nhật ký logs theo vai trò
    document.getElementById('admin-logs-role-filter').addEventListener('change', () => {
        loadAdminLogs();
    });

    // Tìm kiếm giảng viên
    const adminLecturersSearch = document.getElementById('admin-lecturers-search');
    if (adminLecturersSearch) {
        adminLecturersSearch.addEventListener('input', () => {
            renderAdminLecturers();
        });
    }

    // Lọc giảng viên theo phân loại (GVCN / Khoa)
    const adminLecturersTypeFilter = document.getElementById('admin-lecturers-type-filter');
    if (adminLecturersTypeFilter) {
        adminLecturersTypeFilter.addEventListener('change', () => {
            renderAdminLecturers();
        });
    }

    // Tìm kiếm tài khoản admin
    const adminAccountsSearch = document.getElementById('admin-accounts-search');
    if (adminAccountsSearch) {
        adminAccountsSearch.addEventListener('input', () => {
            state.accountsCurrentPage = 1;
            renderAdminAccounts();
        });
    }
    
    // Lọc tài khoản admin theo vai trò
    const adminAccountsRoleFilter = document.getElementById('admin-accounts-role-filter');
    if (adminAccountsRoleFilter) {
        adminAccountsRoleFilter.addEventListener('change', () => {
            state.accountsCurrentPage = 1;
            renderAdminAccounts();
        });
    }

    // Lọc tài khoản admin theo lớp học
    const adminAccountsClassFilter = document.getElementById('admin-accounts-class-filter');
    if (adminAccountsClassFilter) {
        adminAccountsClassFilter.addEventListener('change', () => {
            state.accountsCurrentPage = 1;
            renderAdminAccounts();
        });
    }
    // Lọc tài khoản admin theo giáo viên chủ nhiệm
    const adminAccountsLecturerFilter = document.getElementById('admin-accounts-lecturer-filter');
    if (adminAccountsLecturerFilter) {
        adminAccountsLecturerFilter.addEventListener('change', () => {
            state.accountsCurrentPage = 1;
            renderAdminAccounts();
        });
    }
    // Xuất file tài khoản
    const btnExportAccounts = document.getElementById('admin-btn-export-accounts');
    if (btnExportAccounts) {
        btnExportAccounts.addEventListener('click', exportAccountsToCSV);
    }

    // Xuất file lớp học
    const btnExportClasses = document.getElementById('admin-btn-export-classes');
    if (btnExportClasses) {
        btnExportClasses.addEventListener('click', exportClassesToCSV);
    }

    const btnShowAddClass = document.getElementById('admin-btn-show-add-class');
    if (btnShowAddClass) {
        btnShowAddClass.addEventListener('click', async () => {
            document.getElementById('form-class').reset();
            document.getElementById('edit-class-id').value = '';
            document.getElementById('modal-class-title').innerText = 'Thêm Lớp Học Mới';
            document.getElementById('btn-submit-class').innerText = 'Thêm lớp học';
            try {
                const files = await API.getAvailableCurriculums();
                const sel = document.getElementById('new-class-curriculum');
                if (sel) {
                    sel.innerHTML = '<option value="">-- Chưa gán chương trình --</option>';
                    files.forEach(f => {
                        const opt = document.createElement('option');
                        opt.value = f;
                        opt.innerText = f;
                        sel.appendChild(opt);
                    });
                }
                
                // Render lecturers checkboxes — CHỈ giảng viên chủ nhiệm (không có department)
                const lecturers = state.accounts.filter(a => a.role === 'lecturer' && !a.department);
                const container = document.getElementById('container-lecturer-checkboxes');
                container.innerHTML = '';
                if (lecturers.length === 0) {
                    container.innerHTML = '<span style="font-size:12px; color:var(--text-secondary); font-style:italic;">Chưa có giảng viên chủ nhiệm nào. Hãy tạo tài khoản GVCN trước.</span>';
                }
                lecturers.forEach(lec => {
                    const div = document.createElement('div');
                    div.style.display = 'flex';
                    div.style.alignItems = 'center';
                    div.style.gap = '8px';
                    div.style.width = '100%';
                    div.style.padding = '6px 8px';
                    div.style.borderRadius = '6px';
                    div.style.transition = 'background 0.15s';
                    div.className = 'lecturer-checkbox-item';
                    div.onmouseover = () => div.style.background = 'rgba(28,150,8,0.06)';
                    div.onmouseout = () => div.style.background = 'transparent';
                    
                    const checkbox = document.createElement('input');
                    checkbox.type = 'checkbox';
                    checkbox.value = lec.id;
                    checkbox.id = `lec-chk-${lec.id}`;
                    checkbox.style.cursor = 'pointer';
                    
                    const label = document.createElement('label');
                    label.htmlFor = `lec-chk-${lec.id}`;
                    label.innerHTML = `<strong style="color:var(--gov-ink)">${lec.name}</strong> <span style="color:var(--text-secondary);font-size:11px;">(${lec.student_id})</span>`;
                    label.style.fontSize = '13px';
                    label.style.cursor = 'pointer';
                    label.style.margin = '0';
                    label.style.flex = '1';
                    
                    div.appendChild(checkbox);
                    div.appendChild(label);
                    container.appendChild(div);
                });
                
                const searchInput = document.getElementById('search-lecturer-checkboxes');
                if (searchInput) {
                    searchInput.value = '';
                    searchInput.oninput = (e) => {
                        const query = e.target.value.toLowerCase();
                        container.querySelectorAll('.lecturer-checkbox-item').forEach(item => {
                            const txt = item.querySelector('label').innerText.toLowerCase();
                            item.style.display = txt.includes(query) ? 'flex' : 'none';
                        });
                    };
                }
            } catch(e) {}
            showModal('modal-class');
        });
    }

    // Submit form thêm/sửa lớp
    const formClass = document.getElementById('form-class');
    if (formClass) {
        formClass.addEventListener('submit', async (e) => {
            e.preventDefault();
            const classId = document.getElementById('edit-class-id').value;
            const className = document.getElementById('new-class-name').value.trim();
            const curriculumFile = document.getElementById('new-class-curriculum').value;
            
            // Collect selected lecturer IDs
            const lecturerIds = [];
            document.querySelectorAll('#container-lecturer-checkboxes input[type="checkbox"]:checked').forEach(cb => {
                lecturerIds.push(parseInt(cb.value));
            });
            
            try {
                if (classId) {
                    await API.updateAdminClass(classId, className, curriculumFile, lecturerIds);
                    showToast(`Cập nhật lớp học "${className}" thành công!`);
                } else {
                    const newClass = await API.createAdminClass(className, curriculumFile);
                    if (lecturerIds.length > 0) {
                        // After creating, update it with lecturers
                        await API.updateAdminClass(newClass.id, className, curriculumFile, lecturerIds);
                    }
                    showToast(`Thêm lớp học "${className}" thành công!`);
                }
                closeAllModals();
                await loadAdminAccounts(); // reload accounts to get new lecturer classes
                await loadAdminClasses();
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    // 5. Chuyển phân hệ từ Sub Navigation Bar
    document.querySelectorAll('#sub-nav-bar .sub-nav-item').forEach(item => {
        item.addEventListener('click', () => {
            let screen = item.dataset.screen;
            if ((screen === 'quick-hub-screen' || screen === 'lecturer-hub-screen' || screen === 'admin-screen') && state.sessionUser) {
                if (isAdminOrHighLeader(state.sessionUser)) {
                    screen = 'admin-screen';
                    state.currentUser = state.sessionUser;
                    setupSessionUI();
                } else if (state.sessionUser.role === 'lecturer') {
                    screen = 'lecturer-hub-screen';
                    state.currentUser = state.sessionUser;
                    setupSessionUI();
                    loadPublicAnnouncements();
                } else {
                    screen = 'quick-hub-screen';
                    state.currentUser = state.sessionUser;
                    setupSessionUI();
                }
            }
            showScreen(screen);
            if (screen === 'study-plan-screen') {
                if (typeof renderStudyPlanTable === 'function') renderStudyPlanTable();
            } else if (screen === 'study-results-screen') {
                if (typeof renderStudyResultsTable === 'function') renderStudyResultsTable();
            } else if (screen === 'youth-union-screen') {
                if (typeof renderYouthUnionSection === 'function') renderYouthUnionSection();
            } else if (screen === 'awards-screen') {
                if (typeof renderAwardsSection === 'function') renderAwardsSection();
            } else if (screen === 'schedule-screen') {
                if (typeof initScheduleScreen === 'function') initScheduleScreen();
            } else if (screen === 'exam-schedule-screen') {
                if (typeof openStudentExams === 'function') openStudentExams();
            } else if (screen === 'duty-gate-screen') {
                if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
            } else if (screen === 'library-screen') {
                if (typeof initLibraryScreen === 'function') initLibraryScreen();
            }
        });
    });

    // 5.1. Chuyển phân hệ từ Bottom Navigation Bar trên di động
    document.querySelectorAll('#mobile-bottom-nav .bottom-nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const tab = item.dataset.mobileTab;
            let screen = '';
            
            // Xử lý các tab di động tương ứng với vai trò và màn hình
            if (tab === 'home') {
                if (state.sessionUser) {
                    if (isAdminOrHighLeader(state.sessionUser)) {
                        screen = 'admin-screen';
                    } else if (state.sessionUser.role === 'lecturer') {
                        screen = 'lecturer-hub-screen';
                    } else {
                        screen = 'quick-hub-screen';
                    }
                }
            } else if (tab === 'learning') {
                if (state.sessionUser && state.sessionUser.role === 'lecturer') {
                    screen = 'lecturer-grades-screen';
                } else {
                    screen = 'study-plan-screen'; // mặc định cho học viên
                }
            } else if (tab === 'schedule') {
                screen = 'schedule-screen';
            } else if (tab === 'activities') {
                screen = 'youth-union-screen';
            } else if (tab === 'services') {
                if (state.sessionUser && state.sessionUser.role === 'lecturer') {
                    screen = 'lecturer-screen'; // Trang quản lý lớp của giảng viên
                } else {
                    screen = 'duty-gate-screen'; // Trực gác & ra vào
                }
            }

            if (screen) {
                showScreen(screen);
                // Khởi chạy hàm render tương ứng
                if (screen === 'study-plan-screen') {
                    if (typeof renderStudyPlanTable === 'function') renderStudyPlanTable();
                } else if (screen === 'study-results-screen') {
                    if (typeof renderStudyResultsTable === 'function') renderStudyResultsTable();
                } else if (screen === 'youth-union-screen') {
                    if (typeof renderYouthUnionSection === 'function') renderYouthUnionSection();
                } else if (screen === 'schedule-screen') {
                    if (typeof initScheduleScreen === 'function') initScheduleScreen();
                } else if (screen === 'duty-gate-screen') {
                    if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
                } else if (screen === 'lecturer-screen') {
                    if (typeof loadLecturerDashboard === 'function') loadLecturerDashboard();
                } else if (screen === 'lecturer-grades-screen') {
                    if (typeof loadLecturerClassesForGrades === 'function') loadLecturerClassesForGrades();
                }
            }
        });
    });

    // 5.5. Chuyển phân hệ từ Trang chủ Cards
    const hubCardStudyPlan = document.getElementById('hub-card-study-plan');
    if (hubCardStudyPlan) {
        hubCardStudyPlan.addEventListener('click', () => {
            showScreen('study-plan-screen');
            if (typeof renderStudyPlanTable === 'function') renderStudyPlanTable();
        });
    }

    const hubCardStudyResults = document.getElementById('hub-card-study-results');
    if (hubCardStudyResults) {
        hubCardStudyResults.addEventListener('click', () => {
            showScreen('study-results-screen');
            if (typeof renderStudyResultsTable === 'function') renderStudyResultsTable();
        });
    }

    const hubCardYouth = document.getElementById('hub-card-youth');
    if (hubCardYouth) {
        hubCardYouth.addEventListener('click', () => {
            showScreen('youth-union-screen');
            renderYouthUnionSection();
        });
    }

    const hubCardAwards = document.getElementById('hub-card-awards');
    if (hubCardAwards) {
        hubCardAwards.addEventListener('click', () => {
            showScreen('awards-screen');
            renderAwardsSection();
        });
    }

    const hubCardSchedule = document.getElementById('hub-card-schedule');
    if (hubCardSchedule) {
        hubCardSchedule.addEventListener('click', () => {
            showScreen('schedule-screen');
            initScheduleScreen();
        });
    }

    const hubCardDutyGate = document.getElementById('hub-card-duty-gate');
    if (hubCardDutyGate) {
        hubCardDutyGate.addEventListener('click', () => {
            showScreen('duty-gate-screen');
            loadDutyGateScreen();
        });
    }

    const hubCardLibrary = document.getElementById('hub-card-library');
    if (hubCardLibrary) {
        hubCardLibrary.addEventListener('click', () => {
            showScreen('library-screen');
            if (typeof initLibraryScreen === 'function') initLibraryScreen();
        });
    }

    // 6. Quay lại Hub từ các nút Back
    document.querySelectorAll('.btn-back-hub').forEach(btn => {
        btn.addEventListener('click', () => {
            showScreen('quick-hub-screen');
        });
    });

    // 6c. Quay lại Dashboard Giảng viên từ trang nhập điểm
    document.querySelectorAll('.btn-back-lecturer-dashboard').forEach(btn => {
        btn.addEventListener('click', () => {
            if (state.sessionUser && state.sessionUser.role === 'lecturer' && state.sessionUser.department) {
                showScreen('lecturer-grades-screen');
            } else {
                showScreen('lecturer-screen');
            }
        });
    });

    // 6b. Nút "Trở về trang cá nhân" trong admin screen
    const btnAdminBackHome = document.getElementById('btn-admin-back-home');
    if (btnAdminBackHome) {
        btnAdminBackHome.addEventListener('click', () => {
            showScreen('welcome-screen');
        });
    }

    // Gọi thiết lập sự kiện của từng phân hệ con
    setupLearningEventListeners();
    setupYouthEventListeners();
    setupAwardsEventListeners();
    setupScheduleEventListeners();
    setupDutyGateEventListeners();

    // ── REFRESH BUTTON ──
    const btnAppRefresh = document.getElementById('btn-app-refresh');
    if (btnAppRefresh) {
        btnAppRefresh.addEventListener('click', () => {
            // Spin animation
            btnAppRefresh.classList.add('spinning');
            setTimeout(() => btnAppRefresh.classList.remove('spinning'), 700);

            const activeScreen = sessionStorage.getItem('my_ppu_active_screen') || '';
            // Reload the current screen's data
            if (activeScreen === 'admin-screen') {
                if (typeof switchAdminTab === 'function') switchAdminTab(state.activeAdminTab || 'accounts');
            } else if (activeScreen === 'lecturer-screen') {
                if (typeof loadLecturerDashboard === 'function') loadLecturerDashboard();
            } else if (activeScreen === 'lecturer-hub-screen') {
                if (typeof initLecturerHub === 'function') initLecturerHub();
            } else if (activeScreen === 'lecturer-grades-screen') {
                if (typeof loadLecturerClassesForGrades === 'function') loadLecturerClassesForGrades();
            } else if (activeScreen === 'library-screen') {
                if (typeof initLibraryScreen === 'function') initLibraryScreen();
            } else if (activeScreen === 'schedule-screen') {
                if (typeof initScheduleScreen === 'function') initScheduleScreen();
            } else if (activeScreen === 'duty-gate-screen') {
                if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
            } else if (activeScreen === 'study-plan-screen') {
                if (typeof renderStudyPlan === 'function') renderStudyPlan();
            } else if (activeScreen === 'study-results-screen') {
                if (typeof renderGrades === 'function') renderGrades();
            } else if (activeScreen === 'youth-union-screen') {
                if (typeof renderYouthUnionSection === 'function') renderYouthUnionSection();
            } else if (activeScreen === 'awards-screen') {
                if (typeof renderAwardsSection === 'function') renderAwardsSection();
            } else if (activeScreen === 'quick-hub-screen') {
                if (state.currentUser) updateHubStats();
            } else {
                // Fallback: full page reload
                window.location.reload();
            }
            showToast('Đã làm mới dữ liệu', 'success');
        });
    }

    // ── QUICK NAV DRAWER ──
    const btnAppMenu = document.getElementById('btn-app-menu');
    const drawerOverlay = document.getElementById('drawer-quick-nav');
    const btnCloseDrawer = document.getElementById('btn-close-drawer');

    function openDrawer() {
        if (!drawerOverlay) return;
        buildDrawerNav();
        drawerOverlay.style.display = 'flex';
        requestAnimationFrame(() => drawerOverlay.classList.add('active'));
    }

    function closeDrawer() {
        if (!drawerOverlay) return;
        drawerOverlay.classList.remove('active');
        setTimeout(() => { drawerOverlay.style.display = 'none'; }, 300);
    }

    if (btnAppMenu) btnAppMenu.addEventListener('click', openDrawer);
    
    // Đăng ký sự kiện trên Mobile Top Bar
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', openDrawer);
    
    const mobileAvatarBtn = document.getElementById('mobile-user-avatar-char');
    if (mobileAvatarBtn) {
        mobileAvatarBtn.addEventListener('click', () => {
            const personalProfileBtn = document.getElementById('btn-personal-profile');
            if (personalProfileBtn) personalProfileBtn.click();
        });
    }

    if (btnCloseDrawer) btnCloseDrawer.addEventListener('click', closeDrawer);

    // Close on overlay background click
    if (drawerOverlay) {
        drawerOverlay.addEventListener('click', (e) => {
            if (e.target === drawerOverlay) closeDrawer();
        });
    }

    // ── DRAWER FOOTER BUTTONS ──
    const drawerBtnRefresh = document.getElementById('drawer-btn-refresh');
    const drawerBtnProfile = document.getElementById('drawer-btn-profile');
    const drawerBtnLogout  = document.getElementById('drawer-btn-logout');

    if (drawerBtnRefresh) {
        drawerBtnRefresh.addEventListener('click', () => {
            closeDrawer();
            // Trigger refresh based on current screen
            drawerBtnRefresh.querySelector('span:first-child').style.animation = 'spin 0.6s linear';
            setTimeout(() => drawerBtnRefresh.querySelector('span:first-child').style.animation = '', 700);
            const activeScreen = sessionStorage.getItem('my_ppu_active_screen') || '';
            if (activeScreen === 'admin-screen') {
                if (typeof switchAdminTab === 'function') switchAdminTab(state.activeAdminTab || 'accounts');
            } else if (activeScreen === 'lecturer-screen') {
                if (typeof loadLecturerDashboard === 'function') loadLecturerDashboard();
            } else if (activeScreen === 'lecturer-hub-screen') {
                if (typeof initLecturerHub === 'function') initLecturerHub();
            } else if (activeScreen === 'lecturer-grades-screen') {
                if (typeof loadLecturerClassesForGrades === 'function') loadLecturerClassesForGrades();
            } else if (activeScreen === 'library-screen') {
                if (typeof initLibraryScreen === 'function') initLibraryScreen();
            } else if (activeScreen === 'schedule-screen') {
                if (typeof initScheduleScreen === 'function') initScheduleScreen();
            } else if (activeScreen === 'duty-gate-screen') {
                if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
            } else if (activeScreen === 'study-plan-screen') {
                if (typeof renderStudyPlan === 'function') renderStudyPlan();
            } else if (activeScreen === 'study-results-screen') {
                if (typeof renderGrades === 'function') renderGrades();
            } else if (activeScreen === 'youth-union-screen') {
                if (typeof renderYouthUnionSection === 'function') renderYouthUnionSection();
            } else if (activeScreen === 'awards-screen') {
                if (typeof renderAwardsSection === 'function') renderAwardsSection();
            } else if (activeScreen === 'quick-hub-screen') {
                if (state.currentUser && typeof updateHubStats === 'function') updateHubStats();
            } else {
                window.location.reload();
            }
            showToast('Đã làm mới dữ liệu', 'success');
        });
    }

    if (drawerBtnProfile) {
        drawerBtnProfile.addEventListener('click', () => {
            closeDrawer();
            setTimeout(() => {
                const btn = document.getElementById('btn-personal-profile');
                if (btn) btn.click();
            }, 320);
        });
    }

    if (drawerBtnLogout) {
        drawerBtnLogout.addEventListener('click', () => {
            closeDrawer();
            setTimeout(() => {
                const btn = document.getElementById('btn-change-user');
                if (btn) btn.click();
            }, 320);
        });
    }

    // Personal Profile modal screen view switching
    const btnEditProfileTrigger = document.getElementById('btn-edit-profile-trigger');
    const btnChangePasswordTrigger = document.getElementById('btn-change-password-trigger');
    const btnBackToView1 = document.getElementById('btn-back-to-view-1');
    const btnBackToView2 = document.getElementById('btn-back-to-view-2');
    
    if (btnEditProfileTrigger) {
        btnEditProfileTrigger.addEventListener('click', () => {
            document.getElementById('profile-view-mode').style.display = 'none';
            document.getElementById('profile-edit-mode').style.display = 'block';
            document.getElementById('profile-password-mode').style.display = 'none';
        });
    }
    if (btnChangePasswordTrigger) {
        btnChangePasswordTrigger.addEventListener('click', () => {
            document.getElementById('profile-view-mode').style.display = 'none';
            document.getElementById('profile-edit-mode').style.display = 'none';
            document.getElementById('profile-password-mode').style.display = 'block';
        });
    }
    const showProfileViewMode = () => {
        document.getElementById('profile-view-mode').style.display = 'block';
        document.getElementById('profile-edit-mode').style.display = 'none';
        document.getElementById('profile-password-mode').style.display = 'none';
    };
    if (btnBackToView1) btnBackToView1.addEventListener('click', showProfileViewMode);
    if (btnBackToView2) btnBackToView2.addEventListener('click', showProfileViewMode);
}

function buildDrawerNav() {
    const container = document.getElementById('drawer-nav-links');
    if (!container) return;
    container.innerHTML = '';

    const user = state.sessionUser;
    if (!user) return;

    // Show user info in drawer header
    const drawerProfileName = document.getElementById('drawer-profile-name');
    const drawerProfileRole = document.getElementById('drawer-profile-role');
    const drawerProfileAvatarChar = document.getElementById('drawer-profile-avatar-char');
    
    const roleLabel = user.role === 'admin' ? 'Quản trị viên' :
        user.role === 'lecturer' ? (user.department ? `GV Khoa ${user.department}` : 'Giảng viên Chủ nhiệm') :
        user.student_id === 'thuvien' ? 'Cán bộ Thư viện' : 'Học viên';
        
    if (drawerProfileName) drawerProfileName.innerText = user.name || user.student_id;
    if (drawerProfileRole) drawerProfileRole.innerText = roleLabel;
    
    if (drawerProfileAvatarChar) {
        if (user.role === 'admin') drawerProfileAvatarChar.innerText = 'QT';
        else if (user.student_id === 'thuvien') drawerProfileAvatarChar.innerText = 'TV';
        else if (user.role === 'lecturer') drawerProfileAvatarChar.innerText = 'GV';
        else {
            const nameParts = (user.name || '').trim().split(' ');
            drawerProfileAvatarChar.innerText = nameParts.length > 0 && nameParts[nameParts.length - 1] ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'SV';
        }
    }

    const activeScreen = sessionStorage.getItem('my_ppu_active_screen') || '';

    // Define SVGs for unified icons
    const svgIcons = {
        overview: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></svg>`,
        users: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>`,
        user: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>`,
        class: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>`,
        calendar: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>`,
        bell: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>`,
        log: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>`,
        home: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>`,
        shield: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
        edit: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" /></svg>`,
        book: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>`,
        bookOpen: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg>`,
        activity: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>`,
        award: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="7" /><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" /></svg>`,
        refresh: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" /></svg>`,
        logout: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>`
    };

    function closeDrawerAndGo(callback) {
        const overlay = document.getElementById('drawer-quick-nav');
        if (overlay) {
            overlay.classList.remove('active');
            setTimeout(() => { overlay.style.display = 'none'; if (callback) callback(); }, 300);
        } else {
            if (callback) callback();
        }
    }

    function addTitle(text) {
        const el = document.createElement('div');
        el.className = 'drawer-nav-section-title';
        el.innerText = text;
        container.appendChild(el);
    }

    function addItem(icon, label, screenId, callback) {
        const isActive = screenId && activeScreen === screenId;
        const btn = document.createElement('button');
        btn.className = 'drawer-nav-item' + (isActive ? ' active-nav' : '');
        btn.innerHTML = `<span class="nav-icon">${icon}</span><span>${label}</span>`;
        if (isActive) {
            btn.title = 'Đang ở trang này';
        }
        btn.addEventListener('click', () => closeDrawerAndGo(callback));
        container.appendChild(btn);
    }

    const isAdmin = isAdminOrHighLeader(user);
    const isLecturer = user.role === 'lecturer';
    const isLibrarian = user.student_id === 'thuvien' || user.role === 'librarian';

    // --- Admin nav ---
    if (isAdmin) {
        addTitle('Quản trị hệ thống');
        addItem(svgIcons.overview, 'Tổng quan', 'admin-screen', () => {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') switchAdminTab('hub');
        });
        addItem(svgIcons.user, 'Quản lý học viên', '', () => {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') switchAdminTab('accounts');
        });
        addItem(svgIcons.class, 'Quản lý lớp học', '', () => {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') switchAdminTab('classes');
        });
        addItem(svgIcons.users, 'Quản lý giảng viên', '', () => {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') switchAdminTab('lecturers');
        });
        addItem(svgIcons.calendar, 'Lịch thi', '', () => {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') switchAdminTab('exams');
        });
        addItem(svgIcons.bell, 'Thông báo', '', () => {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') switchAdminTab('announcements');
        });
        addItem(svgIcons.log, 'Nhật ký hệ thống', '', () => {
            showScreen('admin-screen');
            if (typeof switchAdminTab === 'function') switchAdminTab('logs');
        });
    }

    // --- Lecturer nav ---
    if (isLecturer) {
        addTitle('Cổng Giảng viên');
        addItem(svgIcons.home, 'Trang chủ Giảng viên', 'lecturer-hub-screen', () => {
            showScreen('lecturer-hub-screen');
            if (typeof initLecturerHub === 'function') initLecturerHub();
        });
        if (!user.department) {
            addItem(svgIcons.users, 'Danh sách lớp chủ nhiệm', 'lecturer-screen', () => {
                showScreen('lecturer-screen');
                if (typeof loadLecturerDashboard === 'function') loadLecturerDashboard();
            });
            addItem(svgIcons.shield, 'Trực gác & Ra vào', 'duty-gate-screen', () => {
                showScreen('duty-gate-screen');
                if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
            });
        } else {
            addItem(svgIcons.edit, 'Nhập điểm', 'lecturer-grades-screen', () => {
                showScreen('lecturer-grades-screen');
                if (typeof loadLecturerClassesForGrades === 'function') loadLecturerClassesForGrades();
            });
        }
        addItem(svgIcons.calendar, 'Thời khóa biểu', 'schedule-screen', () => {
            showScreen('schedule-screen');
            if (typeof initScheduleScreen === 'function') initScheduleScreen();
        });
        addItem(svgIcons.bookOpen, 'Thư viện số', 'library-screen', () => {
            showScreen('library-screen');
            if (typeof initLibraryScreen === 'function') initLibraryScreen();
        });
    }

    // --- Librarian nav ---
    if (isLibrarian) {
        addTitle('Thư viện số');
        addItem(svgIcons.bookOpen, 'Quản lý Thư viện', 'library-screen', () => {
            showScreen('library-screen');
            if (typeof initLibraryScreen === 'function') initLibraryScreen();
        });
    }

    // --- Student nav ---
    if (!isAdmin && !isLecturer && !isLibrarian) {
        
        addItem(svgIcons.home, 'Trang chủ', 'quick-hub-screen', () => showScreen('quick-hub-screen'));
        addItem(svgIcons.book, 'Kế hoạch học tập', 'study-plan-screen', () => {
            showScreen('study-plan-screen');
            if (typeof renderStudyPlan === 'function') renderStudyPlan();
        });
        addItem(svgIcons.activity, 'Kết quả học tập', 'study-results-screen', () => {
            showScreen('study-results-screen');
            if (typeof renderGrades === 'function') renderGrades();
        });
        addItem(svgIcons.users, 'Hoạt động Đoàn', 'youth-union-screen', () => {
            showScreen('youth-union-screen');
            if (typeof renderYouthUnionSection === 'function') renderYouthUnionSection();
        });
        addItem(svgIcons.award, 'Khen thưởng', 'awards-screen', () => {
            showScreen('awards-screen');
            if (typeof renderAwardsSection === 'function') renderAwardsSection();
        });
        addItem(svgIcons.calendar, 'Thời khóa biểu', 'schedule-screen', () => {
            showScreen('schedule-screen');
            if (typeof initScheduleScreen === 'function') initScheduleScreen();
        });
        addItem(svgIcons.calendar, 'Lịch thi', 'exam-schedule-screen', () => showScreen('exam-schedule-screen'));
        addItem(svgIcons.shield, 'Trực gác & Ra vào', 'duty-gate-screen', () => {
            showScreen('duty-gate-screen');
            if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
        });
        addItem(svgIcons.bookOpen, 'Thư viện số', 'library-screen', () => {
            showScreen('library-screen');
            if (typeof initLibraryScreen === 'function') initLibraryScreen();
        });
    }

    // --- System nav ---
    addTitle('Hệ thống');
    
    // Add "Làm mới dữ liệu"
    const btnRefresh = document.createElement('button');
    btnRefresh.className = 'drawer-nav-item';
    btnRefresh.innerHTML = `<span class="nav-icon">${svgIcons.refresh}</span><span>Làm mới dữ liệu</span>`;
    btnRefresh.addEventListener('click', () => {
        closeDrawerAndGo(() => {
            const hiddenBtn = document.getElementById('btn-app-refresh');
            if (hiddenBtn) hiddenBtn.click();
        });
    });
    container.appendChild(btnRefresh);

    // Add "Đăng xuất"
    const btnLogout = document.createElement('button');
    btnLogout.className = 'drawer-nav-item drawer-nav-item-logout';
    btnLogout.style.color = '#ef4444'; // Red logout text
    btnLogout.innerHTML = `<span class="nav-icon">${svgIcons.logout}</span><span style="color: #ef4444; font-weight: 700;">Đăng xuất</span>`;
    btnLogout.addEventListener('click', () => {
        closeDrawerAndGo(() => {
            const hiddenBtn = document.getElementById('btn-change-user');
            if (hiddenBtn) hiddenBtn.click();
        });
    });
    container.appendChild(btnLogout);
}

// Placeholder function in case it's referenced before definition
if (typeof updateHubStats === 'undefined') {
    function updateHubStats() {}
}

// --- CẬP NHẬT LẠI DỮ LIỆU TỪ SERVER ---
async function refreshCourseData() {
    if (!state.currentUser) return;
    try {
        const data = await API.getUserCourses(state.currentUser.id);
        state.courses = data.courses;
        state.homeroom_teacher = data.homeroom_teacher || null;
        
        try {
            state.activities = await API.getActivities(state.currentUser.id);
        } catch (actErr) {
            console.error('Failed to load activities during refresh', actErr);
        }

        try {
            state.awards = await API.getAwards(state.currentUser.id);
        } catch (awErr) {
            console.error('Failed to load awards during refresh', awErr);
        }
        
        refreshUI();
        
        const activeTabBtn = document.querySelector('.main-tab-btn.active');
        if (activeTabBtn && activeTabBtn.dataset.tab === 'youth-union') {
            refreshYouthUnionUI();
        }
        
        const awardsScreen = document.getElementById('awards-screen');
        if (awardsScreen && awardsScreen.style.display !== 'none') {
            refreshAwardsUI();
        }
    } catch (error) {
        showToast('Không thể đồng bộ dữ liệu với server.', 'error');
    }
}

// --- RENDER DỮ LIỆU LÊN Trang chủ ---
function renderQuickHub() {
    if (!state.currentUser) return;
    
    document.getElementById('hub-student-name').innerText = state.currentUser.name;
    
    // 1. Chỉ số GPA học tập
    const completedCourses = state.courses.filter(c => c.status === 'Đã hoàn thành');
    const completedCredits = completedCourses.reduce((sum, c) => sum + c.credits, 0);
    const totalCredits = state.courses.reduce((sum, c) => sum + c.credits, 0);
    const progressPercent = totalCredits > 0 ? Math.round((completedCredits / totalCredits) * 100) : 0;
    
    let totalGradeFourPoints = 0;
    let gradedCreditsCount = 0;
    completedCourses.forEach(c => {
        if (c.grade_four !== null && c.final_grade !== null) {
            totalGradeFourPoints += (c.grade_four * c.credits);
            gradedCreditsCount += c.credits;
        }
    });
    const gpaFour = gradedCreditsCount > 0 ? (totalGradeFourPoints / gradedCreditsCount) : 0;
    
    document.getElementById('hub-gpa-val').innerText = gpaFour.toFixed(2);
    document.getElementById('hub-credits-val').innerText = completedCredits;
    
    // Cập nhật Widget di động
    const mobileProgressText = document.getElementById('mobile-progress-text');
    const mobileProgressFill = document.getElementById('mobile-progress-fill');
    const mobileGpaText = document.getElementById('mobile-gpa-text');
    const mobileStandingText = document.getElementById('mobile-standing-text');
    
    if (mobileProgressText) {
        mobileProgressText.innerText = `${completedCredits}/84 TC (${progressPercent}%)`;
    }
    if (mobileProgressFill) {
        mobileProgressFill.style.width = `${progressPercent}%`;
    }
    if (mobileGpaText) {
        mobileGpaText.innerText = gpaFour.toFixed(2);
    }
    
    const hubPercentVal = document.getElementById('hub-percent-val');
    if (hubPercentVal) {
        hubPercentVal.innerText = `${progressPercent}%`;
    }

    const hubStanding = document.getElementById('hub-standing-badge');
    let standingStr = 'Chưa rõ';
    if (gradedCreditsCount === 0) {
        standingStr = 'Chưa tích lũy';
    } else if (gpaFour >= 3.6) {
        standingStr = 'Xuất Sắc';
    } else if (gpaFour >= 3.2) {
        standingStr = 'Giỏi';
    } else if (gpaFour >= 2.5) {
        standingStr = 'Khá';
    } else if (gpaFour >= 2.0) {
        standingStr = 'Trung Bình';
    } else {
        standingStr = 'Yếu';
    }
    
    if (hubStanding) {
        hubStanding.innerText = standingStr;
    }
    if (mobileStandingText) {
        mobileStandingText.innerText = standingStr;
    }
    
    // 2. Chỉ số Hoạt động Đoàn
    const totalActs = state.activities.length;
    const partActs = state.activities.filter(a => a.status === 'Đã tham gia').length;
    
    document.getElementById('hub-act-total-val').innerText = totalActs;
    document.getElementById('hub-act-part-val').innerText = partActs;

    // 3. Chỉ số Thi đua & Khen thưởng
    const totalAwards = state.awards.length;
    const receivedAwards = state.awards.filter(a => a.status === 'Đã nhận').length;
    
    document.getElementById('hub-award-total-val').innerText = totalAwards;
    document.getElementById('hub-award-received-val').innerText = receivedAwards;

    // 4. Lớp thời khóa biểu đã ghim
    const pinnedClass = localStorage.getItem('my_ppu_pinned_class') || '';
    state.pinnedScheduleClass = pinnedClass;
    const hubPinnedClassVal = document.getElementById('hub-pinned-class-val');
    if (hubPinnedClassVal) {
        if (pinnedClass) {
            hubPinnedClassVal.innerText = `Đã ghim: ${pinnedClass}`;
            hubPinnedClassVal.style.background = 'var(--gov-green)';
            hubPinnedClassVal.style.color = '#ffffff';
        } else {
            hubPinnedClassVal.innerText = 'Chưa ghim lớp';
            hubPinnedClassVal.style.background = '#e2e8f0';
            hubPinnedClassVal.style.color = '#475569';
        }
    }
}

function updateLogoutButtonVisibility() {
    const logoutBtn = document.getElementById('btn-change-user');
    if (!logoutBtn) return;
    
    // Check if viewing someone else's profile in 'view' mode
    const isViewingSomeoneElse = state.sessionUser && state.currentUser && state.sessionUser.id !== state.currentUser.id;
    const activeScreen = sessionStorage.getItem('my_ppu_active_screen') || 'quick-hub-screen';
    
    const isStudentProfileScreen = [
        'quick-hub-screen', 'study-plan-screen', 'study-results-screen',
        'youth-union-screen', 'awards-screen', 'schedule-screen',
        'exam-schedule-screen', 'duty-gate-screen'
    ].includes(activeScreen);

    if (isViewingSomeoneElse && state.activeProfileMode === 'view' && isStudentProfileScreen) {
        logoutBtn.style.display = 'none';
    } else {
        logoutBtn.style.display = 'inline-flex';
    }
}

// --- THÊM CÁC HÀM HỖ TRỢ XÁC THỰC & PHÂN QUYỀN TRÊN GIAO DIỆN (NEW) ---

function setupSessionUI() {
    const banner = document.getElementById('profile-access-banner');
    if (banner) banner.style.display = 'none';

    if (!state.sessionUser) {
        document.getElementById('active-user-header').style.display = 'none';
        return;
    }
    
    const header = document.getElementById('active-user-header');
    header.style.display = 'flex';
    
    const nameEl = document.getElementById('active-user-name');
    const idEl = document.getElementById('active-user-id');
    const avatarCharEl = document.getElementById('active-user-avatar-char');
    const mobileAvatarEl = document.getElementById('mobile-user-avatar-char');
    const changeUserBtn = document.getElementById('btn-change-user');
    
    nameEl.innerText = state.sessionUser.name;
    
    let avatarChar = 'SV';
    if (isAdminOrHighLeader(state.sessionUser)) {
        idEl.innerText = state.sessionUser.position ? `Chức vụ: ${state.sessionUser.position}` : 'Vai trò: Quản trị viên';
        avatarChar = 'QT';
        changeUserBtn.innerText = 'Đăng xuất';
    } else if (state.sessionUser.role === 'librarian') {
        idEl.innerText = 'Vai trò: Cán bộ Thư viện';
        avatarChar = 'TV';
        changeUserBtn.innerText = 'Đăng xuất';
    } else if (state.sessionUser.role === 'lecturer') {
        if (state.sessionUser.department) {
            idEl.innerText = `Khoa: ${state.sessionUser.department}`;
        } else {
            idEl.innerText = 'Vai trò: GV Chủ nhiệm';
        }
        avatarChar = 'GV';
        changeUserBtn.innerText = 'Đăng xuất';
    } else {
        idEl.innerText = `MSSV: ${state.sessionUser.student_id}`;
        const nameParts = state.sessionUser.name.trim().split(' ');
        avatarChar = nameParts.length > 0 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'SV';
        changeUserBtn.innerText = 'Đăng xuất';
    }
    
    if (avatarCharEl) avatarCharEl.innerText = avatarChar;
    if (mobileAvatarEl) mobileAvatarEl.innerText = avatarChar;

    // Đảm bảo khôi phục hiển thị nút Đăng xuất và ẩn badge xem hồ sơ người khác khi về Dashboard chính
    const viewingText = document.getElementById('viewing-someone-else-text');
    if (changeUserBtn && viewingText) {
        changeUserBtn.style.display = 'inline-flex';
        viewingText.style.display = 'none';
    }

    // Cấu hình hiển thị nút trở lại cho giảng viên bộ môn
    const backBtnLec = document.querySelectorAll('.btn-back-lecturer-dashboard');
    const breadcrumbLecSep = document.querySelector('.screen-navigation-bar .breadcrumb-separator');
    const breadcrumbLecDash = document.querySelector('.screen-navigation-bar .btn-back-lecturer-dashboard');
    
    if (state.sessionUser.role === 'lecturer' && state.sessionUser.department) {
        backBtnLec.forEach(btn => btn.style.display = 'none');
        if (breadcrumbLecSep) breadcrumbLecSep.style.display = 'none';
        if (breadcrumbLecDash) breadcrumbLecDash.style.display = 'none';
    } else {
        backBtnLec.forEach(btn => {
            btn.style.display = btn.tagName === 'SPAN' ? 'inline-block' : 'inline-flex';
        });
        if (breadcrumbLecSep) breadcrumbLecSep.style.display = 'inline-block';
        if (breadcrumbLecDash) breadcrumbLecDash.style.display = 'inline-block';
    }
    
    // Cập nhật ẩn/hiển thị nút đăng xuất dựa trên chế độ xem hồ sơ
    updateLogoutButtonVisibility();
}

// --- LECTURER & ADMIN MODULES REMOVED FROM APP.JS ---



// --- PUBLIC ANNOUNCEMENTS ---

async function loadPublicAnnouncements() {
    if (!state.sessionUser) return;
    try {
        const anns = await API.getPublicAnnouncements();
        
        const renderTo = (listId, toggleId) => {
            const listEl = document.getElementById(listId);
            if (!listEl) return;
            
            if (anns && anns.length > 0) {
                listEl.innerHTML = anns.map(a => `
                    <div style="padding: 12px; background: #f8fafc; border-radius: 8px; border-left: 3px solid var(--gov-green);">
                        <div style="font-weight: 700; color: var(--gov-ink); font-size: 13px; margin-bottom: 2px;">${a.title}</div>
                        <div style="font-size: 11px; color: var(--text-secondary); margin-bottom: 6px;">${new Date(a.created_at).toLocaleString("vi-VN")}</div>
                        <div style="font-size: 12px; color: var(--gov-ink); white-space: pre-wrap; line-height: 1.4;">${a.content}</div>
                    </div>
                `).join("");
                
                listEl.style.display = "flex";
                const icon = document.getElementById(toggleId);
                if (icon) icon.innerText = "▲ Thu gọn";
            } else {
                listEl.innerHTML = '<div class="empty-state">Hiện không có thông báo nào.</div>';
            }
        };
        
        renderTo("public-announcements-list", "announcements-toggle-icon");
        renderTo("public-announcements-list-lec", "announcements-toggle-icon-lec");
        renderTo("public-announcements-list-lechub", "announcements-toggle-icon-lechub");
        
    } catch (e) {
        console.error("Error loading public announcements:", e);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const bindToggle = (btnId, listId, iconId) => {
        const toggleBtn = document.getElementById(btnId);
        if (toggleBtn) {
            toggleBtn.addEventListener("click", () => {
                const listEl = document.getElementById(listId);
                const icon = document.getElementById(iconId);
                if (listEl.style.display === "none" || listEl.style.display === "") {
                    listEl.style.display = "flex";
                    icon.innerText = "▲ Thu gọn";
                } else {
                    listEl.style.display = "none";
                    icon.innerText = "▼ Mở rộng";
                }
            });
        }
    };
    
    bindToggle("toggle-public-announcements", "public-announcements-list", "announcements-toggle-icon");
    bindToggle("toggle-public-announcements-lec", "public-announcements-list-lec", "announcements-toggle-icon-lec");
    bindToggle("toggle-public-announcements-lechub", "public-announcements-list-lechub", "announcements-toggle-icon-lechub");
});
