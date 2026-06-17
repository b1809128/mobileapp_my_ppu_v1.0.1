/**
 * modules/lecturer.js — Dashboard giảng viên chủ nhiệm & Trung tâm phê duyệt
 */

let lecturerState = {
    activeTab: 'students', // 'students' hoặc 'approvals'
    listenersBound: false
};

async function loadLecturerDashboard() {
    try {
        const students = await API.getUsers();
        
        const assignedClasses = state.sessionUser.class_name || 'Chưa gán lớp';
        const assignedClassesEl = document.getElementById('lecturer-assigned-classes');
        if (assignedClassesEl) {
            assignedClassesEl.innerText = assignedClasses;
            assignedClassesEl.title = assignedClasses;
        }
        const studentCountEl = document.getElementById('lecturer-student-count');
        if (studentCountEl) {
            studentCountEl.innerText = students.length;
        }
        
        // Cập nhật thông tin giảng viên lên card
        const user = state.sessionUser;
        if (user) {
            const nameEl = document.getElementById('lecturer-info-name');
            if (nameEl) nameEl.innerText = user.name || '--';
            
            const codeEl = document.getElementById('lecturer-info-code');
            if (codeEl) codeEl.innerText = user.student_id || '--';
            
            const isGVCN = user.role === 'lecturer' && !user.department && !!user.class_name;
            const roleBadgeEl = document.getElementById('lecturer-info-role-badge');
            if (roleBadgeEl) {
                roleBadgeEl.innerText = isGVCN ? 'Giảng viên Chủ nhiệm' : 'Giảng viên Bộ môn';
            }
            
            // Cấp bậc
            const rankEl = document.getElementById('lecturer-info-rank');
            const rankRow = document.getElementById('lecturer-info-rank-row');
            if (rankEl && rankRow) {
                if (user.rank) {
                    rankEl.innerText = user.rank;
                    rankRow.style.display = 'flex';
                } else {
                    rankRow.style.display = 'none';
                }
            }
            
            // Chức vụ
            const posEl = document.getElementById('lecturer-info-pos');
            const posRow = document.getElementById('lecturer-info-pos-row');
            if (posEl && posRow) {
                if (user.position) {
                    posEl.innerText = user.position;
                    posRow.style.display = 'flex';
                } else {
                    posRow.style.display = 'none';
                }
            }
            
            // Khoa (department)
            const deptEl = document.getElementById('lecturer-info-dept');
            const deptRow = document.getElementById('lecturer-info-dept-row');
            if (deptEl && deptRow) {
                if (user.department) {
                    deptEl.innerText = mapDeptAbbreviation(user.department);
                    deptRow.style.display = 'flex';
                } else {
                    deptRow.style.display = 'none';
                }
            }
            
            // Lớp chủ nhiệm
            const classesEl = document.getElementById('lecturer-info-classes');
            const classesRow = document.getElementById('lecturer-info-classes-row');
            if (classesEl && classesRow) {
                if (user.class_name) {
                    classesEl.innerText = user.class_name;
                    classesEl.title = user.class_name;
                    classesRow.style.display = 'flex';
                } else {
                    classesRow.style.display = 'none';
                }
            }
            
            // Email
            const emailEl = document.getElementById('lecturer-info-email');
            const emailRow = document.getElementById('lecturer-info-email-row');
            if (emailEl && emailRow) {
                if (user.email) {
                    emailEl.innerText = user.email;
                    emailRow.style.display = 'flex';
                } else {
                    emailRow.style.display = 'none';
                }
            }
            
            // Số điện thoại
            const phoneEl = document.getElementById('lecturer-info-phone');
            const phoneRow = document.getElementById('lecturer-info-phone-row');
            if (phoneEl && phoneRow) {
                if (user.phone) {
                    phoneEl.innerText = user.phone;
                    phoneRow.style.display = 'flex';
                } else {
                    phoneRow.style.display = 'none';
                }
            }
            
            const avatarCharEl = document.getElementById('lecturer-info-avatar');
            if (avatarCharEl && user.name) {
                const nameParts = user.name.trim().split(' ');
                const initial = nameParts.length > 0 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'GV';
                avatarCharEl.innerText = initial;
            }
        }
        
        let totalGpa = 0;
        let studentsWithGpa = 0;
        let counts = {
            excellent: 0,
            veryGood: 0,
            good: 0,
            average: 0,
            weak: 0
        };
        
        students.forEach(student => {
            if (student.gpa && parseFloat(student.gpa) > 0) {
                const gpa = parseFloat(student.gpa);
                totalGpa += gpa;
                studentsWithGpa++;
                
                if (gpa >= 3.6) {
                    counts.excellent++;
                } else if (gpa >= 3.2) {
                    counts.veryGood++;
                } else if (gpa >= 2.5) {
                    counts.good++;
                } else if (gpa >= 2.0) {
                    counts.average++;
                } else {
                    counts.weak++;
                }
            }
        });
        const classAvgGpa = studentsWithGpa > 0 ? (totalGpa / studentsWithGpa).toFixed(2) : '0.00';
        document.getElementById('lecturer-class-average-gpa').innerText = classAvgGpa;
        
        const totalClassified = counts.excellent + counts.veryGood + counts.good + counts.average + counts.weak;
        const getPercent = (count) => {
            if (totalClassified === 0) return 0;
            return Math.round((count / totalClassified) * 100);
        };
        
        const updateBar = (id, count) => {
            const bar = document.getElementById(`chart-bar-${id}`);
            const val = document.getElementById(`chart-val-${id}`);
            if (bar && val) {
                const pct = getPercent(count);
                bar.style.width = `${pct}%`;
                val.innerText = `${count} (${pct}%)`;
            }
        };
        
        updateBar('excellent', counts.excellent);
        updateBar('very-good', counts.veryGood);
        updateBar('good', counts.good);
        updateBar('average', counts.average);
        updateBar('weak', counts.weak);
        
        const classFilter = document.getElementById('lecturer-class-filter');
        classFilter.innerHTML = '<option value="ALL">Tất cả lớp chủ nhiệm</option>';
        const classesList = assignedClasses.split(',');
        classesList.forEach(cls => {
            const clsClean = cls.trim();
            if (clsClean) {
                const opt = document.createElement('option');
                opt.value = clsClean;
                opt.innerText = clsClean;
                classFilter.appendChild(opt);
            }
        });
        
        state.lecturerStudents = students;
        renderLecturerStudentsTable(students);

        // Khởi tạo Event Listeners cho Tab Giảng viên
        setupLecturerTabListeners();

        // Ẩn nút Nhập điểm cho GVCN vì GVCN không tham gia nhập điểm
        const btnOpenGradeModal = document.getElementById('btn-open-grade-modal');
        if (btnOpenGradeModal) {
            btnOpenGradeModal.style.display = 'none';
        }

        // Cập nhật số lượng yêu cầu chờ phê duyệt cho GVCN
        await updatePendingApprovalsBadge();
        
        // Nếu đang ở tab approvals, load lại dữ liệu approvals
        if (lecturerState.activeTab === 'approvals') {
            await loadLecturerApprovals();
        }
    } catch (error) {
        showToast('Không thể tải dữ liệu giảng viên.', 'error');
    }
}

