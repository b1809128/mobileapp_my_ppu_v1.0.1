/**
 * my_ppu - Awards & Rewards Module
 * Quản lý các danh hiệu thi đua, bằng khen, giấy khen
 */

function setupAwardsEventListeners() {
    // Mở modal thêm khen thưởng mới
    document.getElementById('btn-show-add-award').addEventListener('click', () => {
        state.isEditingAward = false;
        state.editingAwardId = null;
        
        document.getElementById('form-add-award').reset();
        document.getElementById('modal-award-title').innerText = 'Khai Báo Khen Thưởng Mới';
        document.getElementById('btn-submit-award').innerText = 'Lưu khen thưởng';
        
        // Mặc định ngày quyết định là hôm nay
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('award-date-input').value = today;
        
        // Ẩn preview ảnh
        document.getElementById('award-image-preview-container').style.display = 'none';
        document.getElementById('award-image-preview').src = '';
        
        showModal('modal-add-award');
    });

    // Xử lý submit Form thêm/sửa khen thưởng
    document.getElementById('form-add-award').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.currentUser) return;
        
        const awardDate = document.getElementById('award-date-input').value;
        const status = document.getElementById('award-status').value;
        const name = document.getElementById('award-name-input').value.trim();
        const awardingBody = document.getElementById('award-body-input').value.trim();
        const decisionNumber = document.getElementById('award-decision-input').value.trim();
        const imageFile = document.getElementById('award-proof').files[0];
        
        const formData = new FormData();
        formData.append('award_date', awardDate);
        formData.append('status', status);
        formData.append('award_name', name);
        formData.append('awarding_body', awardingBody);
        formData.append('decision_number', decisionNumber);
        
        if (imageFile) {
            formData.append('proof_image', imageFile);
        }
        
        if (state.isEditingAward) {
            const previewContainer = document.getElementById('award-image-preview-container');
            const hasPreview = previewContainer.style.display !== 'none';
            formData.append('keep_old_image', hasPreview ? 'true' : 'false');
        }

        try {
            if (state.isEditingAward) {
                await API.updateAward(state.currentUser.id, state.editingAwardId, formData);
                showToast(`Cập nhật thông tin khen thưởng thành công!`);
            } else {
                await API.addAward(state.currentUser.id, formData);
                showToast(`Khai báo khen thưởng thành công!`);
            }
            closeAllModals();
            await renderAwardsSection();
        } catch (error) {
            showToast(error.message, 'error');
        }
    });

    // Xem trước ảnh bằng khen khi chọn file
    document.getElementById('award-proof').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const previewImg = document.getElementById('award-image-preview');
                const previewContainer = document.getElementById('award-image-preview-container');
                previewImg.src = event.target.result;
                previewContainer.style.display = 'block';
            };
            reader.readAsDataURL(file);
        }
    });

    // Xóa ảnh xem trước khen thưởng
    document.getElementById('btn-remove-award-preview-image').addEventListener('click', () => {
        document.getElementById('award-image-preview-container').style.display = 'none';
        document.getElementById('award-image-preview').src = '';
        document.getElementById('award-proof').value = '';
    });

    // Tìm kiếm khen thưởng
    document.getElementById('award-search-input').addEventListener('input', (e) => {
        state.awardSearchQuery = e.target.value.toLowerCase();
        renderAwardTable();
    });

    // Lọc trạng thái khen thưởng
    document.getElementById('filter-award-status').addEventListener('change', (e) => {
        state.awardStatusFilter = e.target.value;
        renderAwardTable();
    });

    // Lọc nhanh Học kỳ của Khen thưởng
    document.getElementById('award-semester-tabs-container').addEventListener('click', (e) => {
        const tabBtn = e.target.closest('.tab-btn');
        if (tabBtn) {
            document.querySelectorAll('#award-semester-tabs-container .tab-btn').forEach(btn => btn.classList.remove('active'));
            tabBtn.classList.add('active');
            state.activeAwardSemester = tabBtn.dataset.semester;
            renderAwardTable();
        }
    });
}

async function renderAwardsSection() {
    if (!state.currentUser) return;
    try {
        state.awards = await API.getAwards(state.currentUser.id);
        refreshAwardsUI();
    } catch (error) {
        showToast('Không thể tải danh sách khen thưởng.', 'error');
    }
}

function refreshAwardsUI() {
    renderAwardTable();
    updateAwardStats();
}

