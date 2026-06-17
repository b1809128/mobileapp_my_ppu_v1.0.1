/**
 * my_ppu - Student Profiles Module
 * Quản lý danh sách hồ sơ rèn luyện và học viên
 */

// --- TẢI HỒ SƠ HỌC VIÊN TỪ SERVER ---
async function loadUsers() {
    try {
        state.users = await API.getUsers();
        renderProfilesGrid();
    } catch (error) {
        document.getElementById('profiles-list').innerHTML = `
            <div class="empty-state" style="color: var(--accent-red)">
                Không thể kết nối tới máy chủ Flask. Vui lòng kiểm tra lại.
            </div>
        `;
        throw error;
    }
}

// --- RENDER DANH SÁCH HỒ SƠ HỌC VIÊN ---
function renderProfilesGrid() {
    const container = document.getElementById('profiles-list');
    if (!container) return;
    
    if (state.users.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                Chưa có hồ sơ học viên nào. Hãy tạo một hồ sơ mới để bắt đầu!
            </div>
        `;
        return;
    }
    
    container.innerHTML = '';
    
    state.users.forEach(user => {
        const card = document.createElement('div');
        card.className = 'profile-card card';
        
        const nameParts = user.name.trim().split(' ');
        const initial = nameParts.length > 0 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : '?';
        
        card.innerHTML = `
            <div class="profile-card-header">
                <div class="avatar-lg">${initial}</div>
                <button class="btn-delete-profile" title="Xóa vĩnh viễn hồ sơ này">&times;</button>
            </div>
            <div class="profile-card-body">
                <h3>${user.name}</h3>
                <p>MSSV: ${user.student_id}</p>
            </div>
        `;
        
        card.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-delete-profile')) {
                e.stopPropagation();
                if (confirm(`Bạn có thực sự muốn xóa vĩnh viễn hồ sơ của "${user.name}"? Hành động này sẽ xóa toàn bộ điểm số, hoạt động đoàn và khen thưởng.`)) {
                    API.deleteUser(user.id)
                       .then(() => {
                           showToast(`Đã xóa hồ sơ của "${user.name}"`);
                           loadUsers();
                       })
                       .catch(err => showToast(err.message, 'error'));
                }
            } else {
                selectUser(user.id);
            }
        });
        
        container.appendChild(card);
    });
}

// --- CHỌN HỒ SƠ HỌC VIÊN ---
async function selectUser(userId) {
    try {
        const data = await API.getUserCourses(userId);
        state.currentUser = data.user;
        state.courses = data.courses;
        state.homeroom_teacher = data.homeroom_teacher || null;
        
        try {
            state.activities = await API.getActivities(userId);
        } catch (actErr) {
            console.error('Failed to load activities', actErr);
            state.activities = [];
        }

        try {
            state.awards = await API.getAwards(userId);
        } catch (awErr) {
            console.error('Failed to load awards', awErr);
            state.awards = [];
        }
        
        localStorage.setItem('my_ppu_user_id', userId);
        
        // Cập nhật thông tin trên header
        document.getElementById('active-user-name').innerText = state.currentUser.name;
        document.getElementById('active-user-name').title = state.currentUser.name;
        document.getElementById('active-user-id').innerText = `MSSV: ${state.currentUser.student_id}`;
        
        const initial = state.currentUser.name.trim().split(' ').pop().charAt(0).toUpperCase();
        const avatarEl = document.getElementById('active-user-avatar-char');
        if (avatarEl) avatarEl.innerText = initial;

        // Cập nhật banner truy cập hồ sơ dành cho giảng viên/admin
        const banner = document.getElementById('profile-access-banner');
        if (banner) {
            if (state.sessionUser && state.sessionUser.role !== 'student') {
                banner.style.display = 'block';
                const studentClass = state.currentUser.class_name || 'Chưa phân lớp';
                document.getElementById('banner-student-info').innerText = `${state.currentUser.name} (MSSV: ${state.currentUser.student_id} - Lớp: ${studentClass})`;
                
                // Mặc định khởi tạo chế độ xem khi mở hồ sơ mới
                state.activeProfileMode = 'view';
                const modeViewBtn = document.getElementById('btn-mode-view');
                const modeEditBtn = document.getElementById('btn-mode-edit');
                if (modeViewBtn && modeEditBtn) {
                    modeViewBtn.classList.add('active');
                    modeEditBtn.classList.remove('active');
                }
            } else {
                banner.style.display = 'none';
                state.activeProfileMode = 'edit';
            }
        } else {
            state.activeProfileMode = (state.sessionUser && state.sessionUser.role === 'student') ? 'edit' : 'view';
        }
        
        // Kiểm tra xem có đang xem hồ sơ người khác (dành cho giảng viên / admin) hay không và cập nhật hiển thị nút Đăng xuất
        if (typeof updateLogoutButtonVisibility === 'function') {
            updateLogoutButtonVisibility();
        }
        
        populateDepartmentFilters();
        refreshUI();
        
        const isStudent = state.sessionUser && state.sessionUser.role === 'student';
        const savedScreen = sessionStorage.getItem('my_ppu_active_screen');
        const studentScreens = ['study-plan-screen', 'study-results-screen', 'youth-union-screen', 'awards-screen', 'schedule-screen', 'exam-schedule-screen', 'duty-gate-screen'];
        
        if (savedScreen && studentScreens.includes(savedScreen)) {
            showScreen(savedScreen);
            if (savedScreen === 'study-plan-screen') {
                if (typeof renderStudyPlanTable === 'function') renderStudyPlanTable();
            } else if (savedScreen === 'study-results-screen') {
                if (typeof renderStudyResultsTable === 'function') renderStudyResultsTable();
            } else if (savedScreen === 'youth-union-screen') {
                if (typeof renderYouthUnionSection === 'function') renderYouthUnionSection();
            } else if (savedScreen === 'awards-screen') {
                if (typeof renderAwardsSection === 'function') renderAwardsSection();
            } else if (savedScreen === 'schedule-screen') {
                if (typeof initScheduleScreen === 'function') initScheduleScreen();
            } else if (savedScreen === 'exam-schedule-screen') {
                if (typeof openStudentExams === 'function') openStudentExams();
            } else if (savedScreen === 'duty-gate-screen') {
                if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
            }
        } else {
            if (isStudent) {
                showScreen('quick-hub-screen');
            } else {
                showScreen('study-results-screen');
            }
        }
        showToast(`Đã tải hồ sơ học tập của "${state.currentUser.name}"`);
    } catch (error) {
        showToast(error.message, 'error');
    }
}