function renderLecturerStudentsTable(students) {
    const container = document.getElementById('lecturer-student-cards');
    if (!container) return;
    
    if (students.length === 0) {
        container.innerHTML = `<div class="empty-state">Không tìm thấy học viên nào.</div>`;
        return;
    }
    
    container.innerHTML = '';
    students.forEach(student => {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.justifyContent = 'space-between';
        
        const pos = student.position || 'Học viên';
        const isAppointed = pos === 'Trung đội trưởng' || pos === 'Trung đội phó';
        const badgeColor = pos === 'Trung đội trưởng' ? 'var(--gov-red)' : (pos === 'Trung đội phó' ? 'var(--gov-orange)' : 'var(--text-secondary)');
        
        card.innerHTML = `
            <div class="card-header" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 1px solid var(--gov-border); padding-bottom: 8px;">
                <div>
                    <h4 style="margin: 0; font-size: 15px; font-weight: 800; color: var(--gov-ink);">${student.name}</h4>
                    <span style="font-size: 11px; font-family: monospace; color: var(--text-secondary); font-weight: 600;">MSSV: ${student.student_id}</span>
                </div>
                <span style="font-size: 11px; font-weight: 700; background: var(--gov-green-soft); color: var(--gov-green-dark); padding: 2px 6px; border-radius: 4px;">${student.class_name || '--'}</span>
            </div>
            
            <div class="card-body" style="display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Chức vụ:</span>
                    <select class="select-appoint" data-sid="${student.student_id}" style="padding: 4px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--gov-border); font-weight: 700; color: ${badgeColor}; background: var(--card-bg);">
                        <option value="Học viên" ${pos === 'Học viên' || !isAppointed ? 'selected' : ''}>Học viên</option>
                        <option value="Trung đội trưởng" ${pos === 'Trung đội trưởng' ? 'selected' : ''}>Trung đội trưởng</option>
                        <option value="Trung đội phó" ${pos === 'Trung đội phó' ? 'selected' : ''}>Trung đội phó</option>
                    </select>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Tín chỉ tích lũy:</span>
                    <span style="font-weight: 700; color: var(--gov-ink);">${student.completed_credits || 0}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Điểm GPA:</span>
                    <span style="font-weight: 800; color: var(--gov-green-dark); font-size: 14px;">${parseFloat(student.gpa || 0).toFixed(2)}</span>
                </div>
            </div>
            
            <div class="card-footer" style="margin-top: auto;">
                <button class="btn btn-view-student" data-id="${student.id}" style="width: 100%; padding: 8px 12px; font-size: 12px; font-weight: 700; justify-content: center; display: inline-flex; align-items: center; gap: 6px;">
                    Quản lý tiến độ
                </button>
            </div>
        `;
        
        card.querySelector('.select-appoint').addEventListener('change', async (e) => {
            const newPos = e.target.value;
            const sid = e.target.dataset.sid;
            try {
                const res = await API.appointStudent(sid, newPos);
                showToast(res.message || 'Cập nhật chức vụ thành công!');
                const badgeColor = newPos === 'Trung đội trưởng' ? 'var(--gov-red)' : (newPos === 'Trung đội phó' ? 'var(--gov-orange)' : 'var(--text-secondary)');
                e.target.style.color = badgeColor;
                student.position = newPos;
            } catch (err) {
                showToast(err.message || 'Lỗi khi cập nhật chức vụ', 'error');
                e.target.value = student.position || 'Học viên';
            }
        });
        
        card.querySelector('.btn-view-student').addEventListener('click', () => {
            selectUser(student.id);
            document.getElementById('btn-back-to-dashboard').style.display = 'inline-flex';
            document.getElementById('btn-back-to-dashboard').innerText = '← Trở lại danh sách lớp';
        });
        
        container.appendChild(card);
    });
}