function updateAwardStats() {
    const total = state.awards.length;
    const received = state.awards.filter(a => a.status === 'Đã nhận').length;
    const notReceived = total - received;
    
    document.getElementById('stat-total-awards').innerText = total;
    
    const recPct = total > 0 ? Math.round((received / total) * 100) : 0;
    const notRecPct = total > 0 ? Math.round((notReceived / total) * 100) : 0;
    
    document.getElementById('chart-bar-awards-received').style.width = `${recPct}%`;
    document.getElementById('stat-received-awards').innerText = `${received} (${recPct}%)`;
    
    document.getElementById('chart-bar-awards-not-received').style.width = `${notRecPct}%`;
    document.getElementById('stat-not-received-awards').innerText = `${notReceived} (${notRecPct}%)`;
    
    renderAwardSemesterSummary();
}

function renderAwardSemesterSummary() {
    const container = document.getElementById('award-semester-summary-rows');
    if (!container) return;
    
    container.innerHTML = '';
    const semesters = ['Trước khóa học', 'I', 'II', 'III', 'IV', 'Tốt nghiệp'];
    
    semesters.forEach(sem => {
        const semAwards = state.awards.filter(a => getSemesterFromDate(a.award_date) === sem);
        const semTotal = semAwards.length;
        const semReceived = semAwards.filter(a => a.status === 'Đã nhận').length;
        const semNotReceived = semTotal - semReceived;
        
        const row = document.createElement('div');
        row.className = 'sem-row';
        row.style.gridTemplateColumns = '1.5fr 1fr 1fr 1fr';
        
        const semTitle = sem === 'Trước khóa học' ? 'Trước khóa học' : (sem === 'Tốt nghiệp' ? 'Giai đoạn Tốt nghiệp' : `Học kỳ ${sem}`);
        
        row.innerHTML = `
            <span class="col-sem">${semTitle}</span>
            <span class="col-time text-center font-monospace font-weight-bold" style="color: var(--gov-ink);">${semTotal}</span>
            <span class="col-gpa text-center font-monospace font-weight-bold" style="color: var(--gov-green);">${semReceived}</span>
            <span class="col-credits text-center font-monospace font-weight-bold" style="color: var(--text-secondary);">${semNotReceived}</span>
        `;
        
        container.appendChild(row);
    });
}

