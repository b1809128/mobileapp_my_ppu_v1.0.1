/**
 * static/js/modules/duty_gate.js — Phân hệ Lịch trực gác & Ra vào cổng
 */

// Trạng thái cục bộ của phân hệ
const dutyGateState = {
    activeTab: 'duty-schedule', // 'duty-schedule' hoặc 'gate-pass'
    dutyDate: new Date().toISOString().split('T')[0],
    gateDate: new Date().toISOString().split('T')[0],
    classes: []
};

function setupDutyGateEventListeners() {
    // 1. Chuyển đổi Tab
    document.getElementById('btn-tab-duty-schedule').addEventListener('click', () => {
        switchDutyGateTab('duty-schedule');
    });
    document.getElementById('btn-tab-gate-pass').addEventListener('click', () => {
        switchDutyGateTab('gate-pass');
    });

    // 2. Bộ lọc ngày trực gác
    const dutyDateInput = document.getElementById('duty-date-filter');
    dutyDateInput.value = dutyGateState.dutyDate;
    dutyDateInput.addEventListener('change', (e) => {
        dutyGateState.dutyDate = e.target.value;
        loadDutyScheduleData();
    });

    document.getElementById('btn-duty-prev-date').addEventListener('click', () => {
        adjustDate('duty', -1);
    });
    document.getElementById('btn-duty-next-date').addEventListener('click', () => {
        adjustDate('duty', 1);
    });

    // 3. Bộ lọc ngày ra vào cổng
    const gateDateInput = document.getElementById('gate-date-filter');
    gateDateInput.value = dutyGateState.gateDate;
    gateDateInput.addEventListener('change', (e) => {
        dutyGateState.gateDate = e.target.value;
        loadGatePassData();
    });

    document.getElementById('btn-gate-prev-date').addEventListener('click', () => {
        adjustDate('gate', -1);
    });
    document.getElementById('btn-gate-next-date').addEventListener('click', () => {
        adjustDate('gate', 1);
    });

    // 4. Lọc theo lớp (nếu là giảng viên/admin)
    document.getElementById('duty-class-filter').addEventListener('change', () => {
        loadDutyScheduleData();
    });
    document.getElementById('gate-class-filter').addEventListener('change', () => {
        loadGatePassData();
    });

    // 5. Lọc theo MSSV ở màn hình Ra vào cổng
    document.getElementById('gate-student-id-filter').addEventListener('input', debounce(() => {
        loadGatePassData();
    }, 300));

    // 6. Mở Modal xếp lịch gác
    document.getElementById('btn-show-add-duty').addEventListener('click', () => {
        if (!state.sessionUser) return;
        
        document.getElementById('form-add-duty').reset();
        document.getElementById('duty-schedule-id').value = '';
        document.getElementById('modal-duty-title').innerText = 'Xếp Lịch Trực Gác Lớp';
        document.getElementById('btn-submit-duty').innerText = 'Lưu lịch gác';
        
        // Mặc định ngày trực là ngày đang xem bộ lọc
        document.getElementById('duty-date-input').value = dutyGateState.dutyDate;
        
        // Phân quyền cho phần hiển thị trạng thái
        const statusGroup = document.getElementById('duty-status-group');
        if (state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin') {
            statusGroup.style.display = 'block';
            document.getElementById('duty-status-input').value = 'Đã duyệt';
        } else {
            statusGroup.style.display = 'none';
            document.getElementById('duty-status-input').value = 'Chờ phê duyệt';
        }
        
        showModal('modal-add-duty');
    });

    // 7. Mở Modal đăng ký ra vào cổng
    document.getElementById('btn-show-add-gate').addEventListener('click', () => {
        if (!state.sessionUser) return;

        document.getElementById('form-add-gate').reset();
        document.getElementById('gate-pass-id').value = '';
        document.getElementById('modal-gate-title').innerText = 'Đăng Ký Ra Vào Cổng';
        document.getElementById('btn-submit-gate').innerText = 'Lưu đăng ký';

        // Mặc định ngày ra là ngày đang xem bộ lọc
        document.getElementById('gate-exit-date-input').value = dutyGateState.gateDate;
        
        // Học viên bình thường mặc định gán MSSV của mình và không được sửa
        const studentIdInput = document.getElementById('gate-student-id');
        studentIdInput.value = state.sessionUser.student_id;
        
        const isPlatoonLdr = isPlatoonLeader(state.sessionUser);
        const isAdminOrLec = state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin';
        
        if (isPlatoonLdr || isAdminOrLec) {
            studentIdInput.removeAttribute('disabled');
            studentIdInput.placeholder = 'Nhập MSSV học viên cần đăng ký';
        } else {
            studentIdInput.setAttribute('disabled', 'true');
        }

        // Hiện/ẩn ca thực tế
        document.getElementById('gate-actual-times-group').style.display = 'none';

        // Phân quyền cho phần hiển thị trạng thái
        const statusGroup = document.getElementById('gate-status-group');
        if (isAdminOrLec) {
            statusGroup.style.display = 'block';
            document.getElementById('gate-status-input').value = 'Đã duyệt';
        } else {
            statusGroup.style.display = 'none';
            document.getElementById('gate-status-input').value = 'Chờ phê duyệt';
        }

        showModal('modal-add-gate');
    });

    // 8. Submit Form Lịch trực gác
    document.getElementById('form-add-duty').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('duty-schedule-id').value;
        const studentId = document.getElementById('duty-student-id').value.trim();
        const dutyDate = document.getElementById('duty-date-input').value;
        const shift = document.getElementById('duty-shift-input').value;
        const location = document.getElementById('duty-location-input').value.trim();
        const status = document.getElementById('duty-status-input').value;

        const scheduleData = { student_id: studentId, duty_date: dutyDate, shift, location, status };

        try {
            if (id) {
                await API.updateGuardSchedule(id, scheduleData);
                showToast('Cập nhật lịch trực gác thành công!');
            } else {
                await API.createGuardSchedule(scheduleData);
                showToast('Xếp lịch trực gác lớp thành công!');
            }
            closeAllModals();
            loadDutyScheduleData();
        } catch (error) {
            showToast(error.message, 'error');
        }
    });

    // 9. Submit Form Đăng ký ra vào cổng
    document.getElementById('form-add-gate').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('gate-pass-id').value;
        const studentId = document.getElementById('gate-student-id').value.trim();
        const exitDate = document.getElementById('gate-exit-date-input').value;
        const expectedExit = document.getElementById('gate-expected-exit-time-input').value;
        const expectedReturn = document.getElementById('gate-expected-return-time-input').value;
        const actualExit = document.getElementById('gate-actual-exit-time-input').value || null;
        const actualReturn = document.getElementById('gate-actual-return-time-input').value || null;
        const reason = document.getElementById('gate-reason-input').value.trim();
        const status = document.getElementById('gate-status-input').value;

        const passData = {
            student_id: studentId,
            exit_date: exitDate,
            reason,
            expected_exit_time: expectedExit,
            expected_return_time: expectedReturn,
            actual_exit_time: actualExit,
            actual_return_time: actualReturn,
            status
        };

        try {
            if (id) {
                await API.updateGatePass(id, passData);
                showToast('Cập nhật đăng ký ra vào cổng thành công!');
            } else {
                await API.createGatePass(passData);
                showToast('Đăng ký ra vào cổng thành công!');
            }
            closeAllModals();
            loadGatePassData();
        } catch (error) {
            showToast(error.message, 'error');
        }
    });
}

