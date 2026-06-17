/**
 * modules/admin.js — Quản trị viên: Dashboard, tài khoản, lớp học, chương trình đào tạo
 * Tách từ app.js để giảm kích thước file.
 */

async function loadAdminDashboard() {
    if (state.activeAdminTab === 'accounts' || state.activeAdminTab === 'lecturers') {
        await loadAdminAccounts();
    } else if (state.activeAdminTab === 'classes') {
        await loadAdminClasses();
    } else if (state.activeAdminTab === 'logs') {
        await loadAdminLogs();
    } else if (state.activeAdminTab === 'home') {
        await loadAdminHome();
    } else if (state.activeAdminTab === 'curriculum') {
        await loadAdminCurriculum();
    } else if (state.activeAdminTab === 'announcements') {
        await loadAdminAnnouncements();
    } else if (state.activeAdminTab === 'exams') {
        if (typeof loadAdminExams === 'function') await loadAdminExams();
    }
}

async function loadAdminHome() {
    try {
        const stats = await API.getAdminDashboard();
        
        // 1. Phân bố điểm
        const totalGrades = Object.values(stats.grade_distribution).reduce((a, b) => a + b, 0);
        const hasGrades = totalGrades > 0;
        const mockGrades = { 'A': 45, 'B': 120, 'C': 85, 'D': 20, 'F': 5 };
        const totalMockGrades = 275;
        
        ['A', 'B', 'C', 'D', 'F'].forEach(grade => {
            const el = document.getElementById(`admin-chart-${grade}`);
            if (el) {
                const count = hasGrades ? (stats.grade_distribution[grade] || 0) : mockGrades[grade];
                const pct = hasGrades ? (totalGrades > 0 ? (count / totalGrades * 100) : 0) : (count / totalMockGrades * 100);
                el.style.height = `${Math.max(pct, 5)}%`;
                el.innerText = count;
                el.title = `${count} sinh viên (${pct.toFixed(1)}%) ${hasGrades ? '' : '(Dữ liệu mẫu)'}`;
            }
        });
        
        // 2. Top sinh viên
        const topListEl = document.getElementById('admin-top-students-list');
        const displayStudents = (stats.top_students && stats.top_students.length > 0) ? stats.top_students : [
            {name: "Nguyễn Văn A (Mẫu)", student_id: "PPU001", class_name: "Lớp A", cgpa: 3.95},
            {name: "Trần Thị B (Mẫu)", student_id: "PPU002", class_name: "Lớp A", cgpa: 3.85},
            {name: "Lê Văn C (Mẫu)", student_id: "PPU003", class_name: "Lớp B", cgpa: 3.75}
        ];
        
        topListEl.innerHTML = displayStudents.map((st, idx) => `
            <div class="admin-top-student-row" data-student-id="${st.student_id}" style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8fafc; border-radius: 8px; cursor: pointer; transition: background 0.2s;">
                <div style="display: flex; gap: 10px; align-items: center;">
                    <span style="font-weight: 800; color: ${idx === 0 ? '#fbbf24' : (idx === 1 ? '#94a3b8' : '#cd7f32')}; width: 20px;">#${idx+1}</span>
                    <div>
                        <div style="font-weight: 700; font-size: 13px; color: var(--gov-ink);">${st.name}</div>
                        <div style="font-size: 11px; color: var(--text-secondary);">${st.student_id} | ${st.class_name || ''}</div>
                    </div>
                </div>
                <div style="font-weight: 800; font-size: 16px; color: var(--gov-green-dark);">${st.cgpa ? st.cgpa.toFixed(2) : '-'}</div>
            </div>
        `).join('');

        topListEl.querySelectorAll('.admin-top-student-row').forEach(row => {
            row.addEventListener('mouseover', () => row.style.background = '#f1f5f9');
            row.addEventListener('mouseout', () => row.style.background = '#f8fafc');
            row.addEventListener('click', () => selectUserByStudentId(row.dataset.studentId));
        });
        
        // 3. Cảnh báo học vụ
        const warnings = await API.getAdminWarnings();
        const warningsTbody = document.getElementById('admin-warnings-table-body');
        const displayWarnings = (warnings && warnings.length > 0) ? warnings : [
            {student_id: "PPU099", name: "Phạm Văn D (Mẫu)", class_name: "Lớp C", courses_completed: 15, cgpa: 1.8},
            {student_id: "PPU100", name: "Vũ Thị E (Mẫu)", class_name: "Lớp B", courses_completed: 12, cgpa: 1.95}
        ];
        
        warningsTbody.innerHTML = displayWarnings.map(w => `
            <tr class="admin-warning-row" data-student-id="${w.student_id}" style="background: rgba(200, 16, 46, 0.03); cursor: pointer; transition: background 0.2s;">
                <td class="text-center" style="font-weight: 700;">${w.student_id}</td>
                <td style="font-weight: 600; color: var(--accent-red);">${w.name}</td>
                <td>${w.class_name || '-'}</td>
                <td class="text-center">${w.courses_completed}</td>
                <td class="text-center" style="font-weight: 800; color: var(--accent-red);">${w.cgpa ? w.cgpa.toFixed(2) : '-'}</td>
            </tr>
        `).join('');

        warningsTbody.querySelectorAll('.admin-warning-row').forEach(row => {
            row.addEventListener('mouseover', () => row.style.background = 'rgba(200, 16, 46, 0.08)');
            row.addEventListener('mouseout', () => row.style.background = 'rgba(200, 16, 46, 0.03)');
            row.addEventListener('click', () => selectUserByStudentId(row.dataset.studentId));
        });
        
    } catch (error) {
        console.error(error);
        showToast('Không tải được Dashboard', 'error');
    }
}

async function loadAdminCurriculum() {
    try {
        const selectEl = document.getElementById('admin-curriculum-file-select');
        if (selectEl && selectEl.options.length <= 1) {
            try {
                const files = await API.getAvailableCurriculums();
                selectEl.innerHTML = '<option value="">-- Chọn chương trình đào tạo --</option>';
                files.forEach(f => {
                    const opt = document.createElement('option');
                    opt.value = f;
                    opt.innerText = f;
                    selectEl.appendChild(opt);
                });
                // Tự chọn file đầu tiên nếu có
                if (files.length > 0) {
                    selectEl.value = files[0];
                }
                selectEl.addEventListener('change', () => {
                    loadAdminCurriculum();
                });
            } catch (err) {
                console.error("Lỗi khi tải danh sách file KHHT", err);
            }
        }
        
        const selectedFile = selectEl ? selectEl.value : '';
        if (!selectedFile) {
            const tbody = document.getElementById('admin-curriculum-rows');
            if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="empty-state">Vui lòng chọn chương trình đào tạo.</td></tr>';
            return;
        }
        const courses = await API.getAdminCurriculum(selectedFile);
        
        // Curriculum Stats
        const totalCourses = courses ? courses.length : 0;
        let totalCredits = 0;
        const semesterStats = {};
        
        if (courses) {
            courses.forEach(c => {
                totalCredits += (c.credits || 0);
                const sem = c.semester || 'Khác';
                if (!semesterStats[sem]) semesterStats[sem] = 0;
                semesterStats[sem]++;
            });
        }
        
        const elTotalCourses = document.getElementById('admin-stat-total-courses');
        const elTotalCredits = document.getElementById('admin-stat-total-credits');
        if (elTotalCourses) elTotalCourses.innerText = totalCourses;
        if (elTotalCredits) elTotalCredits.innerText = totalCredits;
        
        const statsBarsContainer = document.getElementById('admin-curriculum-stats-bars');
        if (statsBarsContainer) {
            statsBarsContainer.innerHTML = '';
            
            const sortedSemesters = Object.keys(semesterStats).sort((a, b) => {
                const map = {'I':1, 'II':2, 'III':3, 'IV':4, 'V':5, 'VI':6, 'VII':7, 'VIII':8, 'Khác':999};
                const valA = map[a] || 99;
                const valB = map[b] || 99;
                return valA - valB;
            });
            
            const colors = [
                ['#10b981', '#059669'], // Green
                ['#3b82f6', '#2563eb'], // Blue
                ['#8b5cf6', '#7c3aed'], // Purple
                ['#f59e0b', '#d97706'], // Orange
                ['#ef4444', '#dc2626']  // Red
            ];
            
            sortedSemesters.forEach((sem, idx) => {
                const count = semesterStats[sem];
                const pct = totalCourses > 0 ? Math.round((count / totalCourses) * 100) : 0;
                const colorPair = colors[idx % colors.length];
                
                const row = document.createElement('div');
                row.style.display = 'flex';
                row.style.alignItems = 'center';
                row.style.gap = '10px';
                
                row.innerHTML = `
                    <span style="width: 140px; font-size: 12px; font-weight: 600; color: var(--text-secondary);">Học kỳ ${sem}</span>
                    <div style="flex: 1; height: 12px; background: #e2e8f0; border-radius: 6px; overflow: hidden; position: relative;">
                        <div style="width: ${pct}%; height: 100%; background: linear-gradient(90deg, ${colorPair[0]}, ${colorPair[1]}); border-radius: 6px; transition: width 0.6s ease;"></div>
                    </div>
                    <span style="width: 60px; text-align: right; font-size: 12px; font-weight: 700; color: ${colorPair[0]};">${count} (${pct}%)</span>
                `;
                
                statsBarsContainer.appendChild(row);
            });
        }
        
        const tbody = document.getElementById('admin-curriculum-rows');
        if (courses && courses.length > 0) {
            tbody.innerHTML = courses.map((c, idx) => `
                <tr>
                    <td><input type="text" class="curr-input-code" value="${c.code}" data-idx="${idx}" style="padding: 4px; font-size: 12px; font-weight: 600;"></td>
                    <td><input type="text" class="curr-input-name" value="${c.name}" data-idx="${idx}" style="padding: 4px; font-size: 12px;"></td>
                    <td class="text-center"><input type="number" class="curr-input-credits" value="${c.credits}" data-idx="${idx}" style="width: 50px; padding: 4px; text-align: center;"></td>
                    <td class="text-center"><input type="number" class="curr-input-hours" value="${c.hours}" data-idx="${idx}" style="width: 50px; padding: 4px; text-align: center;"></td>
                    <td><input type="text" class="curr-input-department" value="${c.department}" data-idx="${idx}" style="padding: 4px; font-size: 12px;"></td>
                    <td class="text-center"><input type="text" class="curr-input-semester" value="${c.semester}" data-idx="${idx}" style="width: 70px; padding: 4px; text-align: center;"></td>
                    <td class="text-center"><button class="btn-text-danger btn-curr-delete" data-idx="${idx}">Xóa</button></td>
                </tr>
            `).join('');
            
            // Re-bind delete events
            document.querySelectorAll('.btn-curr-delete').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.target.closest('tr').remove();
                });
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state">Chưa có môn học chuẩn nào. Nhấn "+ Thêm môn học" để tạo.</td></tr>';
        }
    } catch (e) {
        showToast('Không tải được chương trình đào tạo', 'error');
    }
}

