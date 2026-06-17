/**
 * my_ppu - Youth Union Activities Module
 * Quản lý hoạt động phong trào Đoàn thanh niên
 */

function setupYouthEventListeners() {
    // Mở modal đăng ký hoạt động đoàn
    document.getElementById('btn-show-add-activity').addEventListener('click', () => {
        state.isEditingActivity = false;
        state.editingActivityId = null;
        
        document.getElementById('form-add-activity').reset();
        document.getElementById('modal-activity-title').innerText = 'Đăng Ký Hoạt Động Đoàn Mới';
        document.getElementById('btn-submit-activity').innerText = 'Lưu hoạt động';
        
        // Cài đặt mặc định ngày đăng ký là hôm nay
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('activity-reg-date').value = today;
        
        // Ẩn trường ngày tham gia (mặc định Chưa tham gia)
        document.getElementById('activity-participation-date-group').style.display = 'none';
        document.getElementById('activity-part-date').value = '';
        document.getElementById('activity-image-preview-container').style.display = 'none';
        document.getElementById('activity-image-preview').src = '';
        
        showModal('modal-add-activity');
    });

    // Lắng nghe thay đổi trạng thái trong modal hoạt động để hiện ngày tham gia
    document.getElementById('activity-status').addEventListener('change', (e) => {
        const partDateGroup = document.getElementById('activity-participation-date-group');
        const partDateInput = document.getElementById('activity-part-date');
        if (e.target.value === 'Đã tham gia') {
            partDateGroup.style.display = 'block';
            if (!partDateInput.value) {
                const today = new Date().toISOString().split('T')[0];
                partDateInput.value = today;
            }
        } else {
            partDateGroup.style.display = 'none';
            partDateInput.value = ''; // Xóa ngày khi chuyển về Chưa tham gia
        }
    });

    // Xử lý gửi Form thêm/sửa hoạt động đoàn
    document.getElementById('form-add-activity').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.currentUser) return;
        
        const regDate = document.getElementById('activity-reg-date').value;
        const status = document.getElementById('activity-status').value;
        const name = document.getElementById('activity-name-input').value.trim();
        const organizer = document.getElementById('activity-organizer').value.trim();
        const partDate = document.getElementById('activity-part-date').value;
        const imageFile = document.getElementById('activity-proof').files[0];
        
        const formData = new FormData();
        formData.append('registration_date', regDate);
        formData.append('status', status);
        formData.append('activity_name', name);
        formData.append('organizer', organizer);
        
        if (status === 'Đã tham gia' && partDate) {
            formData.append('participation_date', partDate);
        } else {
            formData.append('participation_date', '');
        }
        
        if (imageFile) {
            formData.append('proof_image', imageFile);
        }
        
        if (state.isEditingActivity) {
            const previewContainer = document.getElementById('activity-image-preview-container');
            const hasPreview = previewContainer.style.display !== 'none';
            formData.append('keep_old_image', hasPreview ? 'true' : 'false');
        }

        try {
            if (state.isEditingActivity) {
                await API.updateActivity(state.currentUser.id, state.editingActivityId, formData);
                showToast(`Cập nhật hoạt động đoàn thành công!`);
            } else {
                await API.addActivity(state.currentUser.id, formData);
                showToast(`Đăng ký hoạt động đoàn thành công!`);
            }
            closeAllModals();
            await renderYouthUnionSection();
        } catch (error) {
            showToast(error.message, 'error');
        }
    });

    // Xem trước ảnh khi chọn file
    document.getElementById('activity-proof').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const previewImg = document.getElementById('activity-image-preview');
                const previewContainer = document.getElementById('activity-image-preview-container');
                previewImg.src = event.target.result;
                previewContainer.style.display = 'block';
            };
            reader.readAsDataURL(file);
        }
    });

    // Xóa ảnh xem trước trong modal
    document.getElementById('btn-remove-preview-image').addEventListener('click', () => {
        document.getElementById('activity-image-preview-container').style.display = 'none';
        document.getElementById('activity-image-preview').src = '';
        document.getElementById('activity-proof').value = '';
    });

    // Lắng nghe tìm kiếm hoạt động
    document.getElementById('activity-search-input').addEventListener('input', (e) => {
        state.activitySearchQuery = e.target.value.toLowerCase();
        renderActivityTable();
    });

    // Lắng nghe lọc trạng thái hoạt động
    document.getElementById('filter-activity-status').addEventListener('change', (e) => {
        state.activityStatusFilter = e.target.value;
        renderActivityTable();
    });

    // Lọc nhanh Học kỳ của Hoạt động
    document.getElementById('activity-semester-tabs-container').addEventListener('click', (e) => {
        const tabBtn = e.target.closest('.tab-btn');
        if (tabBtn) {
            document.querySelectorAll('#activity-semester-tabs-container .tab-btn').forEach(btn => btn.classList.remove('active'));
            tabBtn.classList.add('active');
            state.activeActivitySemester = tabBtn.dataset.semester;
            renderActivityTable();
        }
    });
}