function isPlatoonLeader(user) {
    if (!user) return false;
    const pos = (user.position || '').toLowerCase();
    return pos.includes('trung đội trưởng') || pos.includes('trung đội phó');
}

function switchDutyGateTab(tab) {
    dutyGateState.activeTab = tab;
    
    // Toggle active tab buttons
    document.querySelectorAll('#duty-gate-screen .tabs-navigation .tab-btn').forEach(btn => {
        btn.classList.remove('active');
        btn.style.borderBottomColor = 'transparent';
        btn.style.color = 'var(--text-secondary)';
    });

    const activeBtnId = tab === 'duty-schedule' ? 'btn-tab-duty-schedule' : 'btn-tab-gate-pass';
    const activeBtn = document.getElementById(activeBtnId);
    activeBtn.classList.add('active');
    activeBtn.style.borderBottomColor = 'var(--gov-green)';
    activeBtn.style.color = 'var(--gov-green-dark)';

    // Toggle panels
    document.getElementById('panel-duty-schedule').style.display = tab === 'duty-schedule' ? 'block' : 'none';
    document.getElementById('panel-gate-pass').style.display = tab === 'gate-pass' ? 'block' : 'none';

    // Load tab-specific data
    if (tab === 'duty-schedule') {
        loadDutyScheduleData();
    } else {
        loadGatePassData();
    }
}