async function loadAdminAnnouncements() {
    try {
        await ensureClassesLoaded();
        const classSelect = document.getElementById('ann-class');
        classSelect.innerHTML = '<option value="ALL">Tất cả lớp</option>' + state.classes.map(c => `<option value="${c.class_name}">${c.class_name}</option>`).join('');
        
        const anns = await API.getAdminAnnouncements();
        const listEl = document.getElementById('admin-announcements-list');
        if (anns && anns.length > 0) {
            listEl.innerHTML = anns.map(a => `
                <div style="padding: 15px; background: #ffffff; border: 1px solid var(--gov-border); border-radius: 12px; position: relative;">
                    <div style="font-weight: 700; color: var(--gov-ink); margin-bottom: 5px;">${a.title}</div>
                    <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">Gửi đến: <strong>${a.target_role === 'ALL' ? 'Tất cả' : (a.target_role === 'student' ? 'Học viên' : 'Giảng viên')}</strong> | Lớp: <strong>${a.target_class === 'ALL' ? 'Tất cả' : a.target_class}</strong> | <span>${new Date(a.created_at).toLocaleString('vi-VN')}</span></div>
                    <div style="font-size: 13px; color: var(--gov-ink); line-height: 1.5; white-space: pre-wrap;">${a.content}</div>
                    <button class="btn-text-danger btn-ann-delete" data-id="${a.id}" style="position: absolute; top: 10px; right: 10px; padding: 4px 8px; font-size: 11px;">Thùng rác</button>
                </div>
            `).join('');
            
            document.querySelectorAll('.btn-ann-delete').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    if (confirm('Bạn có chắc muốn xóa thông báo này?')) {
                        await API.deleteAdminAnnouncement(e.target.dataset.id);
                        showToast('Xóa thông báo thành công');
                        loadAdminAnnouncements();
                    }
                });
            });
        } else {
            listEl.innerHTML = '<div class="empty-state">Chưa có thông báo nào.</div>';
        }
    } catch (e) {
        showToast('Không tải được danh sách thông báo', 'error');
    }
}

