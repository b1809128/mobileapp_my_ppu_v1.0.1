/**
 * my_ppu - Learning & GPA Module
 * Quản lý học phần, kết quả học tập và giả lập GPA
 */

function setupLearningEventListeners() {
    // Thêm học phần tùy chọn
    const btnShowAddCourse = document.getElementById('plan-btn-show-add-course');
    if (btnShowAddCourse) {
        btnShowAddCourse.addEventListener('click', () => {
            state.isEditingCourse = false;
            state.editingCourseCode = null;
            
            document.getElementById('custom-course-code').disabled = false;
            document.getElementById('form-add-course').reset();
            document.getElementById('modal-course-title').innerText = 'Thêm Học Phần Tự Chọn / Tùy Chỉnh';
            document.getElementById('btn-submit-course').innerText = 'Thêm học phần';
            
            // Hide grades section and reset its inputs
            document.getElementById('custom-course-grades-section').style.display = 'none';
            
            showModal('modal-add-course');
        });
    }

    // Lắng nghe sự kiện thay đổi trạng thái học tập trong modal để ẩn/hiển thị mục nhập điểm số
    document.getElementById('custom-course-status').addEventListener('change', (e) => {
        const gradesSection = document.getElementById('custom-course-grades-section');
        if (e.target.value === 'Đã hoàn thành') {
            gradesSection.style.display = 'flex';
        } else {
            gradesSection.style.display = 'none';
        }
    });

    document.getElementById('form-add-course').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.currentUser) return;

        const code = document.getElementById('custom-course-code').value.trim();
        const name = document.getElementById('custom-course-name').value.trim();
        const credits = parseInt(document.getElementById('custom-course-credits').value);
        const hours = parseInt(document.getElementById('custom-course-hours').value) || 0;
        const dept = document.getElementById('custom-course-dept').value.trim() || 'Tự chọn';
        const semester = document.getElementById('custom-course-semester').value;
        const status = document.getElementById('custom-course-status').value;
        
        // Điểm số
        const midtermVal = document.getElementById('custom-course-midterm').value;
        const examVal = document.getElementById('custom-course-exam').value;
        const finalVal = document.getElementById('custom-course-final').value;
        
        const midterm_grade = midtermVal !== "" ? parseFloat(midtermVal) : null;
        const exam_grade = examVal !== "" ? parseFloat(examVal) : null;
        const final_grade = finalVal !== "" ? parseFloat(finalVal) : null;

        const coursePayload = {
            course_name: name,
            credits,
            hours,
            department: dept,
            semester,
            status,
            midterm_grade,
            exam_grade,
            final_grade
        };

        try {
            if (state.isEditingCourse) {
                await API.updateCourse(state.currentUser.id, state.editingCourseCode, coursePayload);
                showToast(`Cập nhật học phần "${name}" thành công!`);
            } else {
                coursePayload.course_code = code;
                await API.addCustomCourse(state.currentUser.id, coursePayload);
                showToast(`Thêm học phần "${name}" thành công!`);
            }
            closeAllModals();
            document.getElementById('form-add-course').reset();
            document.getElementById('custom-course-code').disabled = false;
            await refreshCourseData();
        } catch (error) {
            showToast(error.message, 'error');
        }
    });

    // --- Bộ lọc và Tìm kiếm cho Kế hoạch học tập (Plan) ---
    document.getElementById('plan-search-input').addEventListener('input', (e) => {
        state.planSearchQuery = e.target.value.toLowerCase();
        renderStudyPlanTable();
    });

    document.getElementById('plan-filter-status').addEventListener('change', (e) => {
        state.planStatusFilter = e.target.value;
        renderStudyPlanTable();
    });

    document.getElementById('plan-filter-department').addEventListener('change', (e) => {
        state.planDepartmentFilter = e.target.value;
        renderStudyPlanTable();
    });

    document.getElementById('plan-semester-tabs-container').addEventListener('click', (e) => {
        if (e.target.classList.contains('tab-btn')) {
            document.querySelectorAll('#plan-semester-tabs-container .tab-btn').forEach(btn => btn.classList.remove('active'));
            e.target.classList.add('active');
            state.activePlanSemester = e.target.dataset.semester;
            renderStudyPlanTable();
        }
    });

    // --- Bộ lọc và Tìm kiếm cho Kết quả học tập (Results) ---
    document.getElementById('results-search-input').addEventListener('input', (e) => {
        state.resultsSearchQuery = e.target.value.toLowerCase();
        renderStudyResultsTable();
    });

    document.getElementById('results-filter-department').addEventListener('change', (e) => {
        state.resultsDepartmentFilter = e.target.value;
        renderStudyResultsTable();
    });

    document.getElementById('results-semester-tabs-container').addEventListener('click', (e) => {
        if (e.target.classList.contains('tab-btn')) {
            document.querySelectorAll('#results-semester-tabs-container .tab-btn').forEach(btn => btn.classList.remove('active'));
            e.target.classList.add('active');
            state.activeResultsSemester = e.target.dataset.semester;
            renderStudyResultsTable();
        }
    });

    // Giả lập GPA mục tiêu
    document.getElementById('results-target-gpa-slider').addEventListener('input', (e) => {
        document.getElementById('results-target-gpa-input').value = e.target.value;
        calculateTargetSimulator();
    });

    document.getElementById('results-target-gpa-input').addEventListener('input', (e) => {
        let val = parseFloat(e.target.value);
        if (val >= 2.0 && val <= 4.0) {
            document.getElementById('results-target-gpa-slider').value = val;
            calculateTargetSimulator();
        }
    });

    // Xuất Excel kết quả học tập
    const btnExportResults = document.getElementById('btn-export-results');
    if (btnExportResults) {
        btnExportResults.addEventListener('click', () => {
            if (!state.currentUser) return;
            const semesterFilter = state.resultsFilterSemester || 'ALL';
            const url = `/api/users/${state.currentUser.id}/export_excel?semester=${encodeURIComponent(semesterFilter)}`;
            window.open(url, '_blank');
        });
    }

    // Chỉnh sửa hồ sơ cá nhân qua hub chính của học viên
    const btnEditStudentProfileHub = document.getElementById('btn-edit-student-profile-hub');
    if (btnEditStudentProfileHub) {
        btnEditStudentProfileHub.addEventListener('click', () => {
            const btnPersonalProfile = document.getElementById('btn-personal-profile');
            if (btnPersonalProfile) {
                btnPersonalProfile.click();
            }
        });
    }

    // Nút làm mới dữ liệu Kế hoạch học tập
    const btnPlanRefresh = document.getElementById('plan-btn-refresh');
    if (btnPlanRefresh) {
        btnPlanRefresh.addEventListener('click', async () => {
            try {
                btnPlanRefresh.disabled = true;
                const originalText = btnPlanRefresh.innerHTML;
                btnPlanRefresh.innerHTML = 'Đang làm mới...';
                await refreshCourseData();
                showToast('Đã làm mới dữ liệu học tập!');
                btnPlanRefresh.innerHTML = originalText;
            } catch (err) {
                showToast('Lỗi khi làm mới dữ liệu.', 'error');
            } finally {
                btnPlanRefresh.disabled = false;
            }
        });
    }

    // Nút làm mới dữ liệu Kết quả học tập
    const btnResultsRefresh = document.getElementById('results-btn-refresh');
    if (btnResultsRefresh) {
        btnResultsRefresh.addEventListener('click', async () => {
            try {
                btnResultsRefresh.disabled = true;
                const originalText = btnResultsRefresh.innerHTML;
                btnResultsRefresh.innerHTML = 'Đang làm mới...';
                await refreshCourseData();
                showToast('Đã làm mới dữ liệu học tập!');
                btnResultsRefresh.innerHTML = originalText;
            } catch (err) {
                showToast('Lỗi khi làm mới dữ liệu.', 'error');
            } finally {
                btnResultsRefresh.disabled = false;
            }
        });
    }
}