function adjustDate(type, days) {
    const inputId = type === 'duty' ? 'duty-date-filter' : 'gate-date-filter';
    const input = document.getElementById(inputId);
    const currentDate = new Date(input.value);
    currentDate.setDate(currentDate.getDate() + days);
    
    const newDateStr = currentDate.toISOString().split('T')[0];
    input.value = newDateStr;
    
    if (type === 'duty') {
        dutyGateState.dutyDate = newDateStr;
        loadDutyScheduleData();
    } else {
        dutyGateState.gateDate = newDateStr;
        loadGatePassData();
    }
}

async function loadDutyGateScreen() {
    if (!state.sessionUser) return;
    
    const isPlatoonLdr = isPlatoonLeader(state.sessionUser);
    const isAdminOrLec = state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin';

    // Show/hide add button for duty schedules based on roles
    const showAddDutyBtn = document.getElementById('btn-show-add-duty');
    showAddDutyBtn.style.display = (isPlatoonLdr || isAdminOrLec) ? 'inline-flex' : 'none';

    // Setup class filters for lecturer/admin
    const dutyClassContainer = document.getElementById('duty-class-filter-container');
    const gateClassContainer = document.getElementById('gate-class-filter-container');
    
    if (isAdminOrLec) {
        dutyClassContainer.style.display = 'block';
        gateClassContainer.style.display = 'block';
        
        await populateClassFilters();
    } else {
        dutyClassContainer.style.display = 'none';
        gateClassContainer.style.display = 'none';
    }

    // Default to duty-schedule tab on open
    switchDutyGateTab(dutyGateState.activeTab);
}

async function populateClassFilters() {
    let classes = [];
    try {
        if (state.sessionUser.role === 'admin') {
            const adminClasses = await API.getAdminClasses();
            classes = adminClasses.map(c => c.class_name);
        } else {
            classes = (state.sessionUser.class_name || '').split(',').map(c => c.trim()).filter(Boolean);
        }
    } catch (error) {
        console.error('Lỗi tải danh mục lớp:', error);
    }
    
    dutyGateState.classes = classes;

    const dutySelect = document.getElementById('duty-class-filter');
    const gateSelect = document.getElementById('gate-class-filter');

    const renderOptions = (selectEl) => {
        selectEl.innerHTML = '<option value="ALL">Tất cả lớp quản lý</option>';
        classes.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.innerText = c;
            selectEl.appendChild(opt);
        });
    };

    renderOptions(dutySelect);
    renderOptions(gateSelect);
}