async function renderYouthUnionSection() {
    if (!state.currentUser) return;
    try {
        state.activities = await API.getActivities(state.currentUser.id);
        refreshYouthUnionUI();
    } catch (error) {
        showToast('Không thể tải danh sách hoạt động đoàn.', 'error');
    }
}

function refreshYouthUnionUI() {
    renderActivityTable();
    updateActivityStats();
}

function updateActivityStats() {
    const total = state.activities.length;
    const participated = state.activities.filter(a => a.status === 'Đã tham gia').length;
    const notParticipated = total - participated;
    
    document.getElementById('stat-total-activities').innerText = total;
    
    const partPct = total > 0 ? Math.round((participated / total) * 100) : 0;
    const notPartPct = total > 0 ? Math.round((notParticipated / total) * 100) : 0;
    
    document.getElementById('chart-bar-participated').style.width = `${partPct}%`;
    document.getElementById('stat-participated-activities').innerText = `${participated} (${partPct}%)`;
    
    document.getElementById('chart-bar-not-participated').style.width = `${notPartPct}%`;
    document.getElementById('stat-not-participated-activities').innerText = `${notParticipated} (${notPartPct}%)`;
    
    renderActivitySemesterSummary();
}

function renderActivitySemesterSummary() {
    const container = document.getElementById('youth-semester-summary-rows');
    if (!container) return;
    
    container.innerHTML = '';
    const semesters = ['Trước khóa học', 'I', 'II', 'III', 'IV', 'Tốt nghiệp'];
    
    semesters.forEach(sem => {
        const semActs = state.activities.filter(a => getSemesterFromDate(a.registration_date) === sem);
        const semTotal = semActs.length;
        const semPart = semActs.filter(a => a.status === 'Đã tham gia').length;
        const semNotPart = semTotal - semPart;
        
        const row = document.createElement('div');
        row.className = 'sem-row';
        row.style.gridTemplateColumns = '1.5fr 1fr 1fr 1fr';
        
        const semTitle = sem === 'Trước khóa học' ? 'Trước khóa học' : (sem === 'Tốt nghiệp' ? 'Giai đoạn Tốt nghiệp' : `Học kỳ ${sem}`);
        
        row.innerHTML = `
            <span class="col-sem">${semTitle}</span>
            <span class="col-time text-center font-monospace font-weight-bold" style="color: var(--gov-ink);">${semTotal}</span>
            <span class="col-gpa text-center font-monospace font-weight-bold" style="color: var(--gov-green);">${semPart}</span>
            <span class="col-credits text-center font-monospace font-weight-bold" style="color: var(--text-secondary);">${semNotPart}</span>
        `;
        
        container.appendChild(row);
    });
}