// Thêm events cho Curriculum & Announcements
document.addEventListener('DOMContentLoaded', () => {
    // Cập nhật trạng thái hiển thị của các nút view switch ban đầu
    const updateViewToggleButtons = () => {
        if (typeof state === 'undefined') return;
        const btnAccCard = document.getElementById('admin-accounts-view-card');
        const btnAccList = document.getElementById('admin-accounts-view-list');
        if (btnAccCard && btnAccList) {
            if (state.accountsViewStyle === 'list') {
                btnAccCard.classList.remove('active');
                btnAccCard.style.background = 'transparent';
                btnAccCard.style.color = 'var(--text-secondary)';
                btnAccCard.style.boxShadow = 'none';

                btnAccList.classList.add('active');
                btnAccList.style.background = 'white';
                btnAccList.style.color = 'var(--gov-green-dark)';
                btnAccList.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
            } else {
                btnAccList.classList.remove('active');
                btnAccList.style.background = 'transparent';
                btnAccList.style.color = 'var(--text-secondary)';
                btnAccList.style.boxShadow = 'none';

                btnAccCard.classList.add('active');
                btnAccCard.style.background = 'white';
                btnAccCard.style.color = 'var(--gov-green-dark)';
                btnAccCard.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
            }
        }

        const btnLecCard = document.getElementById('admin-lecturers-view-card');
        const btnLecList = document.getElementById('admin-lecturers-view-list');
        if (btnLecCard && btnLecList) {
            if (state.lecturersViewStyle === 'list') {
                btnLecCard.classList.remove('active');
                btnLecCard.style.background = 'transparent';
                btnLecCard.style.color = 'var(--text-secondary)';
                btnLecCard.style.boxShadow = 'none';

                btnLecList.classList.add('active');
                btnLecList.style.background = 'white';
                btnLecList.style.color = 'var(--gov-green-dark)';
                btnLecList.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
            } else {
                btnLecList.classList.remove('active');
                btnLecList.style.background = 'transparent';
                btnLecList.style.color = 'var(--text-secondary)';
                btnLecList.style.boxShadow = 'none';

                btnLecCard.classList.add('active');
                btnLecCard.style.background = 'white';
                btnLecCard.style.color = 'var(--gov-green-dark)';
                btnLecCard.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
            }
        }
    };

    updateViewToggleButtons();

    // Lắng nghe sự kiện chuyển chế độ
    const btnAccCard = document.getElementById('admin-accounts-view-card');
    const btnAccList = document.getElementById('admin-accounts-view-list');
    if (btnAccCard && btnAccList) {
        btnAccCard.addEventListener('click', () => {
            if (state.accountsViewStyle === 'card') return;
            state.accountsViewStyle = 'card';
            localStorage.setItem('my_ppu_accounts_view_style', 'card');
            updateViewToggleButtons();
            renderAdminAccounts();
        });
        btnAccList.addEventListener('click', () => {
            if (state.accountsViewStyle === 'list') return;
            state.accountsViewStyle = 'list';
            localStorage.setItem('my_ppu_accounts_view_style', 'list');
            updateViewToggleButtons();
            renderAdminAccounts();
        });
    }

    const btnLecCard = document.getElementById('admin-lecturers-view-card');
    const btnLecList = document.getElementById('admin-lecturers-view-list');
    if (btnLecCard && btnLecList) {
        btnLecCard.addEventListener('click', () => {
            if (state.lecturersViewStyle === 'card') return;
            state.lecturersViewStyle = 'card';
            localStorage.setItem('my_ppu_lecturers_view_style', 'card');
            updateViewToggleButtons();
            renderAdminLecturers();
        });
        btnLecList.addEventListener('click', () => {
            if (state.lecturersViewStyle === 'list') return;
            state.lecturersViewStyle = 'list';
            localStorage.setItem('my_ppu_lecturers_view_style', 'list');
            updateViewToggleButtons();
            renderAdminLecturers();
        });
    }

    // Thêm dòng môn học mới
    const btnAddCourse = document.getElementById('admin-btn-add-course');
    if (btnAddCourse) {
        btnAddCourse.addEventListener('click', () => {
            const tbody = document.getElementById('admin-curriculum-rows');
            if (tbody.querySelector('.empty-state')) tbody.innerHTML = '';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><input type="text" class="curr-input-code" placeholder="Mã môn" style="padding: 4px; font-size: 12px; font-weight: 600;"></td>
                <td><input type="text" class="curr-input-name" placeholder="Tên môn học" style="padding: 4px; font-size: 12px;"></td>
                <td class="text-center"><input type="number" class="curr-input-credits" value="3" style="width: 50px; padding: 4px; text-align: center;"></td>
                <td class="text-center"><input type="number" class="curr-input-hours" value="45" style="width: 50px; padding: 4px; text-align: center;"></td>
                <td><input type="text" class="curr-input-department" placeholder="Khoa/Bộ môn" style="padding: 4px; font-size: 12px;"></td>
                <td class="text-center"><input type="text" class="curr-input-semester" value="I" style="width: 70px; padding: 4px; text-align: center;"></td>
                <td class="text-center"><button class="btn-text-danger btn-curr-delete">Xóa</button></td>
            `;
            tbody.appendChild(tr);
            tr.querySelector('.btn-curr-delete').addEventListener('click', (e) => tr.remove());
        });
    }

    // Lưu chương trình đào tạo
    const btnSaveCurr = document.getElementById('admin-btn-save-curriculum');
    if (btnSaveCurr) {
        btnSaveCurr.addEventListener('click', async () => {
            const rows = document.querySelectorAll('#admin-curriculum-rows tr');
            const courses = [];
            rows.forEach(tr => {
                if (tr.querySelector('.empty-state')) return;
                const code = tr.querySelector('.curr-input-code').value.trim();
                const name = tr.querySelector('.curr-input-name').value.trim();
                if (!code || !name) return;
                courses.push({
                    code: code,
                    name: name,
                    credits: parseInt(tr.querySelector('.curr-input-credits').value) || 0,
                    hours: parseInt(tr.querySelector('.curr-input-hours').value) || 0,
                    department: tr.querySelector('.curr-input-department').value.trim(),
                    semester: tr.querySelector('.curr-input-semester').value.trim()
                });
            });
            try {
                const selectedFile = document.getElementById('admin-curriculum-file-select')?.value || '';
                if (!selectedFile) {
                    showToast('Vui lòng chọn chương trình đào tạo trước khi lưu.', 'error');
                    return;
                }
                await API.saveAdminCurriculum(courses, selectedFile);
                showToast(`Đã lưu cấu hình chương trình đào tạo (${selectedFile})!`);
                loadAdminCurriculum();
            } catch (e) {
                showToast(e.message, 'error');
            }
        });
    }
    
    // Gửi thông báo
    const btnCreateAnn = document.getElementById('btn-create-announcement');
    if (btnCreateAnn) {
        btnCreateAnn.addEventListener('click', async () => {
            const title = document.getElementById('ann-title').value.trim();
            const content = document.getElementById('ann-content').value.trim();
            const targetRole = document.getElementById('ann-role').value;
            const targetClass = document.getElementById('ann-class').value;
            
            if (!title || !content) {
                showToast('Vui lòng nhập đủ tiêu đề và nội dung', 'error');
                return;
            }
            try {
                btnCreateAnn.disabled = true;
                await API.createAdminAnnouncement({title, content, target_role: targetRole, target_class: targetClass});
                showToast('Gửi thông báo thành công!');
                document.getElementById('ann-title').value = '';
                document.getElementById('ann-content').value = '';
                loadAdminAnnouncements();
            } catch (e) {
                showToast(e.message, 'error');
            } finally {
                btnCreateAnn.disabled = false;
            }
        });
    }
});


async function loadAdminAccounts() {
    try {
        await ensureClassesLoaded();
        const accounts = await API.getAccounts();
        state.accounts = accounts;
        
        // Cập nhật thống kê tài khoản
        updateAdminStats(accounts);

        // Khởi tạo các dropdown filter Lớp và GVCN
        populateAdminFilters(accounts);
        
        // Render danh sách tài khoản
        if (state.activeAdminTab === 'lecturers') {
            renderAdminLecturers();
        } else {
            renderAdminAccounts();
        }
    } catch (error) {
        showToast('Không thể tải danh sách tài khoản.', 'error');
    }
}

function updateAdminStats(accounts) {
    const total = accounts.length;
    const students = accounts.filter(a => a.role === 'student').length;
    const lecturers = accounts.filter(a => a.role === 'lecturer').length;
    const admins = accounts.filter(a => a.role === 'admin').length;
    const deactivated = accounts.filter(a => a.is_active === 0).length;
    
    const totalEl = document.getElementById('admin-total-accounts');
    const studentsEl = document.getElementById('admin-total-students');
    const lecturersEl = document.getElementById('admin-total-lecturers');
    const adminsEl = document.getElementById('admin-total-admins');
    const deactivatedEl = document.getElementById('admin-total-deactivated');
    
    if (totalEl) totalEl.innerText = total;
    if (studentsEl) studentsEl.innerText = students;
    if (lecturersEl) lecturersEl.innerText = lecturers;
    if (adminsEl) adminsEl.innerText = admins;
    if (deactivatedEl) deactivatedEl.innerText = deactivated;

    // Percentages
    const pctStudents = total > 0 ? Math.round((students / total) * 100) : 0;
    const pctLecturers = total > 0 ? Math.round((lecturers / total) * 100) : 0;
    const pctAdmins = total > 0 ? Math.round((admins / total) * 100) : 0;

    const pctStudentsEl = document.getElementById('chart-pct-students');
    const pctLecturersEl = document.getElementById('chart-pct-lecturers');
    const pctAdminsEl = document.getElementById('chart-pct-admins');

    if (pctStudentsEl) pctStudentsEl.innerText = `${pctStudents}%`;
    if (pctLecturersEl) pctLecturersEl.innerText = `${pctLecturers}%`;
    if (pctAdminsEl) pctAdminsEl.innerText = `${pctAdmins}%`;

    // Progress Bars
    const barStudents = document.getElementById('chart-bar-students');
    const barLecturers = document.getElementById('chart-bar-lecturers');
    const barAdmins = document.getElementById('chart-bar-admins');

    if (barStudents) barStudents.style.width = `${pctStudents}%`;
    if (barLecturers) barLecturers.style.width = `${pctLecturers}%`;
    if (barAdmins) barAdmins.style.width = `${pctAdmins}%`;

    // SVG Donut Chart Segments
    const C = 408.4; // Circumference (2 * pi * r = 2 * 3.14159 * 65)
    let lenStudents = 0;
    let lenLecturers = 0;
    let lenAdmins = 0;

    if (total > 0) {
        lenStudents = (students / total) * C;
        lenLecturers = (lecturers / total) * C;
        lenAdmins = (admins / total) * C;
    }

    const segStudents = document.getElementById('donut-segment-students');
    const segLecturers = document.getElementById('donut-segment-lecturers');
    const segAdmins = document.getElementById('donut-segment-admins');

    if (segStudents) {
        segStudents.style.strokeDasharray = `${lenStudents} ${C - lenStudents}`;
        segStudents.style.strokeDashoffset = `${C}`;
    }
    if (segLecturers) {
        segLecturers.style.strokeDasharray = `${lenLecturers} ${C - lenLecturers}`;
        segLecturers.style.strokeDashoffset = `${C - lenStudents}`;
    }
    if (segAdmins) {
        segAdmins.style.strokeDasharray = `${lenAdmins} ${C - lenAdmins}`;
        segAdmins.style.strokeDashoffset = `${C - (lenStudents + lenLecturers)}`;
    }
}

function populateAdminFilters(accounts) {
    const classFilter = document.getElementById('admin-accounts-class-filter');
    const lecturerFilter = document.getElementById('admin-accounts-lecturer-filter');
    
    if (!classFilter || !lecturerFilter) return;
    
    // Lưu lại lựa chọn hiện tại để khôi phục
    const currentClass = classFilter.value;
    const currentLecturer = lecturerFilter.value;
    
    // 1. Trích xuất danh sách lớp học của sinh viên
    const classes = new Set();
    accounts.forEach(acc => {
        if (acc.role === 'student' && acc.class_name) {
            classes.add(acc.class_name.trim());
        }
    });
    
    const sortedClasses = Array.from(classes).sort((a, b) => a.localeCompare(b));
    
    classFilter.innerHTML = '<option value="ALL">Tất cả lớp học</option>';
    sortedClasses.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        classFilter.appendChild(opt);
    });
    
    // 2. Trích xuất danh sách giáo viên chủ nhiệm
    const lecturers = accounts.filter(acc => acc.role === 'lecturer');
    
    lecturerFilter.innerHTML = '<option value="ALL">Tất cả GVCN</option>';
    lecturers.forEach(lec => {
        const opt = document.createElement('option');
        opt.value = lec.student_id;
        opt.textContent = `${lec.name} (${lec.student_id})`;
        lecturerFilter.appendChild(opt);
    });
    
    // Khôi phục giá trị đã chọn nếu còn tồn tại trong list mới
    if (Array.from(classFilter.options).some(o => o.value === currentClass)) {
        classFilter.value = currentClass;
    } else {
        classFilter.value = 'ALL';
    }
    
    if (Array.from(lecturerFilter.options).some(o => o.value === currentLecturer)) {
        lecturerFilter.value = currentLecturer;
    } else {
        lecturerFilter.value = 'ALL';
    }
}

function renderAdminAccounts() {
    const grid = document.getElementById('admin-accounts-grid');
    if (!grid) return;
    
    const searchQuery = (document.getElementById('admin-accounts-search')?.value || '').trim().toLowerCase();
    const roleFilter = document.getElementById('admin-accounts-role-filter')?.value || 'ALL';
    const classFilter = document.getElementById('admin-accounts-class-filter')?.value || 'ALL';
    const lecturerFilter = document.getElementById('admin-accounts-lecturer-filter')?.value || 'ALL';
    
    let filtered = (state.accounts || []).filter(acc => acc.role !== 'lecturer');
    
    // 1. Lọc theo GVCN
    if (lecturerFilter !== 'ALL') {
        const selectedLecturer = (state.accounts || []).find(acc => acc.role === 'lecturer' && acc.student_id === lecturerFilter);
        if (selectedLecturer) {
            const lecturerClasses = (selectedLecturer.class_name || '')
                .split(',')
                .map(c => c.trim().toLowerCase())
                .filter(c => c.length > 0);
            
            filtered = filtered.filter(acc => {
                // Giữ lại học viên thuộc lớp GVCN chủ nhiệm
                if (acc.role === 'student' && acc.class_name) {
                    const studentClassLower = acc.class_name.trim().toLowerCase();
                    return lecturerClasses.includes(studentClassLower);
                }
                
                return false;
            });
        }
    }
    
    // 2. Lọc theo Lớp
    if (classFilter !== 'ALL') {
        filtered = filtered.filter(acc => {
            if (acc.role === 'student' && acc.class_name) {
                return acc.class_name.trim() === classFilter;
            }
            return false;
        });
    }
    
    // 3. Lọc theo Vai trò
    if (roleFilter !== 'ALL') {
        filtered = filtered.filter(acc => acc.role === roleFilter);
    }
    
    // 4. Lọc theo Tìm kiếm
    if (searchQuery) {
        filtered = filtered.filter(acc => 
            acc.name.toLowerCase().includes(searchQuery) ||
            acc.student_id.toLowerCase().includes(searchQuery) ||
            (acc.class_name || '').toLowerCase().includes(searchQuery)
        );
    }
    
    // 5. Phân trang Client-side để tránh lag nếu có cả ngàn tài khoản
    const ITEMS_PER_PAGE = 24;
    if (state.accountsCurrentPage === undefined) {
        state.accountsCurrentPage = 1;
    }
    
    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE) || 1;
    if (state.accountsCurrentPage > totalPages) {
        state.accountsCurrentPage = 1;
    }
    
    const startIndex = (state.accountsCurrentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, filtered.length);
    const paginatedItems = filtered.slice(startIndex, endIndex);
    
    const listWrapper = document.getElementById('admin-accounts-list-wrapper');
    const listBody = document.getElementById('admin-accounts-list-body');
    
    if (state.accountsViewStyle === 'list') {
        grid.style.display = 'none';
        if (listWrapper) listWrapper.style.display = 'block';
    } else {
        grid.style.display = 'grid';
        if (listWrapper) listWrapper.style.display = 'none';
    }
    
    if (filtered.length === 0) {
        if (state.accountsViewStyle === 'list') {
            if (listBody) listBody.innerHTML = `<tr><td colspan="7" class="empty-state">Không tìm thấy tài khoản nào khớp với điều kiện lọc.</td></tr>`;
        } else {
            grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Không tìm thấy tài khoản nào khớp với điều kiện lọc.</div>`;
        }
        const oldPagination = document.getElementById('admin-accounts-pagination');
        if (oldPagination) oldPagination.remove();
        return;
    }
    
    grid.innerHTML = '';
    if (listBody) listBody.innerHTML = '';
    
    paginatedItems.forEach(acc => {
        let roleName = 'Học viên';
        let roleClass = 'badge-role-student';
        let avatarInitials = 'SV';
        let accentColor = '#1c9608';
        let bgColor = '#e4f4e1';
        let textColor = '#157406';
        
        if (acc.role === 'admin') {
            accentColor = '#c8102e';
            bgColor = 'rgba(200, 16, 46, 0.08)';
            textColor = '#c8102e';
            roleName = 'Quản trị';
            roleClass = 'badge-role-admin';
            avatarInitials = 'QT';
        } else if (acc.role === 'lecturer') {
            accentColor = '#0284c7';
            bgColor = 'rgba(2, 132, 199, 0.08)';
            textColor = '#0284c7';
            roleName = 'Giảng viên';
            roleClass = 'badge-role-lecturer';
            avatarInitials = 'GV';
        } else {
            const nameParts = acc.name.trim().split(' ');
            avatarInitials = nameParts.length > 0 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'SV';
        }
        
        const statusBadge = acc.is_active === 0 
            ? `<span class="badge-status badge-status-deactive">Khóa</span>` 
            : `<span class="badge-status badge-status-active">Hoạt động</span>`;
            
        const actionButtons = acc.role === 'student' ? `
            <button class="btn btn-header btn-admin-view" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none; background: var(--gov-green-soft); color: var(--gov-green-dark); border-color: var(--gov-border-strong);">Hồ sơ</button>
            <button class="btn btn-header btn-admin-edit" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Sửa</button>
            <button class="btn btn-header btn-header-danger btn-admin-delete" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Xóa</button>
        ` : (acc.role === 'lecturer' ? `
            <button class="btn btn-header btn-admin-view-lec" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none; background: var(--gov-green-soft); color: var(--gov-green-dark); border-color: var(--gov-border-strong);">Hồ sơ</button>
            <button class="btn btn-header btn-admin-edit" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Sửa</button>
            <button class="btn btn-header btn-header-danger btn-admin-delete" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Xóa</button>
        ` : `
            <button class="btn btn-header btn-admin-edit" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Sửa</button>
            <button class="btn btn-header btn-header-danger btn-admin-delete" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Xóa</button>
        `);
        
        let classLabel = 'Lớp học';
        if (acc.role === 'lecturer') {
            classLabel = 'Lớp chủ nhiệm';
        } else if (acc.role === 'admin') {
            classLabel = 'Hệ thống';
        }
        
        let classValue = acc.class_name || '--';
        if (acc.role === 'admin') {
            classValue = 'Toàn quyền';
        } else if (acc.role === 'lecturer') {
            classValue = acc.classes_managed_count ? `<span style="font-weight:bold;color:var(--gov-green-dark);">${acc.classes_managed_count} lớp</span> <span style="font-size:10px;color:var(--text-secondary);">(${acc.class_name})</span>` : '<span style="color:var(--text-secondary);font-size:11px;">Chưa phân công</span>';
        }

        if (state.accountsViewStyle === 'list') {
            const tr = document.createElement('tr');
            if (acc.is_active === 0) {
                tr.style.opacity = '0.7';
            }
            
            tr.innerHTML = `
                <td><span class="font-monospace" style="font-weight:700;">${acc.student_id}</span></td>
                <td><span style="font-weight:600; color:var(--gov-ink);">${acc.name}</span></td>
                <td><span class="badge-role ${roleClass}">${roleName}</span></td>
                <td>${classValue}</td>
                <td><span class="font-monospace">${acc.password}</span></td>
                <td class="text-center">${statusBadge}</td>
                <td class="text-center" style="white-space: nowrap;">
                    <div style="display: flex; gap: 5px; justify-content: center;">
                        ${actionButtons}
                    </div>
                </td>
            `;
            
            if (acc.role === 'student' || acc.role === 'lecturer') {
                tr.style.cursor = 'pointer';
                tr.addEventListener('click', (e) => {
                    if (e.target.closest('.btn-admin-edit') || e.target.closest('.btn-admin-delete') || e.target.closest('.btn-admin-view') || e.target.closest('.btn-admin-view-lec')) {
                        return;
                    }
                    if (acc.role === 'student') {
                        selectUser(acc.id);
                        document.getElementById('btn-back-to-dashboard').style.display = 'inline-flex';
                        document.getElementById('btn-back-to-dashboard').innerText = '← Trở lại Quản trị';
                    } else if (acc.role === 'lecturer') {
                        showLecturerProfile(acc);
                    }
                });
            }
            
            const editBtn = tr.querySelector('.btn-admin-edit');
            if (editBtn) {
                editBtn.addEventListener('click', () => openEditAccountModal(acc));
            }
            
            const deleteBtn = tr.querySelector('.btn-admin-delete');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', async () => {
                    if (confirm(`Bạn có thực sự muốn xóa vĩnh viễn tài khoản "${acc.name}" (${acc.student_id})? Hành động này sẽ xóa toàn bộ dữ liệu liên quan.`)) {
                        try {
                            await API.deleteAccount(acc.id);
                            showToast('Xóa tài khoản thành công.');
                            loadAdminAccounts();
                        } catch (error) {
                            showToast(error.message, 'error');
                        }
                    }
                });
            }
            
            const viewBtn = tr.querySelector('.btn-admin-view');
            if (viewBtn) {
                viewBtn.addEventListener('click', () => {
                    selectUser(acc.id);
                    document.getElementById('btn-back-to-dashboard').style.display = 'inline-flex';
                    document.getElementById('btn-back-to-dashboard').innerText = '← Trở lại Quản trị';
                });
            }

            const viewLecBtn = tr.querySelector('.btn-admin-view-lec');
            if (viewLecBtn) {
                viewLecBtn.addEventListener('click', () => {
                    showLecturerProfile(acc);
                });
            }
            
            listBody.appendChild(tr);
        } else {
            const card = document.createElement('div');
            card.className = 'account-card';
            if (acc.is_active === 0) {
                card.style.opacity = '0.7';
                card.style.filter = 'grayscale(25%)';
            }
            
            card.style.setProperty('--accent-color', accentColor);
            card.style.setProperty('--bg-color', bgColor);
            card.style.setProperty('--text-color', textColor);
            
            card.innerHTML = `
                <div class="account-card-header">
                    <div class="account-avatar">${avatarInitials}</div>
                    <div class="account-title-area">
                        <div class="account-name-container">
                            <h4 class="account-name" title="${acc.name}">${acc.name}</h4>
                            ${statusBadge}
                        </div>
                        <div class="account-meta-row">
                            <span class="badge-role ${roleClass}">${roleName}</span>
                        </div>
                    </div>
                </div>
                <div class="account-card-body">
                    <div class="account-info-item">
                        <span>Mã đăng nhập:</span>
                        <span class="font-monospace">${acc.student_id}</span>
                    </div>
                    <div class="account-info-item">
                        <span>Mật khẩu:</span>
                        <span class="font-monospace">${acc.password}</span>
                    </div>
                    <div class="account-info-item">
                        <span>${classLabel}:</span>
                        <span>${classValue}</span>
                    </div>
                </div>
                <div class="account-card-actions">
                    ${actionButtons}
                </div>
            `;
            
            if (acc.role === 'student' || acc.role === 'lecturer') {
                card.style.cursor = 'pointer';
                card.addEventListener('click', (e) => {
                    if (e.target.closest('.btn-admin-edit') || e.target.closest('.btn-admin-delete') || e.target.closest('.btn-admin-view') || e.target.closest('.btn-admin-view-lec')) {
                        return;
                    }
                    if (acc.role === 'student') {
                        selectUser(acc.id);
                        document.getElementById('btn-back-to-dashboard').style.display = 'inline-flex';
                        document.getElementById('btn-back-to-dashboard').innerText = '← Trở lại Quản trị';
                    } else if (acc.role === 'lecturer') {
                        showLecturerProfile(acc);
                    }
                });
            }
            
            const editBtn = card.querySelector('.btn-admin-edit');
            if (editBtn) {
                editBtn.addEventListener('click', () => openEditAccountModal(acc));
            }
            
            const deleteBtn = card.querySelector('.btn-admin-delete');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', async () => {
                    if (confirm(`Bạn có thực sự muốn xóa vĩnh viễn tài khoản "${acc.name}" (${acc.student_id})? Hành động này sẽ xóa toàn bộ dữ liệu liên quan.`)) {
                        try {
                            await API.deleteAccount(acc.id);
                            showToast('Xóa tài khoản thành công.');
                            loadAdminAccounts();
                        } catch (error) {
                            showToast(error.message, 'error');
                        }
                    }
                });
            }
            
            const viewBtn = card.querySelector('.btn-admin-view');
            if (viewBtn) {
                viewBtn.addEventListener('click', () => {
                    selectUser(acc.id);
                    document.getElementById('btn-back-to-dashboard').style.display = 'inline-flex';
                    document.getElementById('btn-back-to-dashboard').innerText = '← Trở lại Quản trị';
                });
            }

            const viewLecBtn = card.querySelector('.btn-admin-view-lec');
            if (viewLecBtn) {
                viewLecBtn.addEventListener('click', () => {
                    showLecturerProfile(acc);
                });
            }
            
            grid.appendChild(card);
        }
    });

    renderAccountsPagination(filtered.length, totalPages);
}