async function loadDutyScheduleData() {
    const tbody = document.getElementById('duty-schedule-cards');
    if (!tbody) return;

    tbody.innerHTML = '<div class="empty-state">Đang tải lịch trực gác...</div>';

    const isPlatoonLdr = isPlatoonLeader(state.sessionUser);
    const isAdminOrLec = state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin';

    try {
        const classFilter = isAdminOrLec ? document.getElementById('duty-class-filter').value : '';
        const dateFilter = dutyGateState.dutyDate;
        
        const schedules = await API.getGuardSchedules(dateFilter, classFilter === 'ALL' ? '' : classFilter);

        if (schedules.length === 0) {
            tbody.innerHTML = '<div class="empty-state">Không có ca trực gác nào trong ngày đã chọn.</div>';
            return;
        }

        tbody.innerHTML = '';
        schedules.forEach(item => {
            const card = document.createElement('div');
            card.className = 'course-card duty-card card';
            
            let statusBadge = '';
            let statusClass = '';
            if (item.status === 'Đã duyệt') {
                statusBadge = 'Đã duyệt';
                statusClass = 'completed';
            } else if (item.status === 'Từ chối') {
                statusBadge = 'Từ chối';
                statusClass = 'fail';
            } else {
                statusBadge = 'Chờ duyệt';
                statusClass = 'in-progress';
            }

            const formatDate = (dateStr) => {
                const parts = dateStr.split('-');
                return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
            };

            card.innerHTML = `
                <div class="card-header">
                    <span class="semester-tag">${formatDate(item.duty_date)}</span>
                    <span class="tag tag-${statusClass}">${statusBadge}</span>
                </div>
                <div class="course-name-title" style="margin-bottom: 8px;">Ca trực: ${item.shift}</div>
                <div class="card-details-grid" style="margin-bottom: 10px;">
                    <div class="detail-item">
                        <span class="detail-label">Lớp</span>
                        <span class="detail-val font-weight-bold" style="color: var(--gov-green-dark);">${item.class_name}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Vị trí</span>
                        <span class="detail-val">${item.location}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Học viên trực</span>
                        <span class="detail-val font-weight-bold" style="color: var(--text-primary);">${item.student_name}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">MSSV</span>
                        <span class="detail-val font-monospace">${item.student_id}</span>
                    </div>
                </div>
                <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px; ${(isPlatoonLdr || isAdminOrLec) ? '' : 'display: none;'}">
                    <button class="btn-circle btn-edit-duty" title="Sửa ca gác">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    <button class="btn-circle btn-delete-duty text-danger" title="Xóa ca gác">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
            `;

            if (isPlatoonLdr || isAdminOrLec) {
                card.querySelector('.btn-edit-duty').addEventListener('click', () => {
                    openEditDutyModal(item);
                });
                card.querySelector('.btn-delete-duty').addEventListener('click', async () => {
                    if (confirm(`Bạn chắc chắn muốn xóa ca trực của học viên ${item.student_name}?`)) {
                        try {
                            await API.deleteGuardSchedule(item.id);
                            showToast('Đã xóa ca trực gác.');
                            loadDutyScheduleData();
                        } catch (error) {
                            showToast(error.message, 'error');
                        }
                    }
                });
            }

            tbody.appendChild(card);
        });
    } catch (error) {
        tbody.innerHTML = `<div class="error-state text-danger">${error.message}</div>`;
    }
}

function openEditDutyModal(item) {
    document.getElementById('modal-duty-title').innerText = 'Chỉnh Sửa Lịch Trực Gác';
    document.getElementById('btn-submit-duty').innerText = 'Cập nhật';
    
    document.getElementById('duty-schedule-id').value = item.id;
    document.getElementById('duty-student-id').value = item.student_id;
    document.getElementById('duty-date-input').value = item.duty_date;
    document.getElementById('duty-shift-input').value = item.shift;
    document.getElementById('duty-location-input').value = item.location;
    
    const isAdminOrLec = state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin';
    const statusGroup = document.getElementById('duty-status-group');
    if (isAdminOrLec) {
        statusGroup.style.display = 'block';
        document.getElementById('duty-status-input').value = item.status;
    } else {
        statusGroup.style.display = 'none';
        document.getElementById('duty-status-input').value = 'Chờ phê duyệt';
    }
    
    showModal('modal-add-duty');
}