function populateDepartmentFilters() {
    populatePlanDepartmentFilter();
    populateResultsDepartmentFilter();
}

function populatePlanDepartmentFilter() {
    const filterSelect = document.getElementById('plan-filter-department');
    if (!filterSelect) return;
    const depts = [...new Set(state.courses.map(c => c.department))].sort();
    filterSelect.innerHTML = '<option value="ALL">Tất cả bộ môn</option>';
    depts.forEach(dept => {
        const opt = document.createElement('option');
        opt.value = dept;
        opt.innerText = dept;
        filterSelect.appendChild(opt);
    });
}

function populateResultsDepartmentFilter() {
    const filterSelect = document.getElementById('results-filter-department');
    if (!filterSelect) return;
    const completedCourses = state.courses.filter(c => c.status === 'Đã hoàn thành');
    const depts = [...new Set(completedCourses.map(c => c.department))].sort();
    
    filterSelect.innerHTML = '<option value="ALL">Tất cả bộ môn</option>';
    depts.forEach(dept => {
        const opt = document.createElement('option');
        opt.value = dept;
        opt.innerText = dept;
        filterSelect.appendChild(opt);
    });
}

// --- CẬP NHẬT TOÀN BỘ GIAO DIỆN ---
function refreshUI() {
    populateDepartmentFilters();
    renderStudyPlanTable();
    renderStudyResultsTable();
    updatePlanStatsSummary();
    updateResultsStatsSummary();
    calculateTargetSimulator();
    renderQuickHub();
    updateHomeroomTeacherPanel();
}

function updateHomeroomTeacherPanel() {
    const panel = document.getElementById('personal-teacher-panel') || document.getElementById('homeroom-teacher-panel');
    if (!panel) return;
    
    // Luôn hiển thị panel nếu có thông tin học viên đăng nhập
    if (state.currentUser) {
        panel.style.display = 'block';
        
        // 1. Cập nhật thông tin học viên
        const s = state.currentUser;
        const studentNameEl = document.getElementById('plan-student-name');
        if (studentNameEl) studentNameEl.innerText = s.name || '--';
        
        const studentIdEl = document.getElementById('plan-student-id');
        if (studentIdEl) studentIdEl.innerText = s.student_id || '--';
        
        const studentClassEl = document.getElementById('plan-student-class');
        if (studentClassEl) studentClassEl.innerText = s.class_name || 'Chưa phân lớp';
        
        const studentRankEl = document.getElementById('plan-student-rank');
        if (studentRankEl) studentRankEl.innerText = s.rank || '--';
        
        const studentPosEl = document.getElementById('plan-student-position');
        if (studentPosEl) studentPosEl.innerText = s.position || '--';
        
        const studentEmailEl = document.getElementById('plan-student-email');
        if (studentEmailEl) studentEmailEl.innerText = s.email || '--';
        
        const studentPhoneEl = document.getElementById('plan-student-phone');
        if (studentPhoneEl) studentPhoneEl.innerText = s.phone || '--';
        
        const studentAvatarEl = document.getElementById('plan-student-avatar');
        if (studentAvatarEl) {
            const nameParts = (s.name || 'HV').trim().split(' ');
            const avatarChar = nameParts.length > 0 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'HV';
            studentAvatarEl.innerText = avatarChar;
        }

        // 2. Cập nhật thông tin Giáo viên chủ nhiệm
        const teacherColumn = document.getElementById('plan-teacher-column');
        const teacherEmpty = document.getElementById('plan-teacher-empty');
        
        if (state.homeroom_teacher) {
            if (teacherColumn) teacherColumn.style.display = 'block';
            if (teacherEmpty) teacherEmpty.style.display = 'none';
            
            const t = state.homeroom_teacher;
            
            const teacherNameEl = document.getElementById('plan-teacher-name');
            if (teacherNameEl) teacherNameEl.innerText = t.name || '--';
            
            const teacherIdEl = document.getElementById('plan-teacher-id');
            if (teacherIdEl) teacherIdEl.innerText = t.student_id || '--';
            
            const teacherAvatarEl = document.getElementById('plan-teacher-avatar');
            if (teacherAvatarEl) {
                const nameParts = (t.name || 'GV').trim().split(' ');
                const avatarChar = nameParts.length > 0 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : 'GV';
                teacherAvatarEl.innerText = avatarChar;
            }
            
            const teacherRankEl = document.getElementById('plan-teacher-rank');
            if (teacherRankEl) teacherRankEl.innerText = t.rank || '--';
            
            const teacherPosEl = document.getElementById('plan-teacher-position');
            if (teacherPosEl) teacherPosEl.innerText = t.position || '--';
            
            const teacherEmailEl = document.getElementById('plan-teacher-email');
            if (teacherEmailEl) teacherEmailEl.innerText = t.email || '--';
            
            const teacherPhoneEl = document.getElementById('plan-teacher-phone');
            if (teacherPhoneEl) teacherPhoneEl.innerText = t.phone || '--';
        } else {
            if (teacherColumn) teacherColumn.style.display = 'none';
            if (teacherEmpty) teacherEmpty.style.display = 'flex';
        }
    } else {
        panel.style.display = 'none';
    }
}