function setupLecturerTabListeners() {
    if (lecturerState.listenersBound) return;
    
    document.getElementById('btn-tab-lecturer-students').addEventListener('click', () => {
        switchLecturerTab('students');
    });

    document.getElementById('btn-tab-lecturer-approvals').addEventListener('click', () => {
        switchLecturerTab('approvals');
    });

    lecturerState.listenersBound = true;
}

function switchLecturerTab(tab) {
    lecturerState.activeTab = tab;

    // Toggle active tab buttons
    document.querySelectorAll('#lecturer-screen .tabs-navigation .tab-btn').forEach(btn => {
        btn.classList.remove('active');
        btn.style.borderBottomColor = 'transparent';
        btn.style.color = 'var(--text-secondary)';
    });

    const activeBtnId = tab === 'students' ? 'btn-tab-lecturer-students' : 'btn-tab-lecturer-approvals';
    const activeBtn = document.getElementById(activeBtnId);
    activeBtn.classList.add('active');
    activeBtn.style.borderBottomColor = 'var(--gov-green)';
    activeBtn.style.color = 'var(--gov-green-dark)';

    // Toggle panels
    document.getElementById('panel-lecturer-students').style.display = tab === 'students' ? 'block' : 'none';
    document.getElementById('panel-lecturer-approvals').style.display = tab === 'approvals' ? 'block' : 'none';

    if (tab === 'approvals') {
        loadLecturerApprovals();
    }
}

