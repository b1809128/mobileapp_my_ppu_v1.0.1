/**
 * my_ppu - Exams Module
 * Quản lý lịch thi (Admin & Student)
 */

let examDataCache = [];

async function loadAdminExams() {
    try {
        const exams = await API.getExams();
        examDataCache = exams;
        renderAdminExams(exams);
    } catch (error) {
        showToast('Lỗi khi tải lịch thi: ' + error.message, 'error');
    }
}

function renderAdminExams(exams) {
    const tbody = document.getElementById('tbody-admin-exams');
    if (!tbody) return;
    
    if (exams.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center">Chưa có dữ liệu lịch thi. Hãy nhập từ Excel.</td></tr>';
        return;
    }
    
    tbody.innerHTML = '';
    exams.forEach(e => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="text-center">${e.row_index}</td>
            <td><strong>${e.class_name}</strong><br><small style="color: var(--text-secondary)">SL: ${e.students_count}</small></td>
            <td>${e.course_name}</td>
            <td class="text-center"><span class="status-badge exam-date-badge">${e.exam_date}</span></td>
            <td class="text-center">${e.exam_session}</td>
            <td class="text-center">${e.exam_time}</td>
            <td class="text-center">${e.location}</td>
            <td style="text-align: center;">
                <div style="display: inline-flex; gap: 4px; align-items: center;">
                    <button class="btn-action-edit" onclick="editExamRow(${e.row_index})" title="Sửa">Sửa</button>
                    <button class="btn-action-delete" onclick="deleteExamRow(${e.row_index})" title="Xóa">Xóa</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function editExamRow(rowIndex) {
    const exam = examDataCache.find(e => e.row_index === rowIndex);
    if (!exam) return;
    
    const newDate = prompt(`Nhập ngày thi mới cho môn ${exam.course_name} (Lớp ${exam.class_name}):`, exam.exam_date);
    if (newDate === null) return;
    
    const newSession = prompt(`Nhập buổi thi mới (Sáng/Chiều):`, exam.exam_session);
    if (newSession === null) return;
    
    const newTime = prompt(`Nhập ca thi / phòng thi mới:`, exam.exam_time);
    if (newTime === null) return;
    
    const newLocation = prompt(`Nhập cơ sở thi mới:`, exam.location);
    if (newLocation === null) return;

    API.updateExam(rowIndex, {
        exam_date: newDate,
        exam_session: newSession,
        exam_time: newTime,
        location: newLocation
    }).then(() => {
        showToast('Cập nhật lịch thi thành công!');
        loadAdminExams();
    }).catch(err => {
        showToast(err.message, 'error');
    });
}

function deleteExamRow(rowIndex) {
    if (confirm('Bạn có chắc chắn muốn xoá dòng lịch thi này khỏi file Excel?')) {
        API.deleteExam(rowIndex).then(() => {
            showToast('Đã xoá lịch thi');
            loadAdminExams();
        }).catch(err => showToast(err.message, 'error'));
    }
}

// Student View Screen
async function openStudentExams() {
    showScreen('exam-schedule-screen');
    const tbody = document.getElementById('student-exams-cards');
    if (tbody) tbody.innerHTML = '<div class="empty-state">Đang tải lịch thi...</div>';
    
    try {
        const exams = await API.getExams();
        examDataCache = exams;
        
        // Populate class select dropdown dynamically
        const classSelect = document.getElementById('student-exam-class-select');
        if (classSelect) {
            const uniqueClasses = [...new Set(exams.map(e => e.class_name))].filter(Boolean).sort();
            classSelect.innerHTML = '<option value="ALL">-- Tất Cả Lớp --</option>';
            uniqueClasses.forEach(cls => {
                const opt = document.createElement('option');
                opt.value = cls;
                opt.textContent = cls;
                classSelect.appendChild(opt);
            });
            
            // Auto-select student's class name
            if (state.currentUser && state.currentUser.class_name) {
                const studentClass = state.currentUser.class_name.split(',')[0].trim();
                const matched = uniqueClasses.find(c => c.toLowerCase().replace(/[\s-]/g, '').includes(studentClass.toLowerCase().replace(/[\s-]/g, '')));
                if (matched) {
                    classSelect.value = matched;
                }
            }
        }
        
        renderStudentExams();
    } catch (error) {
        if (tbody) tbody.innerHTML = `<div class="empty-state text-danger">${error.message}</div>`;
    }
}
 
function renderStudentExams() {
    const tbody = document.getElementById('student-exams-cards');
    const classSelect = document.getElementById('student-exam-class-select');
    if (!tbody || !classSelect) return;
    
    const selectedClass = classSelect.value;
    let filtered = examDataCache;
    
    if (selectedClass !== 'ALL') {
        const cleanSelected = selectedClass.toLowerCase().replace(/[\s-]/g, '');
        filtered = examDataCache.filter(e => {
            const cleanClassName = e.class_name.toLowerCase().replace(/[\s-]/g, '');
            return cleanClassName === cleanSelected;
        });
    }
    
    if (filtered.length === 0) {
        tbody.innerHTML = '<div class="empty-state">Không tìm thấy lịch thi nào phù hợp.</div>';
        return;
    }
    
    tbody.innerHTML = '';
    filtered.forEach(e => {
        const card = document.createElement('div');
        card.className = 'course-card exam-card card';
        card.innerHTML = `
            <div class="card-header">
                <span class="semester-tag">${e.exam_date}</span>
                <span class="course-code-tag">${e.course_code || '--'}</span>
            </div>
            <div class="course-name-title">${e.course_name}</div>
            <div class="card-details-grid">
                <div class="detail-item">
                    <span class="detail-label">Lớp</span>
                    <span class="detail-val font-weight-bold" style="color: var(--gov-green-dark);">${e.class_name}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Buổi thi</span>
                    <span class="detail-val">${e.exam_session}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Ca / Phòng</span>
                    <span class="detail-val font-weight-bold" style="color: var(--text-primary);">${e.exam_time}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Cơ sở</span>
                    <span class="detail-val">${e.location}</span>
                </div>
                ${e.notes ? `
                    <div class="detail-item full-width">
                        <span class="detail-label">Ghi chú</span>
                        <span class="detail-val" style="font-style: italic; font-size: 12px; color: var(--text-secondary);">${e.notes}</span>
                    </div>
                ` : ''}
            </div>
        `;
        tbody.appendChild(card);
    });
}

// Setup Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // Admin upload
    const uploadInput = document.getElementById('exam-upload-file');
    if (uploadInput) {
        uploadInput.addEventListener('change', async (e) => {
            if (e.target.files.length > 0) {
                try {
                    await API.uploadExams(e.target.files[0]);
                    showToast('Đã tải lên dữ liệu lịch thi mới');
                    loadAdminExams();
                } catch (error) {
                    showToast(error.message, 'error');
                }
                e.target.value = ''; // reset
            }
        });
    }
    
    // Admin search
    const searchInput = document.getElementById('exam-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const val = e.target.value.toLowerCase();
            const filtered = examDataCache.filter(ex => 
                ex.class_name.toLowerCase().includes(val) ||
                ex.course_name.toLowerCase().includes(val) ||
                ex.exam_date.toLowerCase().includes(val)
            );
            renderAdminExams(filtered);
        });
    }
    
    // Admin manual add row (simple prompt)
    const btnAdd = document.getElementById('btn-add-exam-row');
    if (btnAdd) {
        btnAdd.addEventListener('click', () => {
            const className = prompt('Nhập tên lớp học:');
            if (!className) return;
            const courseName = prompt('Nhập tên học phần:');
            if (!courseName) return;
            const examDate = prompt('Nhập ngày thi (VD: 15/06/2026):');
            if (!examDate) return;
            
            API.addExam({
                class_name: className,
                course_name: courseName,
                exam_date: examDate,
                exam_session: 'Sáng'
            }).then(() => {
                showToast('Đã thêm lịch thi');
                loadAdminExams();
            }).catch(err => showToast(err.message, 'error'));
        });
    }
    
    // Student Hub Card click
    const cardExams = document.getElementById('hub-card-exams');
    if (cardExams) {
        cardExams.addEventListener('click', openStudentExams);
    }
    
    // Student filter dropdown select
    const studentSelect = document.getElementById('student-exam-class-select');
    if (studentSelect) {
        studentSelect.addEventListener('change', renderStudentExams);
    }
});