function renderAccountsPagination(totalItems, totalPages) {
    let paginationDiv = document.getElementById('admin-accounts-pagination');
    if (!paginationDiv) {
        paginationDiv = document.createElement('div');
        paginationDiv.id = 'admin-accounts-pagination';
        paginationDiv.className = 'pagination-container card';
        paginationDiv.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding: 12px 20px; margin-top: 20px; border-radius: 12px;';
        const container = document.querySelector('#admin-tab-accounts .course-list-container');
        if (container) {
            container.after(paginationDiv);
        }
    }
    
    if (totalPages <= 1) {
        paginationDiv.style.display = 'none';
        return;
    }
    
    paginationDiv.style.display = 'flex';
    
    const startNum = (state.accountsCurrentPage - 1) * 24 + 1;
    const endNum = Math.min(state.accountsCurrentPage * 24, totalItems);
    
    paginationDiv.innerHTML = `
        <div class="pagination-info" style="font-size: 13px; color: var(--text-secondary); font-weight: 500;">
            Hiển thị <strong>${startNum}-${endNum}</strong> trong tổng số <strong>${totalItems}</strong> tài khoản
        </div>
        <div class="pagination-buttons" style="display: flex; gap: 8px;">
            <button id="admin-accounts-btn-prev" class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" ${state.accountsCurrentPage === 1 ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>Trang trước</button>
            <span class="pagination-page-num" style="display: flex; align-items: center; justify-content: center; padding: 0 12px; font-size: 13px; font-weight: 700; color: var(--gov-green-dark); background: var(--gov-green-soft); border-radius: 6px;">Trang ${state.accountsCurrentPage} / ${totalPages}</span>
            <button id="admin-accounts-btn-next" class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" ${state.accountsCurrentPage === totalPages ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>Trang sau</button>
        </div>
    `;
    
    const prevBtn = document.getElementById('admin-accounts-btn-prev');
    const nextBtn = document.getElementById('admin-accounts-btn-next');
    
    if (prevBtn && state.accountsCurrentPage > 1) {
        prevBtn.addEventListener('click', () => {
            state.accountsCurrentPage--;
            renderAdminAccounts();
        });
    }
    
    if (nextBtn && state.accountsCurrentPage < totalPages) {
        nextBtn.addEventListener('click', () => {
            state.accountsCurrentPage++;
            renderAdminAccounts();
        });
    }
}