function renderAwardTable() {
    const tbody = document.getElementById('award-rows-container');
    if (!tbody) return;
    
    // Cập nhật chế độ xem / chỉnh sửa cho các tiêu đề và nút
    const actionHeader = document.querySelector('#awards-screen th:nth-child(8)');
    if (actionHeader) {
        actionHeader.style.display = state.activeProfileMode === 'view' ? 'none' : '';
    }

    const addAwardBtn = document.getElementById('btn-show-add-award');
    if (addAwardBtn) {
        addAwardBtn.style.display = state.activeProfileMode === 'view' ? 'none' : '';
    }
    
    const filtered = state.awards.filter(aw => {
        const awSem = getSemesterFromDate(aw.award_date);
        if (state.activeAwardSemester !== 'ALL' && awSem !== state.activeAwardSemester) {
            return false;
        }
        if (state.awardStatusFilter !== 'ALL' && aw.status !== state.awardStatusFilter) {
            return false;
        }
        if (state.awardSearchQuery) {
            const nameMatch = aw.award_name.toLowerCase().includes(state.awardSearchQuery);
            const bodyMatch = aw.awarding_body.toLowerCase().includes(state.awardSearchQuery);
            if (!nameMatch && !bodyMatch) return false;
        }
        return true;
    });
    
    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state">
                    Không tìm thấy khen thưởng nào phù hợp với bộ lọc.
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = '';
    
    filtered.forEach(aw => {
        const row = document.createElement('tr');
        
        const formatDate = (dateStr) => {
            if (!dateStr) return '--';
            const parts = dateStr.split('-');
            if (parts.length === 3) {
                return `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
            return dateStr;
        };
        
        const awardDateFormatted = formatDate(aw.award_date);
        const awSem = getSemesterFromDate(aw.award_date);
        const semTitle = awSem === 'Trước khóa học' ? 'Trước KH' : (awSem === 'Tốt nghiệp' ? 'Tốt nghiệp' : `Kỳ ${awSem}`);
        
        let proofHtml = '';
        if (aw.proof_image) {
            proofHtml = `
                <div class="proof-thumbnail-container" style="display: flex; justify-content: center; align-items: center;">
                    <img src="${aw.proof_image}" class="proof-thumbnail" alt="Giấy khen" style="width: 38px; height: 38px; object-fit: cover; border-radius: 6px; cursor: pointer; border: 1px solid var(--gov-border); transition: transform 0.2s;">
                </div>
            `;
        } else {
            proofHtml = `<span style="color: var(--text-muted); font-style: italic; font-size: 11px;">Chưa có</span>`;
        }
        
        let statusClass = 'tag-notstarted';
        if (aw.status === 'Đã nhận') {
            statusClass = 'tag-completed';
        } else if (aw.status === 'Chờ phê duyệt') {
            statusClass = 'tag-in-progress';
        } else if (aw.status === 'Từ chối') {
            statusClass = 'tag-rejected';
        }
        
        row.innerHTML = `
            <td class="text-center font-weight-bold" style="color: var(--gov-green-dark)">${semTitle}</td>
            <td class="text-center font-monospace" style="font-size: 12.5px;">${awardDateFormatted}</td>
            <td class="font-weight-medium" style="color: var(--gov-ink); font-weight: 600;">${aw.award_name}</td>
            <td style="color: var(--text-secondary); font-size: 13px;">${aw.awarding_body}</td>
            <td class="font-monospace" style="font-size: 12.5px; color: var(--text-secondary);">${aw.decision_number || '--'}</td>
            <td class="text-center">${proofHtml}</td>
            <td class="text-center">
                <span class="tag ${statusClass}" style="cursor: pointer; user-select: none;" title="Nhấp để đổi trạng thái nhanh">
                    ${aw.status}
                </span>
            </td>
            <td class="text-center">
                <div style="display: inline-flex; gap: 4px; justify-content: center; align-items: center;">
                    <button class="btn btn-text-primary btn-icon-only btn-edit-award" style="padding: 4px;" title="Sửa khen thưởng">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    <button class="btn btn-text-danger btn-icon-only btn-delete-award" style="padding: 4px;" title="Xóa khen thưởng">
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
                lbImg.src = aw.proof_image;
                lbCaption.innerText = `${aw.award_name} (${aw.awarding_body})`;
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
                if (aw.status === 'Chờ phê duyệt' || aw.status === 'Đã nhận') {
                    showToast('Không thể đổi trạng thái khen thưởng đang chờ duyệt hoặc đã nhận.', 'error');
                    return;
                }
                const newStatus = 'Chờ phê duyệt';
                const formData = new FormData();
                formData.append('award_date', aw.award_date);
                formData.append('status', newStatus);
                formData.append('award_name', aw.award_name);
                formData.append('awarding_body', aw.awarding_body);
                formData.append('decision_number', aw.decision_number || '');
                formData.append('keep_old_image', 'true');
                
                try {
                    await API.updateAward(state.currentUser.id, aw.id, formData);
                    showToast(`Đã gửi yêu cầu phê duyệt khen thưởng`);
                    await renderAwardsSection();
                } catch (error) {
                    showToast(error.message, 'error');
                }
                return;
            }

            const newStatus = aw.status === 'Đã nhận' ? 'Chưa nhận' : 'Đã nhận';
            const formData = new FormData();
            formData.append('award_date', aw.award_date);
            formData.append('status', newStatus);
            formData.append('award_name', aw.award_name);
            formData.append('awarding_body', aw.awarding_body);
            formData.append('decision_number', aw.decision_number || '');
            formData.append('keep_old_image', 'true');
            
            try {
                await API.updateAward(state.currentUser.id, aw.id, formData);
                showToast(`Đã chuyển trạng thái khen thưởng sang "${newStatus}"`);
                await renderAwardsSection();
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
        
        // Edit button
        row.querySelector('.btn-edit-award').addEventListener('click', () => {
            state.isEditingAward = true;
            state.editingAwardId = aw.id;
            
            document.getElementById('modal-award-title').innerText = 'Chỉnh Sửa Thông Tin Khen Thưởng';
            document.getElementById('btn-submit-award').innerText = 'Cập nhật khen thưởng';
            
            document.getElementById('award-date-input').value = aw.award_date;
            document.getElementById('award-status').value = aw.status;
            document.getElementById('award-name-input').value = aw.award_name;
            document.getElementById('award-body-input').value = aw.awarding_body;
            document.getElementById('award-decision-input').value = aw.decision_number || '';
            
            const previewContainer = document.getElementById('award-image-preview-container');
            const previewImg = document.getElementById('award-image-preview');
            if (aw.proof_image) {
                previewImg.src = aw.proof_image;
                previewContainer.style.display = 'block';
            } else {
                previewImg.src = '';
                previewContainer.style.display = 'none';
            }
            
            document.getElementById('award-proof').value = '';
            
            showModal('modal-add-award');
        });
        
        // Delete button
        row.querySelector('.btn-delete-award').addEventListener('click', async () => {
            if (confirm(`Bạn có chắc chắn muốn xóa thông tin khen thưởng "${aw.award_name}"?`)) {
                try {
                    await API.deleteAward(state.currentUser.id, aw.id);
                    showToast(`Đã xóa khen thưởng "${aw.award_name}"`);
                    await renderAwardsSection();
                } catch (error) {
                    showToast(error.message, 'error');
                }
            }
        });
        
        tbody.appendChild(row);
    });
}