function renderActivityTable() {
    const tbody = document.getElementById('activity-rows-container');
    if (!tbody) return;
    
    // Cập nhật chế độ xem / chỉnh sửa cho các tiêu đề và nút
    const actionHeader = document.querySelector('#youth-union-screen th:nth-child(8)');
    if (actionHeader) {
        actionHeader.style.display = state.activeProfileMode === 'view' ? 'none' : '';
    }

    const addActivityBtn = document.getElementById('btn-show-add-activity');
    if (addActivityBtn) {
        addActivityBtn.style.display = state.activeProfileMode === 'view' ? 'none' : '';
    }
    
    const filtered = state.activities.filter(act => {
        const actSem = getSemesterFromDate(act.registration_date);
        if (state.activeActivitySemester !== 'ALL' && actSem !== state.activeActivitySemester) {
            return false;
        }
        if (state.activityStatusFilter !== 'ALL' && act.status !== state.activityStatusFilter) {
            return false;
        }
        if (state.activitySearchQuery) {
            const nameMatch = act.activity_name.toLowerCase().includes(state.activitySearchQuery);
            const orgMatch = act.organizer.toLowerCase().includes(state.activitySearchQuery);
            if (!nameMatch && !orgMatch) return false;
        }
        return true;
    });
    
    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state">
                    Không tìm thấy hoạt động nào phù hợp với bộ lọc.
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = '';
    
    filtered.forEach(act => {
        const row = document.createElement('tr');
        
        const formatDate = (dateStr) => {
            if (!dateStr) return '--';
            const parts = dateStr.split('-');
            if (parts.length === 3) {
                return `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
            return dateStr;
        };
        
        const regDateFormatted = formatDate(act.registration_date);
        const partDateFormatted = formatDate(act.participation_date);
        
        const actSem = getSemesterFromDate(act.registration_date);
        const semTitle = actSem === 'Trước khóa học' ? 'Trước KH' : (actSem === 'Tốt nghiệp' ? 'Tốt nghiệp' : `Kỳ ${actSem}`);
        
        let proofHtml = '';
        if (act.proof_image) {
            proofHtml = `
                <div class="proof-thumbnail-container" style="display: flex; justify-content: center; align-items: center;">
                    <img src="${act.proof_image}" class="proof-thumbnail" alt="Minh chứng" style="width: 38px; height: 38px; object-fit: cover; border-radius: 6px; cursor: pointer; border: 1px solid var(--gov-border); transition: transform 0.2s;">
                </div>
            `;
        } else {
            proofHtml = `<span style="color: var(--text-muted); font-style: italic; font-size: 11px;">Chưa có</span>`;
        }
        
        let statusClass = 'tag-notstarted';
        if (act.status === 'Đã tham gia') {
            statusClass = 'tag-completed';
        } else if (act.status === 'Chờ phê duyệt') {
            statusClass = 'tag-in-progress';
        } else if (act.status === 'Từ chối') {
            statusClass = 'tag-rejected';
        }
        
        row.innerHTML = `
            <td class="text-center font-weight-bold" style="color: var(--gov-green-dark)">${semTitle}</td>
            <td class="text-center font-monospace" style="font-size: 12.5px;">${regDateFormatted}</td>
            <td class="font-weight-medium" style="color: var(--gov-ink); font-weight: 600;">${act.activity_name}</td>
            <td style="color: var(--text-secondary); font-size: 13px;">${act.organizer}</td>
            <td class="text-center font-monospace" style="font-size: 12.5px;">${partDateFormatted}</td>
            <td class="text-center">${proofHtml}</td>
            <td class="text-center">
                <span class="tag ${statusClass}" style="cursor: pointer; user-select: none;" title="Nhấp để đổi trạng thái nhanh">
                    ${act.status}
                </span>
            </td>
            <td class="text-center">
                <div style="display: inline-flex; gap: 4px; justify-content: center; align-items: center;">
                    <button class="btn btn-text-primary btn-icon-only btn-edit-activity" style="padding: 4px;" title="Sửa hoạt động">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    <button class="btn btn-text-danger btn-icon-only btn-delete-activity" style="padding: 4px;" title="Xóa hoạt động">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
            </td>
        `;
        
        // Lightbox zoom event
        const thumbnail = row.querySelector('.proof-thumbnail');
        if (thumbnail) {
            thumbnail.addEventListener('click', () => {
                const lightbox = document.getElementById('modal-image-lightbox');
                const lbImg = document.getElementById('lightbox-image');
                const lbCaption = document.getElementById('lightbox-caption');
                lbImg.src = act.proof_image;
                lbCaption.innerText = `${act.activity_name} (${act.organizer})`;
                lightbox.classList.add('active');
            });
        }
        
        // Status toggle
        const statusBadge = row.querySelector('.tag');
        if (statusBadge) {
            if (state.activeProfileMode === 'view') {
                statusBadge.style.cursor = 'default';
                statusBadge.style.pointerEvents = 'none';
            } else {
                statusBadge.style.cursor = 'pointer';
                statusBadge.style.pointerEvents = 'auto';
            }
        }
        
        const lastTd = row.querySelector('td:last-child');
        if (lastTd) {
            lastTd.style.display = state.activeProfileMode === 'view' ? 'none' : '';
        }

        statusBadge.addEventListener('click', async () => {
            if (state.sessionUser.role === 'student') {
                if (act.status === 'Chờ phê duyệt' || act.status === 'Đã tham gia') {
                    showToast('Không thể đổi trạng thái hoạt động đang chờ duyệt hoặc đã tham gia.', 'error');
                    return;
                }
                const newStatus = 'Chờ phê duyệt';
                const formData = new FormData();
                formData.append('registration_date', act.registration_date);
                formData.append('status', newStatus);
                formData.append('activity_name', act.activity_name);
                formData.append('organizer', act.organizer);
                formData.append('participation_date', act.participation_date || '');
                formData.append('keep_old_image', 'true');
                
                try {
                    await API.updateActivity(state.currentUser.id, act.id, formData);
                    showToast(`Đã gửi yêu cầu phê duyệt hoạt động`);
                    await renderYouthUnionSection();
                } catch (error) {
                    showToast(error.message, 'error');
                }
                return;
            }

            const newStatus = act.status === 'Đã tham gia' ? 'Chưa tham gia' : 'Đã tham gia';
            const formData = new FormData();
            formData.append('registration_date', act.registration_date);
            formData.append('status', newStatus);
            formData.append('activity_name', act.activity_name);
            formData.append('organizer', act.organizer);
            formData.append('participation_date', act.participation_date || '');
            formData.append('keep_old_image', 'true');
            
            try {
                await API.updateActivity(state.currentUser.id, act.id, formData);
                showToast(`Đã chuyển hoạt động sang "${newStatus}"`);
                await renderYouthUnionSection();
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
        
        // Edit button
        row.querySelector('.btn-edit-activity').addEventListener('click', () => {
            state.isEditingActivity = true;
            state.editingActivityId = act.id;
            
            document.getElementById('modal-activity-title').innerText = 'Chỉnh Sửa Hoạt Động Đoàn';
            document.getElementById('btn-submit-activity').innerText = 'Cập nhật hoạt động';
            
            document.getElementById('activity-reg-date').value = act.registration_date;
            document.getElementById('activity-status').value = act.status;
            document.getElementById('activity-name-input').value = act.activity_name;
            document.getElementById('activity-organizer').value = act.organizer;
            
            // Hiển thị / ẩn ngày tham gia và điền giá trị
            const partGroup = document.getElementById('activity-participation-date-group');
            const partDateInput = document.getElementById('activity-part-date');
            if (act.status === 'Đã tham gia') {
                partDateInput.value = act.participation_date || '';
                partGroup.style.display = 'block';
            } else {
                partDateInput.value = '';
                partGroup.style.display = 'none';
            }
            
            const previewContainer = document.getElementById('activity-image-preview-container');
            const previewImg = document.getElementById('activity-image-preview');
            if (act.proof_image) {
                previewImg.src = act.proof_image;
                previewContainer.style.display = 'block';
            } else {
                previewImg.src = '';
                previewContainer.style.display = 'none';
            }
            
            document.getElementById('activity-proof').value = '';
            
            showModal('modal-add-activity');
        });
        
        // Delete button
        row.querySelector('.btn-delete-activity').addEventListener('click', async () => {
            if (confirm(`Bạn có chắc chắn muốn xóa hoạt động "${act.activity_name}"?`)) {
                try {
                    await API.deleteActivity(state.currentUser.id, act.id);
                    showToast(`Đã xóa hoạt động "${act.activity_name}"`);
                    await renderYouthUnionSection();
                } catch (error) {
                    showToast(error.message, 'error');
                }
            }
        });
        
        tbody.appendChild(row);
    });
}