function openAddAccountModal() {
    document.getElementById('modal-account-title').innerText = 'Cấp tài khoản mới';
    document.getElementById('form-account').reset();
    document.getElementById('account-user-id').value = '';
    document.getElementById('account-username').readOnly = false;
    document.getElementById('account-status').value = '1';
    document.getElementById('account-class').value = '';
    document.getElementById('account-rank').value = '';
    document.getElementById('account-position').value = '';
    document.getElementById('account-email').value = '';
    document.getElementById('account-phone').value = '';
    
    toggleModalClassInput('student');
    showModal('modal-account');
}

function openEditAccountModal(acc) {
    document.getElementById('modal-account-title').innerText = `Chỉnh sửa tài khoản: ${acc.student_id}`;
    document.getElementById('account-user-id').value = acc.id;
    document.getElementById('account-name').value = acc.name;
    document.getElementById('account-username').value = acc.student_id;
    document.getElementById('account-username').readOnly = false;
    document.getElementById('account-password').value = acc.password;
    document.getElementById('account-status').value = acc.is_active !== undefined ? acc.is_active.toString() : '1';
    document.getElementById('account-class').value = acc.class_name || '';
    document.getElementById('account-rank').value = acc.rank || '';
    document.getElementById('account-position').value = acc.position || '';
    document.getElementById('account-email').value = acc.email || '';
    document.getElementById('account-phone').value = acc.phone || '';
    
    // Phân biệt vai trò giảng viên homeroom vs giảng viên bộ môn/khoa
    let uiRole = acc.role;
    if (acc.role === 'lecturer') {
        if (acc.department) {
            uiRole = 'lecturer_department';
            const deptSelect = document.getElementById('account-department-select');
            if (deptSelect) {
                deptSelect.value = acc.department;
            }
        } else {
            uiRole = 'lecturer_homeroom';
        }
    }
    document.getElementById('account-role').value = uiRole;
    
    toggleModalClassInput(uiRole);
    
    // Khôi phục giá trị đã chọn dựa trên vai trò
    if (uiRole === 'student') {
        const select = document.getElementById('account-class-select');
        if (select) {
            select.value = acc.class_name || '';
            document.getElementById('account-class').value = select.value;
        }
    } else if (uiRole === 'lecturer_homeroom') {
        const checkedClasses = (acc.class_name || '').split(',').map(c => c.trim().toLowerCase());
        document.querySelectorAll('.account-class-checkbox').forEach(cb => {
            cb.checked = checkedClasses.includes(cb.value.toLowerCase());
        });
        updateAccountClassFromCheckboxes();
    }
    
    showModal('modal-account');
}

function updateAccountClassFromCheckboxes() {
    const checked = Array.from(document.querySelectorAll('.account-class-checkbox:checked'))
        .map(cb => cb.value);
    document.getElementById('account-class').value = checked.join(',');
}

function toggleModalClassInput(role) {
    const classGroup = document.getElementById('group-account-class');
    const classLabel = document.getElementById('label-account-class');
    const containerSelect = document.getElementById('container-class-select');
    const containerCheckboxes = document.getElementById('container-class-checkboxes');
    const deptGroup = document.getElementById('group-account-department');
    
    if (!classGroup || !containerSelect || !containerCheckboxes || !deptGroup) return;
    
    const classes = state.classes || [];
    
    if (role === 'admin') {
        classGroup.style.display = 'none';
        deptGroup.style.display = 'none';
        document.getElementById('account-class').value = '';
    } else if (role === 'lecturer_department') {
        classGroup.style.display = 'none';
        deptGroup.style.display = 'block';
        document.getElementById('account-class').value = '';
    } else if (role === 'lecturer_homeroom') {
        classGroup.style.display = 'block';
        deptGroup.style.display = 'none';
        classLabel.innerText = 'Lớp chủ nhiệm được gán';
        containerSelect.style.display = 'none';
        document.getElementById('wrapper-class-checkboxes').style.display = 'flex';
        
        const currentUserId = document.getElementById('account-user-id').value;
        const currentAcc = state.accounts.find(a => a.id == currentUserId) || {};
        
        const availableClasses = classes.filter(c => {
            if (!c.lecturer_name || c.lecturer_name === 'Chưa phân công') return true;
            if (currentAcc.name && c.lecturer_name.includes(currentAcc.name)) return true;
            return false;
        });
        
        // Render checkboxes
        containerCheckboxes.innerHTML = '';
        if (availableClasses.length === 0) {
            containerCheckboxes.innerHTML = '<span style="font-size:12px; color:var(--text-secondary);">Không có lớp học nào khả dụng!</span>';
        } else {
            availableClasses.forEach(c => {
                const label = document.createElement('label');
                label.style.cssText = 'display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; cursor: pointer; user-select: none; margin: 0; padding: 4px; border-radius: 4px;';
                label.className = 'class-checkbox-label';
                label.innerHTML = `
                    <input type="checkbox" class="account-class-checkbox" value="${c.class_name}" style="cursor: pointer; width: auto;">
                    <span>${c.class_name}</span>
                `;
                
                label.querySelector('input').addEventListener('change', updateAccountClassFromCheckboxes);
                containerCheckboxes.appendChild(label);
            });
        }
        
        const searchInput = document.getElementById('search-class-checkboxes');
        if (searchInput) {
            searchInput.value = '';
            searchInput.oninput = (e) => {
                const query = e.target.value.toLowerCase();
                containerCheckboxes.querySelectorAll('.class-checkbox-label').forEach(lbl => {
                    const txt = lbl.querySelector('span').innerText.toLowerCase();
                    lbl.style.display = txt.includes(query) ? 'flex' : 'none';
                });
            };
        }
        
        updateAccountClassFromCheckboxes();
    } else {
        // default: student
        classGroup.style.display = 'block';
        deptGroup.style.display = 'none';
        classLabel.innerText = 'Lớp học';
        containerSelect.style.display = 'block';
        document.getElementById('wrapper-class-checkboxes').style.display = 'none';
        
        // Populate select
        const select = document.getElementById('account-class-select');
        if (select) {
            select.innerHTML = '';
            if (classes.length === 0) {
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = 'Chưa có lớp học nào';
                select.appendChild(opt);
            } else {
                classes.forEach(c => {
                    const opt = document.createElement('option');
                    opt.value = c.class_name;
                    opt.textContent = c.class_name;
                    select.appendChild(opt);
                });
            }
            
            // Đồng bộ giá trị hiện tại của select
            document.getElementById('account-class').value = select.value;
            
            // Gắn lắng nghe thay đổi
            select.onchange = (e) => {
                document.getElementById('account-class').value = e.target.value;
            };
        }
    }
}