async function loadGatePassData() {
    const tbody = document.getElementById('gate-pass-cards');
    if (!tbody) return;

    tbody.innerHTML = '<div class="empty-state">Đang tải danh sách ra vào...</div>';

    const isPlatoonLdr = isPlatoonLeader(state.sessionUser);
    const isAdminOrLec = state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin';

    try {
        const classFilter = isAdminOrLec ? document.getElementById('gate-class-filter').value : '';
        const studentIdFilter = document.getElementById('gate-student-id-filter').value.trim();
        const dateFilter = dutyGateState.gateDate;

        const passes = await API.getGatePasses(
            dateFilter,
            classFilter === 'ALL' ? '' : classFilter,
            studentIdFilter
        );

        if (passes.length === 0) {
            tbody.innerHTML = '<div class="empty-state">Không có đăng ký ra vào cổng nào trong ngày đã chọn.</div>';
            return;
        }

        tbody.innerHTML = '';
        passes.forEach(item => {
            const card = document.createElement('div');
            card.className = 'course-card gate-card card';
            
            let statusBadge = '';
            let statusClass = '';
            if (item.status === 'Đã duyệt') {
                statusBadge = 'Đã duyệt';
                statusClass = 'completed';
            } else if (item.status === 'Từ chối') {
                statusBadge = 'Từ chối';
                statusClass = 'fail';
            } else {
                statusBadge = 'Chờ duyệt';
                statusClass = 'in-progress';
            }

            const formatDate = (dateStr) => {
                const parts = dateStr.split('-');
                return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
            };

            const canModify = (item.user_id === state.sessionUser.id) || isPlatoonLdr || isAdminOrLec;
            
            const actualTimes = (item.actual_exit_time || item.actual_return_time) ? 
                `⏱️ ${item.actual_exit_time || '--'} → ${item.actual_return_time || '--'}` : 
                `<span style="color:var(--text-muted); font-style:italic; font-size:11px;">Chưa ra/vào</span>`;

            card.innerHTML = `
                <div class="card-header">
                    <span class="semester-tag">${formatDate(item.exit_date)}</span>
                    <span class="tag tag-${statusClass}">${statusBadge}</span>
                </div>
                <div class="course-name-title" style="margin-bottom: 8px;">Lý do: ${item.reason}</div>
                <div class="card-details-grid" style="margin-bottom: 10px;">
                    <div class="detail-item">
                        <span class="detail-label">Lớp</span>
                        <span class="detail-val font-weight-bold" style="color: var(--gov-green-dark);">${item.class_name}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Học viên</span>
                        <span class="detail-val font-weight-bold" style="color: var(--text-primary);">${item.student_name}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">MSSV</span>
                        <span class="detail-val font-monospace">${item.student_id}</span>
                    </div>
                    <div class="detail-item full-width">
                        <span class="detail-label">Giờ ra/vào dự kiến</span>
                        <span class="detail-val font-monospace" style="color: var(--text-secondary);">📅 ${item.expected_exit_time} → ${item.expected_return_time}</span>
                    </div>
                    <div class="detail-item full-width">
                        <span class="detail-label">Giờ ra/vào thực tế</span>
                        <span class="detail-val font-monospace">${actualTimes}</span>
                    </div>
                </div>
                <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px; ${canModify ? '' : 'display: none;'}">
                    <button class="btn-circle btn-edit-gate" title="Sửa thông tin">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    <button class="btn-circle btn-delete-gate text-danger" title="Xóa phiếu">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
            `;

            if (canModify) {
                card.querySelector('.btn-edit-gate').addEventListener('click', () => {
                    openEditGateModal(item);
                });
                card.querySelector('.btn-delete-gate').addEventListener('click', async () => {
                    if (confirm(`Bạn muốn hủy phiếu đăng ký ra vào cổng của học viên ${item.student_name}?`)) {
                        try {
                            await API.deleteGatePass(item.id);
                            showToast('Đã xóa phiếu ra vào.');
                            loadGatePassData();
                        } catch (error) {
                            showToast(error.message, 'error');
                        }
                    }
                });
            }

            tbody.appendChild(card);
        });
    } catch (error) {
        tbody.innerHTML = `<div class="error-state text-danger">${error.message}</div>`;
    }
}