// --- CẬP NHẬT CÁC CHỈ SỐ THỐNG KÊ KẾ HOẠCH HỌC TẬP ---
function updatePlanStatsSummary() {
    const completedCourses = state.courses.filter(c => c.status === 'Đã hoàn thành');
    const completedCredits = completedCourses.reduce((sum, c) => sum + c.credits, 0);
    const totalCredits = state.courses.reduce((sum, c) => sum + c.credits, 0);
    const progressPercent = totalCredits > 0 ? Math.round((completedCredits / totalCredits) * 100) : 0;
    
    const elCompletedCredits = document.getElementById('plan-completed-credits');
    if (elCompletedCredits) elCompletedCredits.innerText = completedCredits;
    
    const elLearnedPercentage = document.getElementById('plan-learned-percentage');
    if (elLearnedPercentage) elLearnedPercentage.innerText = `${progressPercent}%`;
    
    const completedHours = completedCourses.reduce((sum, c) => sum + c.hours, 0);
    const totalHours = state.courses.reduce((sum, c) => sum + c.hours, 0);
    const elTotalHours = document.getElementById('plan-total-hours');
    if (elTotalHours) elTotalHours.innerText = `${completedHours}/${totalHours}`;
    
    const progressBar = document.getElementById('plan-credits-progress-bar');
    if (progressBar) {
        progressBar.style.width = `${progressPercent}%`;
    }
    
    renderPlanSemesterSummary();
}

// --- RENDER KẾ HOẠCH TỪNG HỌC KỲ ---
function renderPlanSemesterSummary() {
    const container = document.getElementById('plan-semester-summary-rows');
    if (!container) return;
    
    container.innerHTML = '';
    const semKeys = ['I', 'II', 'III', 'IV', 'Tốt nghiệp'];
    
    semKeys.forEach((sem) => {
        const semCourses = state.courses.filter(c => c.semester === sem);
        const semTotalCredits = semCourses.reduce((sum, c) => sum + c.credits, 0);
        
        const semCompletedCourses = semCourses.filter(c => c.status === 'Đã hoàn thành');
        const semCompletedCredits = semCompletedCourses.reduce((sum, c) => sum + c.credits, 0);
        
        const row = document.createElement('div');
        row.className = 'sem-row';
        row.style.gridTemplateColumns = '1.2fr 2.5fr 1.3fr';
        
        const timeline = SEMESTER_TIMELINES[sem] || '';
        
        row.innerHTML = `
            <span class="col-sem">Kỳ ${sem}</span>
            <span class="col-time">${timeline}</span>
            <span class="col-credits text-center font-monospace" style="color: var(--gov-green-dark); font-weight: 700;">${semCompletedCredits}/${semTotalCredits} TC</span>
        `;
        
        container.appendChild(row);
    });
}

// --- CẬP NHẬT CÁC CHỈ SỐ THỐNG KÊ KẾT QUẢ HỌC TẬP ---
function updateResultsStatsSummary() {
    const completedCourses = state.courses.filter(c => c.status === 'Đã hoàn thành');
    
    let totalGradeFourPoints = 0;
    let totalGradeTenPoints = 0;
    let gradedCreditsCount = 0;
    
    completedCourses.forEach(c => {
        if (c.grade_four !== null && c.final_grade !== null) {
            totalGradeFourPoints += (c.grade_four * c.credits);
            totalGradeTenPoints += (c.final_grade * c.credits);
            gradedCreditsCount += c.credits;
        }
    });
    
    const gpaFour = gradedCreditsCount > 0 ? (totalGradeFourPoints / gradedCreditsCount) : 0;
    const gpaTen = gradedCreditsCount > 0 ? (totalGradeTenPoints / gradedCreditsCount) : 0;
    
    const elGpaFour = document.getElementById('results-gpa-four');
    if (elGpaFour) elGpaFour.innerText = gpaFour.toFixed(2);
    
    const elGpaTen = document.getElementById('results-gpa-ten');
    if (elGpaTen) elGpaTen.innerText = gpaTen.toFixed(2);
    
    const standingBadge = document.getElementById('results-academic-standing');
    if (standingBadge) {
        standingBadge.className = 'academic-standing-badge';
        
        if (gradedCreditsCount === 0) {
            standingBadge.innerText = 'Chưa tích lũy điểm';
        } else if (gpaFour >= 3.6) {
            standingBadge.innerText = 'Xếp loại: Xuất Sắc';
            standingBadge.classList.add('xuat-sac');
        } else if (gpaFour >= 3.2) {
            standingBadge.innerText = 'Xếp loại: Giỏi';
            standingBadge.classList.add('gioi');
        } else if (gpaFour >= 2.5) {
            standingBadge.innerText = 'Xếp loại: Khá';
            standingBadge.classList.add('kha');
        } else if (gpaFour >= 2.0) {
            standingBadge.innerText = 'Xếp loại: Trung Bình';
            standingBadge.classList.add('trung-binh');
        } else {
            standingBadge.innerText = 'Xếp loại: Yếu / Kém';
            standingBadge.classList.add('yeu');
        }
    }
    
    renderResultsSemesterSummary();
}