async function updatePendingApprovalsBadge() {
    try {
        const data = await API.getPendingApprovals();
        const totalPending = data.activities.length + data.awards.length + data.schedules.length + data.gate_passes.length;
        
        const badge = document.getElementById('lecturer-approvals-badge');
        if (totalPending > 0) {
            badge.innerText = totalPending;
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
        return data;
    } catch (error) {
        console.error('Không thể cập nhật số lượng chờ duyệt:', error);
        return null;
    }
}

async function loadLecturerApprovals() {
    const data = await updatePendingApprovalsBadge();
    if (!data) return;

    renderPendingDuty(data.schedules);
    renderPendingGate(data.gate_passes);
    renderPendingActivity(data.activities);
    renderPendingAward(data.awards);
}

function renderPendingDuty(schedules) {
    const container = document.getElementById('pending-duty-cards');
    if (!container) return;

    if (schedules.length === 0) {
        container.innerHTML = '<div class="empty-state">Không có lịch gác nào chờ phê duyệt.</div>';
        return;
    }

    container.innerHTML = '';
    schedules.forEach(item => {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.justifyContent = 'space-between';
        
        card.innerHTML = `
            <div class="card-header" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 1px solid var(--gov-border); padding-bottom: 8px;">
                <div>
                    <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: var(--gov-ink);">${item.student_name}</h4>
                    <span style="font-size: 11px; font-family: monospace; color: var(--text-secondary); font-weight: 600;">MSSV: ${item.student_id}</span>
                </div>
                <span style="font-size: 11px; font-weight: 700; background: var(--gov-green-soft); color: var(--gov-green-dark); padding: 2px 6px; border-radius: 4px;">${item.class_name}</span>
            </div>
            
            <div class="card-body" style="display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Ngày trực:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); font-family: monospace;">${formatLecDateString(item.duty_date)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Ca trực:</span>
                    <span style="font-weight: 700; color: var(--gov-ink);">${item.shift}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Vị trí trực:</span>
                    <span style="font-weight: 700; color: var(--gov-ink);">${item.location}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Người đăng ký:</span>
                    <span style="font-weight: 700; color: var(--text-secondary);">${item.creator_name || '--'}</span>
                </div>
            </div>
            
            <div class="card-footer" style="display: flex; gap: 10px; margin-top: auto;">
                <button class="btn btn-primary btn-approve" data-id="${item.id}" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Duyệt</button>
                <button class="btn btn-danger btn-reject" data-id="${item.id}" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Từ chối</button>
            </div>
        `;

        card.querySelector('.btn-approve').addEventListener('click', () => handleApproval('schedule', item.id, 'approve'));
        card.querySelector('.btn-reject').addEventListener('click', () => handleApproval('schedule', item.id, 'reject'));

        container.appendChild(card);
    });
}

function renderPendingGate(passes) {
    const container = document.getElementById('pending-gate-cards');
    if (!container) return;

    if (passes.length === 0) {
        container.innerHTML = '<div class="empty-state">Không có đăng ký ra vào cổng nào chờ phê duyệt.</div>';
        return;
    }

    container.innerHTML = '';
    passes.forEach(item => {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.justifyContent = 'space-between';
        
        card.innerHTML = `
            <div class="card-header" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 1px solid var(--gov-border); padding-bottom: 8px;">
                <div>
                    <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: var(--gov-ink);">${item.student_name}</h4>
                    <span style="font-size: 11px; font-family: monospace; color: var(--text-secondary); font-weight: 600;">MSSV: ${item.student_id}</span>
                </div>
                <span style="font-size: 11px; font-weight: 700; background: var(--gov-green-soft); color: var(--gov-green-dark); padding: 2px 6px; border-radius: 4px;">${item.class_name}</span>
            </div>
            
            <div class="card-body" style="display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Ngày ra ngoài:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); font-family: monospace;">${formatLecDateString(item.exit_date)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Thời gian:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); font-family: monospace; font-size: 11.5px;">${item.expected_exit_time} → ${item.expected_return_time}</span>
                </div>
                <div style="display: flex; flex-direction: column; gap: 4px;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Lý do:</span>
                    <span style="background: var(--gov-bg-gray); padding: 6px; border-radius: 6px; font-size: 12px; color: var(--gov-ink); border: 1px solid var(--gov-border);">${item.reason}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Người đăng ký:</span>
                    <span style="font-weight: 700; color: var(--text-secondary);">${item.creator_name || '--'}</span>
                </div>
            </div>
            
            <div class="card-footer" style="display: flex; gap: 10px; margin-top: auto;">
                <button class="btn btn-primary btn-approve" data-id="${item.id}" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Duyệt</button>
                <button class="btn btn-danger btn-reject" data-id="${item.id}" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Từ chối</button>
            </div>
        `;

        card.querySelector('.btn-approve').addEventListener('click', () => handleApproval('gate_pass', item.id, 'approve'));
        card.querySelector('.btn-reject').addEventListener('click', () => handleApproval('gate_pass', item.id, 'reject'));

        container.appendChild(card);
    });
}

function renderPendingActivity(activities) {
    const container = document.getElementById('pending-activity-cards');
    if (!container) return;

    if (activities.length === 0) {
        container.innerHTML = '<div class="empty-state">Không có hoạt động đoàn nào chờ phê duyệt.</div>';
        return;
    }

    container.innerHTML = '';
    activities.forEach(item => {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.justifyContent = 'space-between';
        
        let proofBtn = '<span style="color: var(--text-muted); font-style: italic; font-size: 11px;">Không có minh chứng</span>';
        if (item.proof_image) {
            proofBtn = `<button class="btn btn-text-primary btn-view-proof" style="padding:4px 8px; font-size:11px; text-transform:none;">🔍 Xem ảnh minh chứng</button>`;
        }

        card.innerHTML = `
            <div class="card-header" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 1px solid var(--gov-border); padding-bottom: 8px;">
                <div>
                    <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: var(--gov-ink);">${item.student_name}</h4>
                    <span style="font-size: 11px; font-family: monospace; color: var(--text-secondary); font-weight: 600;">MSSV: ${item.student_id}</span>
                </div>
                <span style="font-size: 11px; font-weight: 700; background: var(--gov-green-soft); color: var(--gov-green-dark); padding: 2px 6px; border-radius: 4px;">${item.class_name || '--'}</span>
            </div>
            
            <div class="card-body" style="display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Hoạt động:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); text-align: right; max-width: 60%;">${item.activity_name}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Đơn vị tổ chức:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); text-align: right; max-width: 60%;">${item.organizer}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Ngày đăng ký:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); font-family: monospace;">${formatLecDateString(item.registration_date)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Minh chứng:</span>
                    <span>${proofBtn}</span>
                </div>
            </div>
            
            <div class="card-footer" style="display: flex; gap: 10px; margin-top: auto;">
                <button class="btn btn-primary btn-approve" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Duyệt</button>
                <button class="btn btn-danger btn-reject" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Từ chối</button>
            </div>
        `;

        if (item.proof_image) {
            card.querySelector('.btn-view-proof').addEventListener('click', () => {
                const lightbox = document.getElementById('modal-image-lightbox');
                const lbImg = document.getElementById('lightbox-image');
                const lbCaption = document.getElementById('lightbox-caption');
                lbImg.src = item.proof_image;
                lbCaption.innerText = `${item.activity_name} — Học viên: ${item.student_name}`;
                lightbox.classList.add('active');
            });
        }

        card.querySelector('.btn-approve').addEventListener('click', () => handleApproval('activity', item.id, 'approve'));
        card.querySelector('.btn-reject').addEventListener('click', () => handleApproval('activity', item.id, 'reject'));

        container.appendChild(card);
    });
}

function renderPendingAward(awards) {
    const container = document.getElementById('pending-award-cards');
    if (!container) return;

    if (awards.length === 0) {
        container.innerHTML = '<div class="empty-state">Không có khen thưởng nào chờ phê duyệt.</div>';
        return;
    }

    container.innerHTML = '';
    awards.forEach(item => {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.justifyContent = 'space-between';
        
        let proofBtn = '<span style="color: var(--text-muted); font-style: italic; font-size: 11px;">Không có minh chứng</span>';
        if (item.proof_image) {
            proofBtn = `<button class="btn btn-text-primary btn-view-proof" style="padding:4px 8px; font-size:11px; text-transform:none;">🔍 Xem ảnh minh chứng</button>`;
        }

        card.innerHTML = `
            <div class="card-header" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 1px solid var(--gov-border); padding-bottom: 8px;">
                <div>
                    <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: var(--gov-ink);">${item.student_name}</h4>
                    <span style="font-size: 11px; font-family: monospace; color: var(--text-secondary); font-weight: 600;">MSSV: ${item.student_id}</span>
                </div>
                <span style="font-size: 11px; font-weight: 700; background: var(--gov-green-soft); color: var(--gov-green-dark); padding: 2px 6px; border-radius: 4px;">${item.class_name || '--'}</span>
            </div>
            
            <div class="card-body" style="display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Thành tích:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); text-align: right; max-width: 60%;">${item.award_name}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Số quyết định:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); font-family: monospace;">${item.decision_number || '--'}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Ngày khen thưởng:</span>
                    <span style="font-weight: 700; color: var(--gov-ink); font-family: monospace;">${formatLecDateString(item.award_date)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: var(--text-secondary); font-weight: 600;">Minh chứng:</span>
                    <span>${proofBtn}</span>
                </div>
            </div>
            
            <div class="card-footer" style="display: flex; gap: 10px; margin-top: auto;">
                <button class="btn btn-primary btn-approve" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Duyệt</button>
                <button class="btn btn-danger btn-reject" style="flex: 1; padding: 8px; font-size: 12px; font-weight: 700; justify-content: center;">Từ chối</button>
            </div>
        `;

        if (item.proof_image) {
            card.querySelector('.btn-view-proof').addEventListener('click', () => {
                const lightbox = document.getElementById('modal-image-lightbox');
                const lbImg = document.getElementById('lightbox-image');
                const lbCaption = document.getElementById('lightbox-caption');
                lbImg.src = item.proof_image;
                lbCaption.innerText = `${item.award_name} (QĐ: ${item.decision_number || '--'}) — Học viên: ${item.student_name}`;
                lightbox.classList.add('active');
            });
        }

        card.querySelector('.btn-approve').addEventListener('click', () => handleApproval('award', item.id, 'approve'));
        card.querySelector('.btn-reject').addEventListener('click', () => handleApproval('award', item.id, 'reject'));

        container.appendChild(card);
    });
}

async function handleApproval(type, id, action) {
    try {
        const resp = await API.approveRequest(type, id, action);
        showToast(resp.message || 'Thực hiện phê duyệt thành công!');
        await loadLecturerApprovals();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function formatLecDateString(dateStr) {
    if (!dateStr) return '--';
    const parts = dateStr.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
}

async function initLecturerHub() {
    if (!state.sessionUser || state.sessionUser.role !== 'lecturer') return;

    // Set lecturer name
    const nameEl = document.getElementById('hub-lecturer-name');
    if (nameEl) {
        nameEl.innerText = state.sessionUser.name;
    }

    // Toggle display of Card 1 and Card 2
    const hasClass = !!state.sessionUser.class_name;
    const hasDept = !!state.sessionUser.department;
    
    const cardClass = document.getElementById('hub-card-lecturer-homeroom');
    const cardDept = document.getElementById('hub-card-lecturer-grades');
    
    if (cardClass) {
        cardClass.style.display = hasClass ? 'flex' : 'none';
        if (hasClass) {
            document.getElementById('hub-lecturer-class-val').innerText = state.sessionUser.class_name;
        }
    }
    if (cardDept) {
        cardDept.style.display = hasDept ? 'flex' : 'none';
        if (hasDept) {
            document.getElementById('hub-lecturer-dept-val').innerText = state.sessionUser.department;
        }
    }

    // Set up click listeners for the cards
    // 1. Quản lý Lớp chủ nhiệm
    const cardHomeroom = document.getElementById('hub-card-lecturer-homeroom');
    if (cardHomeroom) {
        cardHomeroom.onclick = () => {
            state.activeLecturerScreen = 'lecturer-screen';
            showScreen('lecturer-screen');
            loadLecturerDashboard();
        };
    }

    // 2. Nhập điểm Khoa/Bộ môn
    const cardGrades = document.getElementById('hub-card-lecturer-grades');
    if (cardGrades) {
        cardGrades.onclick = () => {
            state.activeLecturerScreen = 'lecturer-grades-screen';
            showScreen('lecturer-grades-screen');
            if (typeof loadLecturerClassesForGrades === 'function') {
                loadLecturerClassesForGrades();
            }
        };
    }

    // 3. Tra cứu Thời khóa biểu
    const cardSchedule = document.getElementById('hub-card-lecturer-schedule');
    if (cardSchedule) {
        cardSchedule.onclick = () => {
            showScreen('schedule-screen');
            if (typeof initScheduleScreen === 'function') initScheduleScreen();
        };
    }

    // 4. Lịch trực gác & Ra vào
    const cardDuty = document.getElementById('hub-card-lecturer-duty-gate');
    if (cardDuty) {
        cardDuty.onclick = () => {
            showScreen('duty-gate-screen');
            if (typeof loadDutyGateScreen === 'function') loadDutyGateScreen();
        };
    }

    // 5. Thư viện số PPU
    const cardLibrary = document.getElementById('hub-card-lecturer-library');
    if (cardLibrary) {
        cardLibrary.onclick = () => {
            showScreen('library-screen');
            if (typeof initLibraryScreen === 'function') initLibraryScreen();
        };
    }
}