function openEditGateModal(item) {
    document.getElementById('modal-gate-title').innerText = 'Chỉnh Sửa Phiếu Ra Vào Cổng';
    document.getElementById('btn-submit-gate').innerText = 'Cập nhật';

    document.getElementById('gate-pass-id').value = item.id;
    
    const studentIdInput = document.getElementById('gate-student-id');
    studentIdInput.value = item.student_id;
    
    const isPlatoonLdr = isPlatoonLeader(state.sessionUser);
    const isAdminOrLec = state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin';
    
    if (isPlatoonLdr || isAdminOrLec) {
        studentIdInput.removeAttribute('disabled');
    } else {
        studentIdInput.setAttribute('disabled', 'true');
    }

    document.getElementById('gate-exit-date-input').value = item.exit_date;
    document.getElementById('gate-expected-exit-time-input').value = item.expected_exit_time;
    document.getElementById('gate-expected-return-time-input').value = item.expected_return_time;
    document.getElementById('gate-reason-input').value = item.reason;

    // Hiện ca thực tế để điền
    document.getElementById('gate-actual-times-group').style.display = 'grid';
    document.getElementById('gate-actual-exit-time-input').value = item.actual_exit_time || '';
    document.getElementById('gate-actual-return-time-input').value = item.actual_return_time || '';

    // Phân quyền cho phần hiển thị trạng thái
    const statusGroup = document.getElementById('gate-status-group');
    if (isAdminOrLec) {
        statusGroup.style.display = 'block';
        document.getElementById('gate-status-input').value = item.status;
    } else {
        statusGroup.style.display = 'none';
        document.getElementById('gate-status-input').value = 'Chờ phê duyệt';
    }

    showModal('modal-add-gate');
}

// ─── TÍNH NĂNG ĐỒNG BỘ WIDGET Ở TRANG CHỦ Trang chủ ───

async function loadQuickHubWidgets() {
    const widgetSection = document.getElementById('quick-hub-widgets');
    const dutyDiv = document.getElementById('widget-today-duty');
    const gateDiv = document.getElementById('widget-today-gate');

    if (!widgetSection || !state.sessionUser) return;

    if (state.sessionUser.role === 'lecturer' || state.sessionUser.role === 'admin') {
        // GVCN hoặc Admin không có trực gác dạng cá nhân trong widget này
        widgetSection.style.display = 'none';
        return;
    }

    widgetSection.style.display = 'grid';
    const todayStr = new Date().toISOString().split('T')[0];

    try {
        // A. Kiểm tra ca trực gác hôm nay
        const schedules = await API.getGuardSchedules(todayStr, '');
        const myDuty = schedules.filter(s => s.user_id === state.sessionUser.id && s.status === 'Đã duyệt');
        
        if (myDuty.length > 0) {
            dutyDiv.innerHTML = myDuty.map(d => `
                <div style="margin-bottom: 4px;">
                    📅 <strong>${d.shift}</strong> tại 📍 <strong>${d.location}</strong>
                </div>
            `).join('');
            document.getElementById('widget-today-duty').parentElement.style.borderLeftColor = 'var(--gov-red)';
            document.getElementById('widget-today-duty').previousElementSibling.style.color = 'var(--gov-red)';
        } else {
            dutyDiv.innerText = 'Đồng chí không có ca trực gác nào được phê duyệt hôm nay.';
            document.getElementById('widget-today-duty').parentElement.style.borderLeftColor = 'var(--gov-green-dark)';
            document.getElementById('widget-today-duty').previousElementSibling.style.color = 'var(--gov-green-dark)';
        }

        // B. Kiểm tra đăng ký ra vào hôm nay
        const passes = await API.getGatePasses(todayStr, '', state.sessionUser.student_id);
        
        if (passes.length > 0) {
            gateDiv.innerHTML = passes.map(p => {
                const actual = (p.actual_exit_time || p.actual_return_time) ? 
                    `<br/><span style="font-size:11px;color:#475569;">Thực tế: ${p.actual_exit_time || '--'} → ${p.actual_return_time || '--'}</span>` : '';
                return `
                    <div style="margin-bottom: 6px; border-bottom:1px solid #fef3c7; padding-bottom:4px;">
                        🔑 [${p.status}] Giờ xin: <strong>${p.expected_exit_time} - ${p.expected_return_time}</strong>
                        <br/>Lý do: <em>${p.reason}</em>${actual}
                    </div>
                `;
            }).join('');
        } else {
            gateDiv.innerText = 'Không có thông tin đăng ký ra ngoài cổng hôm nay.';
        }
    } catch (error) {
        console.error('Lỗi tải widget Trang chủ:', error);
        dutyDiv.innerText = 'Lỗi tải lịch trực gác.';
        gateDiv.innerText = 'Lỗi tải đăng ký ra vào.';
    }
}