// --- RENDER THỐNG KÊ ĐIỂM TỪNG HỌC KỲ ---
function renderResultsSemesterSummary() {
    const container = document.getElementById('results-semester-summary-rows');
    if (!container) return;
    
    container.innerHTML = '';
    const semKeys = ['I', 'II', 'III', 'IV', 'Tốt nghiệp'];
    
    semKeys.forEach((sem, idx) => {
        const semCourses = state.courses.filter(c => c.semester === sem);
        const semTotalCredits = semCourses.reduce((sum, c) => sum + c.credits, 0);
        
        const semCompletedCourses = semCourses.filter(c => c.status === 'Đã hoàn thành');
        const semCompletedCredits = semCompletedCourses.reduce((sum, c) => sum + c.credits, 0);
        
        // Tính GPA Học Kỳ
        let semGradeFourPoints = 0;
        let semGradedCredits = 0;
        semCompletedCourses.forEach(c => {
            if (c.grade_four !== null) {
                semGradeFourPoints += (c.grade_four * c.credits);
                semGradedCredits += c.credits;
            }
        });
        const semGpa = semGradedCredits > 0 ? (semGradeFourPoints / semGradedCredits) : null;
        
        // Tính GPA Tích Lũy tính đến học kỳ này
        const activeSemestersUpToNow = semKeys.slice(0, idx + 1);
        const cumCourses = state.courses.filter(c => activeSemestersUpToNow.includes(c.semester));
        const cumCompletedCourses = cumCourses.filter(c => c.status === 'Đã hoàn thành');
        
        let cumGradeFourPoints = 0;
        let cumGradedCredits = 0;
        cumCompletedCourses.forEach(c => {
            if (c.grade_four !== null) {
                cumGradeFourPoints += (c.grade_four * c.credits);
                cumGradedCredits += c.credits;
            }
        });
        const cumGpa = cumGradedCredits > 0 ? (cumGradeFourPoints / cumGradedCredits) : null;
        
        const row = document.createElement('div');
        row.className = 'sem-row';
        row.style.gridTemplateColumns = '1.5fr 1fr 1fr 1fr';
        
        const gpaText = semGpa !== null ? semGpa.toFixed(2) : '--';
        const cumGpaText = cumGpa !== null ? cumGpa.toFixed(2) : '--';
        
        row.innerHTML = `
            <span class="col-sem">Kỳ ${sem}</span>
            <span class="col-gpa text-center font-monospace" style="color: var(--gov-ink);">${gpaText}</span>
            <span class="col-cgpa text-center font-monospace" style="color: var(--gov-green-dark);">${cumGpaText}</span>
            <span class="col-credits text-center font-monospace">${semCompletedCredits}/${semTotalCredits} TC</span>
        `;
        
        container.appendChild(row);
    });
}

// --- MÔ PHỎNG GPA MỤC TIÊU ---
function calculateTargetSimulator() {
    const inputEl = document.getElementById('results-target-gpa-input');
    if (!inputEl) return;
    
    const targetGpa = parseFloat(inputEl.value);
    const completedCourses = state.courses.filter(c => c.status === 'Đã hoàn thành');
    
    const completedCredits = completedCourses.reduce((sum, c) => sum + c.credits, 0);
    const totalCredits = state.courses.reduce((sum, c) => sum + c.credits, 0);
    const remainingCredits = totalCredits - completedCredits;
    
    const outputContainer = document.getElementById('results-simulator-output');
    if (!outputContainer) return;
    
    if (totalCredits === 0) {
        outputContainer.innerHTML = 'Hệ thống chưa tải danh sách môn học.';
        return;
    }
    
    if (remainingCredits === 0) {
        outputContainer.innerHTML = '<strong>Bạn đã hoàn thành khóa học!</strong> Điểm GPA thực tế đã đạt là kết quả cuối cùng.';
        return;
    }
    
    let currentTotalPoints = 0;
    completedCourses.forEach(c => {
        if (c.grade_four !== null) {
            currentTotalPoints += (c.grade_four * c.credits);
        }
    });
    
    const requiredTotalPoints = (targetGpa * totalCredits) - currentTotalPoints;
    const requiredAverageGpa = requiredTotalPoints / remainingCredits;
    
    if (requiredAverageGpa > 4.0) {
        outputContainer.innerHTML = `
            <span style="color: var(--accent-red); font-weight: 600;">Mục tiêu bất khả thi!</span> 
            Bạn cần đạt điểm trung bình các môn còn lại là <strong>${requiredAverageGpa.toFixed(2)} GPA</strong> (vượt quá 4.0).
        `;
    } else if (requiredAverageGpa <= 0) {
        outputContainer.innerHTML = `
            <span style="color: var(--accent-green); font-weight: 600;">Mục tiêu cực kỳ an toàn!</span>
            Bạn chỉ cần đạt điểm trung bình tối thiểu là <strong>0.00 GPA</strong> cho <strong>${remainingCredits} TC</strong> còn lại.
        `;
    } else {
        let estimatedTenScale = '';
        if (requiredAverageGpa >= 3.6) estimatedTenScale = '9.0 - 10.0 (Điểm A)';
        else if (requiredAverageGpa >= 3.0) estimatedTenScale = '7.5 - 8.9 (Điểm B/B+)';
        else if (requiredAverageGpa >= 2.0) estimatedTenScale = '5.5 - 7.4 (Điểm C/C+)';
        else if (requiredAverageGpa >= 1.0) estimatedTenScale = '4.0 - 5.4 (Điểm D/D+)';
        else estimatedTenScale = 'Trên trung bình';

        outputContainer.innerHTML = `
            Để đạt mục tiêu <strong>${targetGpa.toFixed(2)} GPA</strong> khi ra trường: Bạn cần đạt trung bình tối thiểu 
            <strong>${requiredAverageGpa.toFixed(2)} GPA</strong> (tương đương học lực hệ 10 khoảng <strong>${estimatedTenScale}</strong>) cho 
            <strong>${remainingCredits} tín chỉ</strong> còn lại.
        `;
    }
}