function renderAdminLecturers() {
    const grid = document.getElementById('admin-lecturers-grid');
    if (!grid) return;
    
    const allLecturers = (state.accounts || []).filter(acc => acc.role === 'lecturer');
    const totalLecturers = allLecturers.length;
    const deptLecturers = allLecturers.filter(acc => !!acc.department).length;
    const homeroomLecturers = totalLecturers - deptLecturers;

    const elTotal = document.getElementById('admin-stat-total-lecturers');
    if (elTotal) elTotal.innerText = totalLecturers;

    const pctHomeroom = totalLecturers > 0 ? Math.round((homeroomLecturers / totalLecturers) * 100) : 0;
    const pctDept = totalLecturers > 0 ? Math.round((deptLecturers / totalLecturers) * 100) : 0;

    const elBarHomeroom = document.getElementById('admin-chart-bar-homeroom-lecturers');
    const elStatHomeroom = document.getElementById('admin-stat-homeroom-lecturers');
    if (elBarHomeroom) elBarHomeroom.style.width = `${pctHomeroom}%`;
    if (elStatHomeroom) elStatHomeroom.innerText = `${homeroomLecturers} (${pctHomeroom}%)`;

    const elBarDept = document.getElementById('admin-chart-bar-dept-lecturers');
    const elStatDept = document.getElementById('admin-stat-dept-lecturers');
    if (elBarDept) elBarDept.style.width = `${pctDept}%`;
    if (elStatDept) elStatDept.innerText = `${deptLecturers} (${pctDept}%)`;

    const searchQuery = (document.getElementById('admin-lecturers-search')?.value || '').trim().toLowerCase();
    const typeFilter = document.getElementById('admin-lecturers-type-filter')?.value || 'ALL';
    
    let filtered = [...allLecturers];
    
    // Lọc theo phân loại (GVCN vs Giảng viên khoa)
    if (typeFilter === 'homeroom') {
        filtered = filtered.filter(acc => !acc.department);
    } else if (typeFilter === 'department') {
        filtered = filtered.filter(acc => !!acc.department);
    }
    
    // Lọc theo tìm kiếm
    if (searchQuery) {
        filtered = filtered.filter(acc => 
            acc.name.toLowerCase().includes(searchQuery) ||
            acc.student_id.toLowerCase().includes(searchQuery) ||
            (acc.department || '').toLowerCase().includes(searchQuery)
        );
    }
    
    const listWrapper = document.getElementById('admin-lecturers-list-wrapper');
    const listBody = document.getElementById('admin-lecturers-list-body');
    
    if (state.lecturersViewStyle === 'list') {
        grid.style.display = 'none';
        if (listWrapper) listWrapper.style.display = 'block';
    } else {
        grid.style.display = 'grid';
        if (listWrapper) listWrapper.style.display = 'none';
    }
    
    if (filtered.length === 0) {
        if (state.lecturersViewStyle === 'list') {
            if (listBody) listBody.innerHTML = `<tr><td colspan="7" class="empty-state">Không tìm thấy giảng viên nào khớp với điều kiện lọc.</td></tr>`;
        } else {
            grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Không tìm thấy giảng viên nào khớp với điều kiện lọc.</div>`;
        }
        return;
    }
    
    grid.innerHTML = '';
    if (listBody) listBody.innerHTML = '';
    
    filtered.forEach(acc => {
        const statusBadge = acc.is_active === 0 
            ? `<span class="badge-status badge-status-deactive">Khóa</span>` 
            : `<span class="badge-status badge-status-active">Hoạt động</span>`;
            
        const isDept = !!acc.department;
        const typeBadge = isDept 
            ? `<span class="badge-role" style="background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; display: inline-block;">Giảng viên Khoa</span>`
            : `<span class="badge-role" style="background: #fef3c7; color: #d97706; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; display: inline-block;">GVCN</span>`;
            
        const infoLabel = isDept ? 'Khoa phụ trách' : 'Lớp chủ nhiệm';
        const infoValue = isDept 
            ? `<strong style="color: #0369a1;">${acc.department}</strong>` 
            : (acc.classes_managed_count 
                ? `<span style="font-weight:bold;color:var(--gov-green-dark);">${acc.classes_managed_count} lớp</span> <span style="font-size:10px;color:var(--text-secondary);">(${acc.class_name})</span>` 
                : '<span style="color:var(--text-secondary);font-size:11px;">Chưa phân công</span>');
        
        const actionButtons = `
            <button class="btn btn-header btn-admin-edit" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Sửa</button>
            <button class="btn btn-header btn-header-danger btn-admin-delete" data-id="${acc.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Xóa</button>
        `;

        if (state.lecturersViewStyle === 'list') {
            const tr = document.createElement('tr');
            if (acc.is_active === 0) {
                tr.style.opacity = '0.7';
            }
            
            tr.innerHTML = `
                <td><span class="font-monospace" style="font-weight:700;">${acc.student_id}</span></td>
                <td><span style="font-weight:600; color:var(--gov-ink);">${acc.name}</span></td>
                <td>${typeBadge}</td>
                <td>${infoValue}</td>
                <td><span class="font-monospace">${acc.password}</span></td>
                <td class="text-center">${statusBadge}</td>
                <td class="text-center" style="white-space: nowrap;">
                    <div style="display: flex; gap: 5px; justify-content: center;">
                        ${actionButtons}
                    </div>
                </td>
            `;
            
            tr.style.cursor = 'pointer';
            tr.addEventListener('click', (e) => {
                if (e.target.closest('.btn-admin-edit') || e.target.closest('.btn-admin-delete')) {
                    return;
                }
                showLecturerProfile(acc);
            });
            
            tr.querySelector('.btn-admin-edit').addEventListener('click', () => {
                openEditAccountModal(acc);
            });
            
            tr.querySelector('.btn-admin-delete').addEventListener('click', async () => {
                if (confirm(`Bạn có thực sự muốn xóa vĩnh viễn tài khoản "${acc.name}" (${acc.student_id})? Hành động này sẽ xóa toàn bộ dữ liệu liên quan.`)) {
                    try {
                        await API.deleteAccount(acc.id);
                        showToast('Xóa tài khoản thành công.');
                        loadAdminAccounts();
                    } catch (error) {
                        showToast(error.message, 'error');
                    }
                }
            });
            
            listBody.appendChild(tr);
        } else {
            const card = document.createElement('div');
            card.className = 'account-card';
            if (acc.is_active === 0) {
                card.style.opacity = '0.7';
                card.style.filter = 'grayscale(25%)';
            }
            
            const accentColor = '#0284c7';
            const bgColor = 'rgba(2, 132, 199, 0.08)';
            const textColor = '#0284c7';
            
            card.style.setProperty('--accent-color', accentColor);
            card.style.setProperty('--bg-color', bgColor);
            card.style.setProperty('--text-color', textColor);
            
            card.innerHTML = `
                <div class="account-card-header" style="margin-bottom: 12px;">
                    <div class="account-avatar" style="background: #e0f2fe; color: #0284c7;">GV</div>
                    <div class="account-title-area">
                        <div class="account-name-container">
                            <h4 class="account-name" title="${acc.name}">${acc.name}</h4>
                            ${statusBadge}
                        </div>
                        <div class="account-meta-row">
                            ${typeBadge}
                        </div>
                    </div>
                </div>
                <div class="account-card-body" style="margin-bottom: 15px;">
                    <div class="account-info-item">
                        <span>Mã đăng nhập:</span>
                        <span class="font-monospace">${acc.student_id}</span>
                    </div>
                    <div class="account-info-item">
                        <span>Mật khẩu:</span>
                        <span class="font-monospace">${acc.password}</span>
                    </div>
                    <div class="account-info-item">
                        <span>${infoLabel}:</span>
                        <span>${infoValue}</span>
                    </div>
                </div>
                <div class="account-card-actions">
                    ${actionButtons}
                </div>
            `;
            
            card.querySelector('.btn-admin-edit').addEventListener('click', () => {
                openEditAccountModal(acc);
            });
            
            card.querySelector('.btn-admin-delete').addEventListener('click', async () => {
                if (confirm(`Bạn có thực sự muốn xóa vĩnh viễn tài khoản "${acc.name}" (${acc.student_id})? Hành động này sẽ xóa toàn bộ dữ liệu liên quan.`)) {
                    try {
                        await API.deleteAccount(acc.id);
                        showToast('Xóa tài khoản thành công.');
                        loadAdminAccounts();
                    } catch (error) {
                        showToast(error.message, 'error');
                    }
                }
            });
            
            card.style.cursor = 'pointer';
            card.addEventListener('click', (e) => {
                if (e.target.closest('.btn-admin-edit') || e.target.closest('.btn-admin-delete')) {
                    return;
                }
                showLecturerProfile(acc);
            });
            
            grid.appendChild(card);
        }
    });
}

async function loadAdminLogs() {
    try {
        const query = document.getElementById('admin-logs-search').value.trim();
        const role = document.getElementById('admin-logs-role-filter').value;
        const logs = await API.getLogs(query, role);
        
        // Vẽ biểu đồ logs hoạt động từ 50 logs mới nhất
        renderLogsActivityChart(logs);

        const tbody = document.getElementById('admin-log-rows');
        if (!tbody) return;
        
        if (logs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="empty-state">Không tìm thấy nhật ký hoạt động nào.</td></tr>`;
            return;
        }
        
        tbody.innerHTML = '';
        logs.forEach(log => {
            const tr = document.createElement('tr');
            
            let timeStr = log.timestamp;
            try {
                const t = new Date(log.timestamp);
                if (!isNaN(t.getTime())) {
                    timeStr = t.toLocaleString('vi-VN');
                }
            } catch (err) {}
            
            let roleBadge = '';
            if (log.role === 'admin') roleBadge = `<span class="badge-role badge-role-admin">Admin</span>`;
            else if (log.role === 'lecturer') roleBadge = `<span class="badge-role badge-role-lecturer">Giảng viên</span>`;
            else if (log.role === 'student') roleBadge = `<span class="badge-role badge-role-student">Học viên</span>`;
            else roleBadge = `<span class="badge-role" style="background: #e2e8f0; color: #475569;">Khách</span>`;
            
            tr.innerHTML = `
                <td class="font-monospace" style="font-size: 11.5px; color: var(--text-secondary);">${timeStr}</td>
                <td><strong class="font-monospace">${log.username}</strong></td>
                <td class="text-center">${roleBadge}</td>
                <td>${log.action}</td>
                <td class="text-center font-monospace" style="color: var(--text-muted); font-size: 11px;">${log.ip_address || '127.0.0.1'}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        showToast('Không thể tải nhật ký truy cập.', 'error');
    }
}

function renderLogsActivityChart(logs) {
    const barsContainer = document.getElementById('admin-logs-chart-bars');
    if (!barsContainer) return;
    
    const recentLogs = logs.slice(0, 50);
    
    const categories = {
        auth: { label: '🔐 Hệ thống / Đăng nhập', count: 0, color: '#0284c7' },
        grades: { label: '📝 Hồ sơ / Điểm số', count: 0, color: '#16a34a' },
        accounts: { label: '⚙️ Quản trị tài khoản', count: 0, color: '#c8102e' },
        youth: { label: '🎖️ Đoàn thể / Khen thưởng', count: 0, color: '#eab308' }
    };
    
    recentLogs.forEach(log => {
        const action = (log.action || '').toLowerCase();
        if (action.includes('đăng nhập') || action.includes('đăng xuất') || action.includes('login') || action.includes('logout') || action.includes('truy cập')) {
            categories.auth.count++;
        } else if (action.includes('điểm') || action.includes('môn') || action.includes('gpa') || action.includes('import') || action.includes('tiến độ')) {
            categories.grades.count++;
        } else if (action.includes('tài khoản') || action.includes('role') || action.includes('mật khẩu') || action.includes('ngừng kích hoạt') || action.includes('kích hoạt')) {
            categories.accounts.count++;
        } else {
            categories.youth.count++;
        }
    });
    
    const maxCount = Math.max(...Object.values(categories).map(c => c.count)) || 1;
    
    barsContainer.innerHTML = '';
    
    Object.values(categories).forEach(cat => {
        const pct = (cat.count / 50) * 100;
        const widthPct = (cat.count / maxCount) * 100;
        
        const barRow = document.createElement('div');
        barRow.style.cssText = 'display: grid; grid-template-columns: 200px 1fr 60px; align-items: center; gap: 12px;';
        
        barRow.innerHTML = `
            <div style="font-size: 13px; font-weight: 600; color: var(--text-secondary);">${cat.label}</div>
            <div style="background: rgba(0, 0, 0, 0.05); height: 16px; border-radius: 8px; overflow: hidden; width: 100%;">
                <div style="background: ${cat.color}; width: ${widthPct}%; height: 100%; border-radius: 8px; transition: width 0.6s cubic-bezier(0.1, 0.8, 0.3, 1);"></div>
            </div>
            <div style="font-size: 13px; font-weight: 700; text-align: right; color: var(--text-secondary);">${cat.count} (${pct.toFixed(0)}%)</div>
        `;
        
        barsContainer.appendChild(barRow);
    });
}

async function ensureClassesLoaded() {
    try {
        const classes = await API.getAdminClasses();
        state.classes = classes;
    } catch (error) {
        console.error('Failed to load classes', error);
        state.classes = [];
    }
}

async function loadAdminClasses() {
    try {
        await ensureClassesLoaded();
        renderAdminClasses();
    } catch (error) {
        showToast('Không thể tải danh sách lớp học.', 'error');
    }
}

function renderAdminClasses() {
    const tbody = document.getElementById("admin-class-rows");
    
    const classes = state.classes || [];
    
    // Overview Stats
    const totalClasses = classes.length;
    let totalClassStudents = 0;
    const curriculumStats = {};
    
    classes.forEach(c => {
        totalClassStudents += (c.student_count || 0);
        const curr = c.curriculum_file || 'Chưa gán';
        if (!curriculumStats[curr]) curriculumStats[curr] = 0;
        curriculumStats[curr]++;
    });
    
    const elTotalClasses = document.getElementById('admin-stat-total-classes');
    const elTotalStudents = document.getElementById('admin-stat-total-class-students');
    if (elTotalClasses) elTotalClasses.innerText = totalClasses;
    if (elTotalStudents) elTotalStudents.innerText = totalClassStudents;
    
    const statsBarsContainer = document.getElementById('admin-classes-stats-bars');
    if (statsBarsContainer) {
        statsBarsContainer.innerHTML = '';
        
        const sortedCurriculums = Object.keys(curriculumStats).sort((a, b) => curriculumStats[b] - curriculumStats[a]);
        
        const colors = [
            ['#3b82f6', '#2563eb'], // Blue
            ['#10b981', '#059669'], // Green
            ['#f59e0b', '#d97706'], // Orange
            ['#8b5cf6', '#7c3aed'], // Purple
            ['#ef4444', '#dc2626']  // Red
        ];
        
        sortedCurriculums.forEach((curr, idx) => {
            const count = curriculumStats[curr];
            const pct = totalClasses > 0 ? Math.round((count / totalClasses) * 100) : 0;
            const colorPair = colors[idx % colors.length];
            
            const row = document.createElement('div');
            row.style.display = 'flex';
            row.style.alignItems = 'center';
            row.style.gap = '10px';
            
            row.innerHTML = `
                <span style="width: 140px; font-size: 12px; font-weight: 600; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${curr}">${curr}</span>
                <div style="flex: 1; height: 12px; background: #e2e8f0; border-radius: 6px; overflow: hidden; position: relative;">
                    <div style="width: ${pct}%; height: 100%; background: linear-gradient(90deg, ${colorPair[0]}, ${colorPair[1]}); border-radius: 6px; transition: width 0.6s ease;"></div>
                </div>
                <span style="width: 60px; text-align: right; font-size: 12px; font-weight: 700; color: ${colorPair[0]};">${count} (${pct}%)</span>
            `;
            
            statsBarsContainer.appendChild(row);
        });
    }

    if (!tbody) return;
    
    if (classes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">Chưa có lớp học nào được tạo.</td></tr>';
        return;
    }
    
    tbody.innerHTML = "";
    classes.forEach(c => {
        const tr = document.createElement("tr");
        const curriculumText = c.curriculum_file ? `<span class="badge-status badge-status-active" style="background:#e0f2fe;color:#0369a1;border:none;">${c.curriculum_file}</span>` : `<span style="font-size:11px;color:var(--text-secondary);">Chưa gán CTDT</span>`;
        tr.innerHTML = `
            <td style="padding: 12px 18px;"><strong>${c.class_name}</strong></td>
            <td style="padding: 12px 18px;">${curriculumText}</td>
            <td class="text-center font-weight-bold" style="color: var(--gov-green-dark);">${c.student_count || 0}</td>
            <td style="padding: 12px 18px; color: var(--text-secondary);">${c.lecturer_name || "Chưa phân công"}</td>
            <td class="text-center">
                <button class="btn btn-header btn-view-class" data-name="${c.class_name}" style="padding: 4px 10px; font-size: 11px; text-transform: none; background: var(--gov-green-soft); color: var(--gov-green-dark); border-color: var(--gov-border-strong);">Xem danh sách</button>
                <button class="btn btn-header btn-edit-class" data-id="${c.id}" data-name="${c.class_name}" data-curriculum="${c.curriculum_file || ''}" style="padding: 4px 10px; font-size: 11px; text-transform: none; background: #e0e7ff; color: #3730a3; border-color: #c7d2fe;">Sửa</button>
                <button class="btn btn-header btn-header-danger btn-delete-class" data-id="${c.id}" data-name="${c.class_name}" style="padding: 4px 10px; font-size: 11px; text-transform: none;">Xóa</button>
            </td>
        `;
        
        tr.querySelector('.btn-view-class').addEventListener('click', () => {
            showClassStudentsList(c.class_name);
        });
        
        const btnEdit = tr.querySelector('.btn-edit-class');
        if (btnEdit) {
            btnEdit.addEventListener('click', async () => {
                document.getElementById('form-class').reset();
                document.getElementById('edit-class-id').value = c.id;
                document.getElementById('modal-class-title').innerText = 'Chỉnh Sửa Lớp Học';
                document.getElementById('new-class-name').value = c.class_name;
                document.getElementById('btn-submit-class').innerText = 'Lưu thay đổi';
                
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
                        sel.value = c.curriculum_file || '';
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
                        // Check if this lecturer manages this class
                        if (lec.class_name) {
                            const managed = lec.class_name.split(',').map(x => x.trim());
                            if (managed.includes(c.class_name)) {
                                checkbox.checked = true;
                            }
                        }
                        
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
                } catch(e) { console.error(e); }
                showModal('modal-class');
            });
        }
        
        tr.querySelector('.btn-delete-class').addEventListener('click', async () => {
            if (confirm(`Bạn có thực sự muốn xóa vĩnh viễn lớp học "${c.class_name}"? Hành động này sẽ đặt lại lớp của tất cả sinh viên thuộc lớp này thành Trống.`)) {
                try {
                    await API.deleteAdminClass(c.id);
                    showToast(`Xóa lớp học "${c.class_name}" thành công!`);
                    await loadAdminClasses();
                    const detailContainer = document.getElementById('admin-class-students-container');
                    if (detailContainer && document.getElementById('admin-class-selected-title').innerText === c.class_name) {
                        detailContainer.style.display = 'none';
                    }
                } catch (error) {
                    showToast(error.message, 'error');
                }
            }
        });
        

        
        tbody.appendChild(tr);
    });
}

function showClassStudentsList(className) {
    const container = document.getElementById('admin-class-students-container');
    const title = document.getElementById('admin-class-selected-title');
    const count = document.getElementById('admin-class-selected-count');
    const tbody = document.getElementById('admin-class-students-rows');
    
    if (!container || !title || !count || !tbody) return;
    
    const renderStudents = () => {
        const students = state.accounts.filter(acc => acc.role === 'student' && acc.class_name === className);
        const classData = state.classes.find(c => c.class_name === className);
        const classId = classData ? classData.id : null;
        
        title.innerText = className;
        count.innerText = `${students.length} học viên`;
        
        const btnSample = document.getElementById('admin-btn-class-sample-excel');
        const inputImport = document.getElementById('admin-input-class-import');
        const btnExport = document.getElementById('admin-btn-class-export');
        const btnBulk = document.getElementById('admin-btn-class-bulk-status');
        
        if (btnSample && classId) {
            btnSample.onclick = () => window.location.href = `${API_BASE}/admin/classes/${classId}/sample_excel`;
        }
        if (btnExport && classId) {
            btnExport.onclick = () => window.location.href = `${API_BASE}/admin/classes/${classId}/export_students`;
        }
        if (inputImport && classId) {
            inputImport.onchange = async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                    showToast('Đang xử lý file, vui lòng chờ...');
                    await API.importStudents(classId, file);
                    showToast('Nhập dữ liệu thành công!');
                    e.target.value = '';
                    await loadAdminAccounts();
                    renderStudents();
                    await loadAdminClasses();
                } catch(err) {
                    showToast(err.message, 'error');
                    e.target.value = '';
                }
            };
        }
        if (btnBulk && classId) {
            btnBulk.onclick = async () => {
                if (confirm('Bạn muốn kích hoạt hàng loạt (OK) hay ngừng kích hoạt (Cancel) cho lớp này?')) {
                    try {
                        await API.bulkStatus(classId, 1);
                        showToast('Đã kích hoạt lớp học');
                        await loadAdminAccounts();
                        renderStudents();
                    } catch(err) { showToast(err.message, 'error'); }
                } else {
                    try {
                        await API.bulkStatus(classId, 0);
                        showToast('Đã ngừng kích hoạt lớp học');
                        await loadAdminAccounts();
                        renderStudents();
                    } catch(err) { showToast(err.message, 'error'); }
                }
            };
        }
        
        if (students.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Lớp học này chưa có sinh viên nào.</td></tr>';
        } else {
            tbody.innerHTML = '';
            students.forEach(std => {
                const tr = document.createElement('tr');
                const statusBadge = std.is_active === 0 
                    ? `<span class="badge-status badge-status-deactive">Khóa</span>` 
                    : `<span class="badge-status badge-status-active">Hoạt động</span>`;
                    
                tr.innerHTML = `
                    <td><strong>${std.name}</strong></td>
                    <td class="text-center font-monospace">${std.student_id}</td>
                    <td class="text-center">${statusBadge}</td>
                    <td class="text-center">
                        <button class="btn btn-header btn-view-std-profile" data-id="${std.id}" style="padding: 4px 10px; font-size: 11px; text-transform: none; background: var(--gov-green-soft); color: var(--gov-green-dark); border-color: var(--gov-border-strong);">Xem hồ sơ</button>
                    </td>
                `;
                
                tr.querySelector('.btn-view-std-profile').addEventListener('click', () => {
                    selectUser(std.id);
                    document.getElementById('btn-back-to-dashboard').style.display = 'inline-flex';
                    document.getElementById('btn-back-to-dashboard').innerText = '← Trở lại Quản trị';
                });
                
                tbody.appendChild(tr);
            });
        }
        
        container.style.display = 'block';
        container.scrollIntoView({ behavior: 'smooth' });
    };

    if (!state.accounts || state.accounts.length === 0) {
        API.getAccounts().then(accs => {
            state.accounts = accs;
            renderStudents();
        }).catch(err => {
            showToast('Không thể tải dữ liệu học viên của lớp này.', 'error');
        });
    } else {
        renderStudents();
    }
}

function exportAccountsToCSV() {
    if (!state.accounts || state.accounts.length === 0) {
        showToast('Không có dữ liệu tài khoản để xuất.', 'warning');
        return;
    }
    
    const headers = ['Mã đăng nhập (MSSV/Username)', 'Họ và tên', 'Vai trò', 'Lớp học/Quản lý', 'Trạng thái'];
    const rows = state.accounts.map(acc => {
        let roleStr = 'Học viên';
        if (acc.role === 'admin') roleStr = 'Quản trị viên';
        else if (acc.role === 'lecturer') roleStr = 'Giảng viên chủ nhiệm';
        
        let statusStr = acc.is_active === 0 ? 'Bị khóa' : 'Hoạt động';
        let classVal = acc.class_name || '';
        if (acc.role === 'admin') classVal = 'Toàn quyền';
        
        return [
            acc.student_id,
            acc.name,
            roleStr,
            classVal,
            statusStr
        ];
    });
    
    downloadCSV('danh_sach_tai_khoan.csv', headers, rows);
}

function exportClassesToCSV() {
    if (!state.classes || state.classes.length === 0) {
        showToast('Không có dữ liệu lớp học để xuất.', 'warning');
        return;
    }
    
    const headers = ['Tên lớp học', 'Sĩ số học viên', 'Giáo viên chủ nhiệm phụ trách'];
    const rows = state.classes.map(c => [
        c.class_name,
        c.student_count || 0,
        c.lecturer_name || 'Chưa phân công'
    ]);
    
    downloadCSV('danh_sach_lop_hoc.csv', headers, rows);
}

function downloadCSV(filename, headers, rows) {
    const csvContent = [
        headers.join(','),
        ...rows.map(e => e.map(val => {
            let cleanVal = String(val).replace(/"/g, '""');
            if (cleanVal.includes(',') || cleanVal.includes('\n')) {
                cleanVal = `"${cleanVal}"`;
            }
            return cleanVal;
        }).join(','))
    ].join('\n');
    
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// --- HÀM TRỢ GIÚP HIỂN THỊ HỒ SƠ GIẢNG VIÊN ---
function showLecturerProfile(acc) {
    document.getElementById('lec-profile-name').innerText = acc.name;
    document.getElementById('lec-profile-id').innerText = acc.student_id;
    document.getElementById('lec-profile-rank').innerText = acc.rank || '--';
    document.getElementById('lec-profile-position').innerText = acc.position || '--';
    document.getElementById('lec-profile-email').innerText = acc.email || '--';
    document.getElementById('lec-profile-phone').innerText = acc.phone || '--';
    
    const nameParts = acc.name.trim().split(' ');
    const avatar = nameParts.length > 0 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'GV';
    document.getElementById('lec-profile-avatar').innerText = avatar;
    
    const classes = (acc.class_name || '').split(',').map(c => c.trim()).filter(c => c);
    document.getElementById('lec-profile-count').innerText = classes.length;
    
    const container = document.getElementById('lec-profile-classes-container');
    if (container) {
        container.innerHTML = '';
        if (classes.length === 0) {
            container.innerHTML = '<span style="color:var(--text-secondary); font-size:14px; font-style:italic;">Chưa được phân công chủ nhiệm lớp nào.</span>';
        } else {
            classes.forEach(c => {
                const tag = document.createElement('div');
                tag.style.cssText = 'background: var(--gov-green-soft); color: var(--gov-green-dark); border: 1px solid var(--gov-border-strong); border-radius: 4px; padding: 6px 12px; font-size: 13px; font-weight: 500; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.05);';
                tag.innerHTML = `
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path></svg>
                    ${c}
                `;
                container.appendChild(tag);
            });
        }
    }
    showModal('modal-lecturer-profile');
}

// --- HÀM TRỢ GIÚP CHỌN HỌC VIÊN TỪ MSSV ---
async function selectUserByStudentId(studentId) {
    if (!studentId || studentId.includes('(Mẫu)') || studentId === 'PPU001' || studentId === 'PPU002' || studentId === 'PPU003' || studentId === 'PPU099' || studentId === 'PPU100') {
        showToast('Đây là dữ liệu mẫu, không thể xem hồ sơ.', 'warning');
        return;
    }
    try {
        if (!state.accounts || state.accounts.length === 0) {
            state.accounts = await API.getAccounts();
        }
        const acc = state.accounts.find(a => a.student_id === studentId);
        if (acc) {
            selectUser(acc.id);
            document.getElementById('btn-back-to-dashboard').style.display = 'inline-flex';
            document.getElementById('btn-back-to-dashboard').innerText = '← Trở lại Quản trị';
        } else {
            showToast(`Không tìm thấy tài khoản học viên có MSSV: ${studentId}`, 'error');
        }
    } catch (e) {
        showToast('Lỗi khi tải hồ sơ học viên', 'error');
    }
}

// --- HÀM CHUYỂN TÁC VỤ ADMIN (TABS CHUYỂN PHÂN HỆ) ---
function switchAdminTab(tab) {
    const menuGrid = document.querySelector('.admin-menu-grid');
    const subNavBar = document.getElementById('admin-sub-nav-bar');
    
    // Ẩn tất cả nội dung của các tab
    document.querySelectorAll('.admin-tab-content').forEach(content => {
        content.classList.remove('active');
        content.style.display = 'none';
    });
    
    // Xóa lớp active khỏi tất cả các nút điều hướng
    document.querySelectorAll('#admin-sub-nav-bar .sub-nav-item').forEach(item => {
        item.classList.remove('active');
    });

    if (tab === 'hub') {
        state.activeAdminTab = 'hub';
        if (menuGrid) menuGrid.style.display = 'grid';
        if (subNavBar) subNavBar.style.display = 'none';
    } else {
        state.activeAdminTab = tab;
        if (menuGrid) menuGrid.style.display = 'none';
        if (subNavBar) {
            subNavBar.style.display = 'block';
            subNavBar.querySelectorAll('.sub-nav-item').forEach((item, index) => {
                if (index === 0) {
                    item.style.display = 'inline-flex';
                    item.classList.remove('active');
                    return;
                }
                const targetTab = item.dataset.adminTab;
                if (targetTab === tab) {
                    item.style.display = 'inline-flex';
                    item.classList.add('active');
                } else {
                    item.style.display = 'none';
                    item.classList.remove('active');
                }
            });
        }
        
        const activeTabContent = document.getElementById(`admin-tab-${tab}`);
        if (activeTabContent) {
            activeTabContent.classList.add('active');
            activeTabContent.style.display = 'block';
        }
        
        loadAdminDashboard();
    }
}