// --- RENDER BẢNG KẾ HOẠCH HỌC TẬP ---
function renderStudyPlanTable() {
    const tbody = document.getElementById('plan-course-cards-container');
    if (!tbody) return;
    
    // Cập nhật chế độ xem / chỉnh sửa cho các tiêu đề và nút
    const addCourseBtn = document.getElementById('plan-btn-show-add-course');
    const importBtn = document.getElementById('btn-import-plan');
    if (addCourseBtn) addCourseBtn.style.display = state.activeProfileMode === 'view' ? 'none' : '';
    if (importBtn) importBtn.style.display = state.activeProfileMode === 'view' ? 'none' : '';
    
    const filteredCourses = state.courses.filter(course => {
        // 1. Lọc học kỳ
        if (state.activePlanSemester !== 'ALL' && course.semester !== state.activePlanSemester) {
            return false;
        }
        // 2. Lọc trạng thái
        if (state.planStatusFilter !== 'ALL' && course.status !== state.planStatusFilter) {
            return false;
        }
        // 3. Lọc bộ môn
        if (state.planDepartmentFilter !== 'ALL' && course.department !== state.planDepartmentFilter) {
            return false;
        }
        // 4. Lọc tìm kiếm
        if (state.planSearchQuery) {
            const nameMatch = course.course_name.toLowerCase().includes(state.planSearchQuery);
            const codeMatch = course.course_code.toLowerCase().includes(state.planSearchQuery);
            if (!nameMatch && !codeMatch) return false;
        }
        
        return true;
    });

    // Cập nhật thống kê bộ môn lọc
    const deptStatsContainer = document.getElementById('plan-dept-stats-container');
    if (deptStatsContainer) {
        if (state.planDepartmentFilter !== 'ALL') {
            const deptCourses = state.courses.filter(c => c.department === state.planDepartmentFilter);
            const totalCount = deptCourses.length;
            const totalCredits = deptCourses.reduce((sum, c) => sum + c.credits, 0);
            const completedCount = deptCourses.filter(c => c.status === 'Đã hoàn thành').length;
            
            document.getElementById('plan-dept-stats-count').innerText = totalCount;
            document.getElementById('plan-dept-stats-credits').innerText = totalCredits;
            document.getElementById('plan-dept-stats-completed').innerText = completedCount;
            deptStatsContainer.style.display = 'inline-flex';
        } else {
            deptStatsContainer.style.display = 'none';
        }
    }

    if (filteredCourses.length === 0) {
        tbody.innerHTML = `
            <div class="empty-state">
                Không tìm thấy môn học nào khớp với bộ lọc.
            </div>
        `;
        return;
    }

    tbody.innerHTML = '';
    
    const showSemesterSubtotals = (state.activePlanSemester === 'ALL' && state.planDepartmentFilter === 'ALL' && !state.planSearchQuery && state.planStatusFilter === 'ALL');

    const renderPlanCard = (c) => {
        const card = document.createElement('div');
        card.className = 'course-card card';
        card.dataset.code = c.course_code;
        
        let deptClass = 'dept-other';
        const deptUpper = (c.department || '').toUpperCase();
        if (deptUpper.includes('LLCT')) deptClass = 'dept-llct';
        else if (deptUpper.includes('CSVT')) deptClass = 'dept-csvt';
        else if (deptUpper.includes('LUẬT')) deptClass = 'dept-luat';
        else if (deptUpper.includes('NVCB')) deptClass = 'dept-nvcb';
        else if (deptUpper.includes('NN-TH') || deptUpper.includes('NGOẠI NGỮ') || deptUpper.includes('TIN HỌC')) deptClass = 'dept-nnth';
        else if (deptUpper.includes('KTHS') || deptUpper.includes('KỸ THUẬT HÌNH SỰ')) deptClass = 'dept-kths';
        else if (deptUpper.includes('TSNV') || deptUpper.includes('TRINH SÁT') || deptUpper.includes('HS/KT/MT')) deptClass = 'dept-tsnv';
        else if (deptUpper.includes('CSGT') || deptUpper.includes('GIAO THÔNG')) deptClass = 'dept-csgt';
        else if (deptUpper.includes('THAHS') || deptUpper.includes('THI HÀNH ÁN')) deptClass = 'dept-thahs';
        else if (deptUpper.includes('QLHC') || deptUpper.includes('QUẢN LÝ HÀNH CHÍNH')) deptClass = 'dept-qlhc';
        else if (deptUpper.includes('ĐT') || deptUpper.includes('ĐIỀU TRA')) deptClass = 'dept-dths';

        const isView = state.activeProfileMode === 'view';

        card.innerHTML = `
            <div class="card-header">
                <span class="semester-tag">Học kỳ ${c.semester}</span>
                <span class="course-code-tag">${c.course_code}</span>
            </div>
            <div class="course-name-title">${c.course_name}</div>
            <div class="card-details-grid">
                <div class="detail-item">
                    <span class="detail-label">Tín chỉ</span>
                    <span class="detail-val font-weight-bold" style="color: var(--gov-green-dark);">${c.credits} TC</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Số tiết</span>
                    <span class="detail-val">${c.hours || '--'}</span>
                </div>
                <div class="detail-item full-width">
                    <span class="detail-label">Bộ môn</span>
                    <span class="dept-tag ${deptClass}">${c.department}</span>
                </div>
            </div>
            <div class="card-actions">
                <div class="status-select-wrapper">
                    <select class="select-course-status ${c.status === 'Đã hoàn thành' ? 'completed' : ''}">
                        <option value="Chưa học" ${c.status === 'Chưa học' ? 'selected' : ''}>Chưa học</option>
                        <option value="Đang học" ${c.status === 'Đang học' ? 'selected' : ''}>Đang học</option>
                        <option value="Đã hoàn thành" ${c.status === 'Đã hoàn thành' ? 'selected' : ''}>Đã hoàn thành</option>
                    </select>
                </div>
                <div class="edit-buttons-group" style="${isView ? 'display: none;' : ''}">
                    <button class="btn-circle btn-edit-course" title="Sửa học phần">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    ${c.is_custom === 1 ? `
                        <button class="btn-circle btn-delete-custom-course text-danger" title="Xóa học phần tự chọn">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    ` : ''}
                </div>
            </div>
        `;

        const statusSelect = card.querySelector('.select-course-status');
        if (statusSelect) {
            statusSelect.disabled = isView;
            statusSelect.addEventListener('change', async (e) => {
                const newStatus = e.target.value;
                if (newStatus === 'Đã hoàn thành') {
                    statusSelect.classList.add('completed');
                } else {
                    statusSelect.classList.remove('completed');
                }
                try {
                    await API.updateCourse(state.currentUser.id, c.course_code, { status: newStatus });
                    showToast(`Đã chuyển môn "${c.course_name}" sang trạng thái "${newStatus}"`);
                    await refreshCourseData();
                } catch (error) {
                    showToast(error.message, 'error');
                }
            });
        }

        const editBtn = card.querySelector('.btn-edit-course');
        if (editBtn) {
            editBtn.addEventListener('click', () => {
                state.isEditingCourse = true;
                state.editingCourseCode = c.course_code;
                
                document.getElementById('custom-course-code').value = c.course_code;
                document.getElementById('custom-course-code').disabled = true;
                document.getElementById('custom-course-name').value = c.course_name;
                document.getElementById('custom-course-credits').value = c.credits;
                document.getElementById('custom-course-hours').value = c.hours || 0;
                document.getElementById('custom-course-dept').value = c.department;
                document.getElementById('custom-course-semester').value = c.semester;
                
                const statusSelectModal = document.getElementById('custom-course-status');
                statusSelectModal.value = c.status || 'Chưa học';
                
                document.getElementById('custom-course-midterm').value = c.midterm_grade !== null ? c.midterm_grade : '';
                document.getElementById('custom-course-exam').value = c.exam_grade !== null ? c.exam_grade : '';
                document.getElementById('custom-course-final').value = c.final_grade !== null ? c.final_grade : '';
                
                const gradesSection = document.getElementById('custom-course-grades-section');
                if (c.status === 'Đã hoàn thành') {
                    gradesSection.style.display = 'flex';
                } else {
                    gradesSection.style.display = 'none';
                }
                
                document.getElementById('modal-course-title').innerText = c.is_custom === 1 ? 'Chỉnh Sửa Học Phần Tự Chọn' : 'Chỉnh Sửa Học Phần Mặc Định';
                document.getElementById('btn-submit-course').innerText = 'Cập nhật học phần';
                
                showModal('modal-add-course');
            });
        }

        const deleteBtn = card.querySelector('.btn-delete-custom-course');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', async () => {
                if (confirm(`Bạn có thực sự muốn xóa môn tự chọn "${c.course_name}" khỏi danh sách học tập?`)) {
                    try {
                        await API.deleteCustomCourse(state.currentUser.id, c.course_code);
                        showToast(`Đã xóa môn "${c.course_name}"`);
                        await refreshCourseData();
                    } catch (error) {
                        showToast(error.message, 'error');
                    }
                }
            });
        }

        return card;
    };

    if (showSemesterSubtotals) {
        // Group by semester
        const semestersMap = {};
        filteredCourses.forEach(c => {
            if (!semestersMap[c.semester]) {
                semestersMap[c.semester] = {
                    credits: 0,
                    hours: 0,
                    courses: []
                };
            }
            semestersMap[c.semester].credits += c.credits;
            semestersMap[c.semester].hours += c.hours || 0;
            semestersMap[c.semester].courses.push(c);
        });

        Object.keys(semestersMap).forEach(sem => {
            const group = semestersMap[sem];
            
            const sec = document.createElement('div');
            sec.className = 'semester-group-section';
            
            sec.innerHTML = `
                <div class="semester-group-header">
                    <span class="title">Học kỳ ${sem}</span>
                    <span class="stats">Tổng cộng: ${group.credits} TC | ${group.hours} Tiết</span>
                </div>
                <div class="card-grid"></div>
            `;
            
            const grid = sec.querySelector('.card-grid');
            group.courses.forEach(c => {
                grid.appendChild(renderPlanCard(c));
            });
            
            tbody.appendChild(sec);
        });
    } else {
        const grid = document.createElement('div');
        grid.className = 'card-grid';
        filteredCourses.forEach(c => {
            grid.appendChild(renderPlanCard(c));
        });
        tbody.appendChild(grid);
    }

    const grandCredits = filteredCourses.reduce((sum, c) => sum + c.credits, 0);
    const grandHours = filteredCourses.reduce((sum, c) => sum + (c.hours || 0), 0);
    
    let totalRowTitle = 'Tổng cộng';
    if (state.planDepartmentFilter !== 'ALL') {
        totalRowTitle = `Tổng cộng Bộ môn ${state.planDepartmentFilter}`;
    } else if (state.activePlanSemester !== 'ALL') {
        totalRowTitle = `Tổng cộng Học kỳ ${state.activePlanSemester}`;
    } else if (state.planSearchQuery || state.planStatusFilter !== 'ALL') {
        totalRowTitle = 'Tổng cộng danh sách lọc';
    } else {
        totalRowTitle = 'Tổng cộng toàn khóa';
    }

    const summaryBlock = document.createElement('div');
    summaryBlock.className = 'grand-summary-card card';
    summaryBlock.innerHTML = `
        <div class="summary-title">${totalRowTitle}</div>
        <div class="summary-details">
            <div>Tổng tín chỉ: <strong>${grandCredits} TC</strong></div>
            <div>Tổng số tiết: <strong>${grandHours} tiết</strong></div>
        </div>
    `;
    tbody.appendChild(summaryBlock);
}

// --- RENDER BẢNG KẾT QUẢ HỌC TẬP ---
function renderStudyResultsTable() {
    const tbody = document.getElementById('results-course-cards-container');
    if (!tbody) return;
    
    // Cập nhật chế độ xem / chỉnh sửa cho các tiêu đề và nút
    const importBtn = document.getElementById('btn-import-results');
    if (importBtn) importBtn.style.display = state.activeProfileMode === 'view' ? 'none' : '';

    // Chỉ lấy môn đã hoàn thành
    const completedCourses = state.courses.filter(c => c.status === 'Đã hoàn thành');
    
    const filteredCourses = completedCourses.filter(course => {
        // 1. Lọc học kỳ
        if (state.activeResultsSemester !== 'ALL' && course.semester !== state.activeResultsSemester) {
            return false;
        }
        // 2. Lọc bộ môn
        if (state.resultsDepartmentFilter !== 'ALL' && course.department !== state.resultsDepartmentFilter) {
            return false;
        }
        // 3. Lọc tìm kiếm
        if (state.resultsSearchQuery) {
            const nameMatch = course.course_name.toLowerCase().includes(state.resultsSearchQuery);
            const codeMatch = course.course_code.toLowerCase().includes(state.resultsSearchQuery);
            if (!nameMatch && !codeMatch) return false;
        }
        
        return true;
    });

    // Cập nhật thống kê bộ môn lọc
    const deptStatsContainer = document.getElementById('results-dept-stats-container');
    if (deptStatsContainer) {
        if (state.resultsDepartmentFilter !== 'ALL') {
            const deptCourses = completedCourses.filter(c => c.department === state.resultsDepartmentFilter);
            const totalCount = deptCourses.length;
            const totalCredits = deptCourses.reduce((sum, c) => sum + c.credits, 0);
            
            document.getElementById('results-dept-stats-count').innerText = totalCount;
            document.getElementById('results-dept-stats-credits').innerText = totalCredits;
            deptStatsContainer.style.display = 'inline-flex';
        } else {
            deptStatsContainer.style.display = 'none';
        }
    }

    if (filteredCourses.length === 0) {
        tbody.innerHTML = `
            <div class="empty-state">
                Không tìm thấy kết quả học tập nào khớp với bộ lọc.
            </div>
        `;
        return;
    }

    tbody.innerHTML = '';
    
    const showSemesterSubtotals = (state.activeResultsSemester === 'ALL' && state.resultsDepartmentFilter === 'ALL' && !state.resultsSearchQuery);

    const calculateWeightedAverage = (courses) => {
        let totalTenWeighted = 0;
        let totalFourWeighted = 0;
        let gradedCredits = 0;

        courses.forEach(c => {
            if (c.final_grade !== null && c.grade_four !== null) {
                totalTenWeighted += c.final_grade * c.credits;
                totalFourWeighted += c.grade_four * c.credits;
                gradedCredits += c.credits;
            }
        });

        if (gradedCredits === 0) return { avgTen: null, avgFour: null };
        return {
            avgTen: (totalTenWeighted / gradedCredits).toFixed(2),
            avgFour: (totalFourWeighted / gradedCredits).toFixed(2)
        };
    };

    const renderResultsCard = (c) => {
        const card = document.createElement('div');
        card.className = 'course-card results-card card';
        card.dataset.code = c.course_code;

        let deptClass = 'dept-other';
        const deptUpper = (c.department || '').toUpperCase();
        if (deptUpper.includes('LLCT')) deptClass = 'dept-llct';
        else if (deptUpper.includes('CSVT')) deptClass = 'dept-csvt';
        else if (deptUpper.includes('LUẬT')) deptClass = 'dept-luat';
        else if (deptUpper.includes('NVCB')) deptClass = 'dept-nvcb';
        else if (deptUpper.includes('NN-TH') || deptUpper.includes('NGOẠI NGỮ') || deptUpper.includes('TIN HỌC')) deptClass = 'dept-nnth';
        else if (deptUpper.includes('KTHS') || deptUpper.includes('KỸ THUẬT HÌNH SỰ')) deptClass = 'dept-kths';
        else if (deptUpper.includes('TSNV') || deptUpper.includes('TRINH SÁT') || deptUpper.includes('HS/KT/MT')) deptClass = 'dept-tsnv';
        else if (deptUpper.includes('CSGT') || deptUpper.includes('GIAO THÔNG')) deptClass = 'dept-csgt';
        else if (deptUpper.includes('THAHS') || deptUpper.includes('THI HÀNH ÁN')) deptClass = 'dept-thahs';
        else if (deptUpper.includes('QLHC') || deptUpper.includes('QUẢN LÝ HÀNH CHÍNH')) deptClass = 'dept-qlhc';
        else if (deptUpper.includes('ĐT') || deptUpper.includes('ĐIỀU TRA')) deptClass = 'dept-dths';

        let letterClass = '';
        if (c.grade_letter) {
            if (['A', 'B+'].includes(c.grade_letter)) letterClass = 'excellent';
            else if (['B', 'C+'].includes(c.grade_letter)) letterClass = 'good';
            else if (['C', 'D+', 'D'].includes(c.grade_letter)) letterClass = 'average';
            else if (c.grade_letter === 'F') letterClass = 'fail';
        }

        const isView = state.activeProfileMode === 'view';

        card.innerHTML = `
            <div class="card-header">
                <span class="semester-tag">Học kỳ ${c.semester}</span>
                <span class="course-code-tag">${c.course_code}</span>
            </div>
            <div class="course-name-title">${c.course_name}</div>
            <div class="card-details-grid">
                <div class="detail-item">
                    <span class="detail-label">Tín chỉ</span>
                    <span class="detail-val font-weight-bold" style="color: var(--gov-green-dark);">${c.credits} TC</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Số tiết</span>
                    <span class="detail-val">${c.hours || '--'}</span>
                </div>
                <div class="detail-item full-width">
                    <span class="detail-label">Bộ môn</span>
                    <span class="dept-tag ${deptClass}">${c.department}</span>
                </div>
            </div>
            <div class="card-grades-section">
                <div class="grade-input-group">
                    <span class="detail-label">Điểm tổng kết</span>
                    <input type="number" class="input-grade-final" min="0" max="10" step="0.1" value="${c.final_grade !== null ? c.final_grade.toFixed(1) : ''}" placeholder="-">
                </div>
                ${c.grade_letter ? `
                    <div class="grade-badge-group">
                        <span class="grade-result-letter ${letterClass}">${c.grade_letter}</span>
                        <span class="grade-result-four">GPA: ${c.grade_four.toFixed(1)}</span>
                    </div>
                ` : ''}
            </div>
            <div class="card-actions" style="margin-top: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; justify-content: flex-end; gap: 8px; ${isView ? 'display: none;' : ''}">
                <button class="btn-circle btn-edit-course" title="Sửa học phần">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                </button>
                ${c.is_custom === 1 ? `
                    <button class="btn-circle btn-delete-custom-course text-danger" title="Xóa học phần tự chọn">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                ` : ''}
            </div>
        `;

        const finalInput = card.querySelector('.input-grade-final');
        if (finalInput) {
            finalInput.disabled = isView;
            
            const saveGradesAction = async () => {
                const final_grade = finalInput.value;
                try {
                    await API.updateCourse(state.currentUser.id, c.course_code, {
                        status: 'Đã hoàn thành',
                        final_grade: final_grade !== "" ? final_grade : null
                    });
                    await refreshCourseData();
                } catch (error) {
                    showToast(error.message, 'error');
                }
            };
            
            finalInput.addEventListener('blur', saveGradesAction);
            finalInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    finalInput.blur();
                }
            });
        }

        const editBtn = card.querySelector('.btn-edit-course');
        if (editBtn) {
            editBtn.addEventListener('click', () => {
                state.isEditingCourse = true;
                state.editingCourseCode = c.course_code;
                
                document.getElementById('custom-course-code').value = c.course_code;
                document.getElementById('custom-course-code').disabled = true;
                document.getElementById('custom-course-name').value = c.course_name;
                document.getElementById('custom-course-credits').value = c.credits;
                document.getElementById('custom-course-hours').value = c.hours || 0;
                document.getElementById('custom-course-dept').value = c.department;
                document.getElementById('custom-course-semester').value = c.semester;
                
                const statusSelectModal = document.getElementById('custom-course-status');
                statusSelectModal.value = c.status || 'Chưa học';
                
                document.getElementById('custom-course-midterm').value = c.midterm_grade !== null ? c.midterm_grade : '';
                document.getElementById('custom-course-exam').value = c.exam_grade !== null ? c.exam_grade : '';
                document.getElementById('custom-course-final').value = c.final_grade !== null ? c.final_grade : '';
                
                const gradesSection = document.getElementById('custom-course-grades-section');
                if (c.status === 'Đã hoàn thành') {
                    gradesSection.style.display = 'flex';
                } else {
                    gradesSection.style.display = 'none';
                }
                
                document.getElementById('modal-course-title').innerText = c.is_custom === 1 ? 'Chỉnh Sửa Học Phần Tự Chọn' : 'Chỉnh Sửa Học Phần Mặc Định';
                document.getElementById('btn-submit-course').innerText = 'Cập nhật học phần';
                
                showModal('modal-add-course');
            });
        }

        const deleteBtn = card.querySelector('.btn-delete-custom-course');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', async () => {
                if (confirm(`Bạn có thực sự muốn xóa môn tự chọn "${c.course_name}" khỏi danh sách học tập?`)) {
                    try {
                        await API.deleteCustomCourse(state.currentUser.id, c.course_code);
                        showToast(`Đã xóa môn "${c.course_name}"`);
                        await refreshCourseData();
                    } catch (error) {
                        showToast(error.message, 'error');
                    }
                }
            });
        }

        return card;
    };

    if (showSemesterSubtotals) {
        // Group by semester
        const semestersMap = {};
        filteredCourses.forEach(c => {
            if (!semestersMap[c.semester]) {
                semestersMap[c.semester] = {
                    credits: 0,
                    hours: 0,
                    courses: []
                };
            }
            semestersMap[c.semester].credits += c.credits;
            semestersMap[c.semester].hours += c.hours || 0;
            semestersMap[c.semester].courses.push(c);
        });

        Object.keys(semestersMap).forEach(sem => {
            const group = semestersMap[sem];
            const { avgTen, avgFour } = calculateWeightedAverage(group.courses);
            
            const sec = document.createElement('div');
            sec.className = 'semester-group-section';
            
            let avgText = '';
            if (avgTen !== null && avgFour !== null) {
                avgText = `GPA Kỳ: ${avgTen} (Hệ 4.0: ${avgFour})`;
            }
            
            sec.innerHTML = `
                <div class="semester-group-header">
                    <span class="title">Học kỳ ${sem}</span>
                    <span class="stats">${group.credits} TC | ${group.hours} Tiết ${avgText ? `| ${avgText}` : ''}</span>
                </div>
                <div class="card-grid"></div>
            `;
            
            const grid = sec.querySelector('.card-grid');
            group.courses.forEach(c => {
                grid.appendChild(renderResultsCard(c));
            });
            
            tbody.appendChild(sec);
        });
    } else {
        const grid = document.createElement('div');
        grid.className = 'card-grid';
        filteredCourses.forEach(c => {
            grid.appendChild(renderResultsCard(c));
        });
        tbody.appendChild(grid);
    }

    const grandCredits = filteredCourses.reduce((sum, c) => sum + c.credits, 0);
    const grandHours = filteredCourses.reduce((sum, c) => sum + (c.hours || 0), 0);
    const { avgTen: grandAvgTen, avgFour: grandAvgFour } = calculateWeightedAverage(filteredCourses);
    
    let totalRowTitle = 'Tổng cộng';
    if (state.resultsDepartmentFilter !== 'ALL') {
        totalRowTitle = `Tổng cộng Bộ môn ${state.resultsDepartmentFilter}`;
    } else if (state.activeResultsSemester !== 'ALL') {
        totalRowTitle = `Tổng cộng Học kỳ ${state.activeResultsSemester}`;
    } else if (state.resultsSearchQuery) {
        totalRowTitle = 'Tổng cộng danh sách lọc';
    } else {
        totalRowTitle = 'Tổng cộng toàn khóa';
    }

    const summaryBlock = document.createElement('div');
    summaryBlock.className = 'grand-summary-card card';
    
    let avgText = '';
    if (grandAvgTen !== null && grandAvgFour !== null) {
        avgText = `GPA tích lũy: <strong>${grandAvgTen}</strong> (Hệ 4.0: <strong>${grandAvgFour}</strong>)`;
    }
    
    summaryBlock.innerHTML = `
        <div class="summary-title">${totalRowTitle}</div>
        <div class="summary-details">
            <div>Tổng tín chỉ: <strong>${grandCredits} TC</strong></div>
            <div>Tổng số tiết: <strong>${grandHours} tiết</strong></div>
            ${avgText ? `<div>${avgText}</div>` : ''}
        </div>
    `;
    tbody.appendChild(summaryBlock);
}
