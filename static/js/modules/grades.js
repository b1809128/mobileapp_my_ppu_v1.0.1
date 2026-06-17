/**
 * my_ppu - Grades Module
 * Quản lý điểm số cho Giảng viên (nhập điểm theo học kỳ, dạng accordion)
 */

document.addEventListener('DOMContentLoaded', () => {
    const btnOpenGradeModal = document.getElementById('btn-open-grade-modal');
    if (!btnOpenGradeModal) return;

    btnOpenGradeModal.addEventListener('click', async () => {
        showScreen('lecturer-grades-screen');
        await loadLecturerClassesForGrades();
    });

    const classSelect = document.getElementById('grade-class-select');
    const semesterSelect = document.getElementById('grade-semester-select');
    const btnLoadGrades = document.getElementById('btn-load-grades');
    const btnSaveGrades = document.getElementById('btn-save-grades');
    const accordionContainer = document.getElementById('grade-students-accordion-container');
    const globalSaveContainer = document.getElementById('grade-global-save-container');

    let expandedStudentId = null; // Track which student is expanded to keep it expanded on reload

    if (classSelect) {
        classSelect.addEventListener('change', (e) => {
            const className = e.target.value;
            if (semesterSelect) {
                semesterSelect.value = '';
                semesterSelect.disabled = !className;
            }
            if (btnLoadGrades) {
                btnLoadGrades.disabled = true;
            }
            if (globalSaveContainer) {
                globalSaveContainer.style.display = 'none';
            }
            expandedStudentId = null;
            
            // Reset accordion container
            if (accordionContainer) {
                accordionContainer.innerHTML = `
                    <div class="card" style="padding: 30px; text-align: center; color: var(--text-muted); border: 1px solid var(--gov-border); border-radius: 12px; background: white;">
                        Vui lòng chọn lớp và học kỳ ở trên, sau đó nhấn "Lấy Danh Sách" để hiển thị danh sách học viên.
                    </div>
                `;
            }
        });
    }

    if (semesterSelect) {
        semesterSelect.addEventListener('change', (e) => {
            if (btnLoadGrades) {
                btnLoadGrades.disabled = !e.target.value;
            }
        });
    }

    // Helper for Vietnamese initials
    function getInitials(name) {
        if (!name) return '?';
        const parts = name.trim().split(/\s+/);
        if (parts.length === 0) return '?';
        if (parts.length === 1) return parts[0].substring(0, 1).toUpperCase();
        const first = parts[parts.length - 2].substring(0, 1);
        const last = parts[parts.length - 1].substring(0, 1);
        return (first + last).toUpperCase();
    }

    // Dynamic graded count badge updater
    function updateGradedCount(accordionItem) {
        const inputs = accordionItem.querySelectorAll('.final-input');
        let count = 0;
        inputs.forEach(input => {
            if (input.value.trim() !== '') {
                count++;
            }
        });
        
        const countSpan = accordionItem.querySelector('.graded-count');
        if (countSpan) {
            countSpan.textContent = count;
        }

        const statusBadge = accordionItem.querySelector('.graded-status-badge');
        if (statusBadge) {
            if (count === inputs.length && inputs.length > 0) {
                statusBadge.style.background = 'var(--gov-green-soft)';
                statusBadge.style.color = 'var(--gov-green-dark)';
            } else if (count > 0) {
                statusBadge.style.background = '#fef3c7'; // Amber soft
                statusBadge.style.color = '#d97706'; // Amber dark
            } else {
                statusBadge.style.background = '#f1f5f9';
                statusBadge.style.color = 'var(--text-secondary)';
            }
        }
    }

    // Real-time calculated GPA updater (scale 10.0 and 4.0 weighted by credits)
    function updateSemesterGPA(accordionItem) {
        let totalCredits = 0;
        let sumGradeTen = 0;
        let sumGradeFour = 0;
        
        const rows = accordionItem.querySelectorAll('.course-grade-row');
        rows.forEach(row => {
            const creditsCell = row.querySelector('.course-credits-cell');
            if (!creditsCell) return;
            const credits = parseInt(creditsCell.textContent.trim()) || 0;
            const input = row.querySelector('.final-input');
            if (!input) return;
            const val = parseFloat(input.value.trim());
            
            if (!isNaN(val) && val >= 0 && val <= 10) {
                totalCredits += credits;
                sumGradeTen += val * credits;
                
                // Quy đổi sang hệ 4 khớp với db.py
                let gradeFour = 0.0;
                if (val >= 9.0) gradeFour = 4.0;
                else if (val >= 8.5) gradeFour = 3.5;
                else if (val >= 7.0) gradeFour = 3.0;
                else if (val >= 6.5) gradeFour = 2.5;
                else if (val >= 5.5) gradeFour = 2.0;
                else if (val >= 5.0) gradeFour = 1.5;
                else if (val >= 4.0) gradeFour = 1.0;
                else gradeFour = 0.0;
                
                sumGradeFour += gradeFour * credits;
            }
        });
        
        const gpaTenCell = accordionItem.querySelector('.gpa-ten-cell');
        const gpaFourCell = accordionItem.querySelector('.gpa-four-cell span');
        
        if (totalCredits > 0) {
            const gpaTen = (sumGradeTen / totalCredits).toFixed(2);
            const gpaFour = (sumGradeFour / totalCredits).toFixed(2);
            
            if (gpaTenCell) gpaTenCell.textContent = gpaTen;
            if (gpaFourCell) {
                gpaFourCell.textContent = gpaFour;
                const gpaVal = parseFloat(gpaFour);
                if (gpaVal >= 3.6) {
                    gpaFourCell.style.background = '#10b981'; // Xuất sắc (Green)
                } else if (gpaVal >= 3.2) {
                    gpaFourCell.style.background = '#3b82f6'; // Giỏi (Blue)
                } else if (gpaVal >= 2.5) {
                    gpaFourCell.style.background = '#f59e0b'; // Khá (Yellow)
                } else if (gpaVal >= 2.0) {
                    gpaFourCell.style.background = '#f97316'; // Trung bình (Orange)
                } else {
                    gpaFourCell.style.background = '#ef4444'; // Yếu/Kém (Red)
                }
            }
        } else {
            if (gpaTenCell) gpaTenCell.textContent = '-';
            if (gpaFourCell) {
                gpaFourCell.textContent = '-';
                gpaFourCell.style.background = '#64748b';
            }
        }
    }

    if (btnLoadGrades) {
        btnLoadGrades.addEventListener('click', async () => {
            const className = classSelect.value;
            const semester = semesterSelect.value;
            if (!className || !semester) return;

            if (accordionContainer) {
                accordionContainer.innerHTML = `
                    <div class="card" style="padding: 30px; text-align: center; border: 1px solid var(--gov-border); border-radius: 12px; background: white;">
                        Đang tải danh sách điểm...
                    </div>
                `;
            }
            if (globalSaveContainer) {
                globalSaveContainer.style.display = 'none';
            }

            try {
                const res = await fetch(`/api/lecturer/classes/${encodeURIComponent(className)}/semesters/${encodeURIComponent(semester)}/grades`);
                if (!res.ok) throw new Error(await res.text());
                
                const data = await res.json();
                const courses = data.courses || [];
                const students = data.students || [];

                if (courses.length === 0) {
                    if (accordionContainer) {
                        accordionContainer.innerHTML = `
                            <div class="card" style="padding: 30px; text-align: center; color: var(--text-muted); border: 1px solid var(--gov-border); border-radius: 12px; background: white;">
                                Không có học phần nào được cấu hình cho học kỳ này.
                            </div>
                        `;
                    }
                    return;
                }

                if (students.length === 0) {
                    if (accordionContainer) {
                        accordionContainer.innerHTML = `
                            <div class="card" style="padding: 30px; text-align: center; color: var(--text-muted); border: 1px solid var(--gov-border); border-radius: 12px; background: white;">
                                Lớp này chưa có sinh viên nào.
                            </div>
                        `;
                    }
                    return;
                }

                if (accordionContainer) {
                    accordionContainer.innerHTML = '';
                    
                    students.forEach((s, sIdx) => {
                        const isExpanded = s.student_id === expandedStudentId;
                        
                        const accordionItem = document.createElement('div');
                        accordionItem.className = `student-accordion-item card ${isExpanded ? 'active' : ''}`;
                        accordionItem.style.border = '1px solid var(--gov-border)';
                        accordionItem.style.borderRadius = '12px';
                        accordionItem.style.overflow = 'hidden';
                        accordionItem.style.background = 'white';
                        accordionItem.style.marginBottom = '15px';
                        
                        // Build course grade cards
                        let courseRowsHTML = '<div class="grade-cards-list" style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 15px;">';
                        courses.forEach(c => {
                            const courseGrade = s.grades[c.course_code] || {};
                            const userCourseId = courseGrade.user_course_id;
                            const finalGrade = (courseGrade.final_grade !== null && courseGrade.final_grade !== undefined) ? courseGrade.final_grade : '';
                            const gradeLetter = courseGrade.grade_letter || '';
                            
                            courseRowsHTML += `
                                <div class="course-grade-card course-grade-row card" style="padding: 12px; border: 1px solid var(--gov-border); border-radius: 8px; background: #fafafa; display: flex; flex-direction: column; gap: 8px; margin: 0;">
                                    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                                        <div style="font-weight: 700; color: var(--gov-ink); font-size: 13.5px;">${c.course_name}</div>
                                        <span class="letter-badge" style="font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 6px; background: ${getGradeColor(gradeLetter)}; color: white; min-width: 28px; display: inline-block; text-align: center;">
                                            ${gradeLetter || '-'}
                                        </span>
                                    </div>
                                    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--text-secondary);">
                                        <div>Mã HP: <span class="font-monospace">${c.course_code}</span></div>
                                        <div>Tín chỉ: <span class="course-credits-cell font-weight-bold" style="color: var(--gov-green-dark);">${c.credits}</span></div>
                                    </div>
                                    <div style="display: flex; align-items: center; gap: 10px; border-top: 1px solid var(--gov-border); padding-top: 8px; margin-top: 4px;">
                                        <span style="font-size: 12px; font-weight: 600;">Điểm tổng kết:</span>
                                        <input type="number" 
                                               class="form-control grade-input final-input" 
                                               data-user-course-id="${userCourseId}" 
                                               min="0" max="10" step="0.1" 
                                               value="${finalGrade}" 
                                               style="width: 75px; text-align: center; padding: 4px; font-weight: 700; margin: 0;"
                                        >
                                    </div>
                                </div>
                            `;
                        });
                        courseRowsHTML += '</div>';

                        // Append GPA Summary bar
                        courseRowsHTML += `
                            <div class="gpa-summary-bar card" style="background: #f8fafc; border: 1px solid var(--gov-border); padding: 12px; margin-bottom: 15px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
                                <span style="font-weight: 700; color: var(--gov-ink); font-size: 13px;">GPA HỌC KỲ:</span>
                                <div style="display: flex; gap: 10px; align-items: center;">
                                    <span class="gpa-ten-cell" style="font-weight: 800; color: var(--gov-ink); font-size: 14px;">-</span>
                                    <span class="gpa-four-cell">
                                        <span class="badge" style="font-size: 12px; font-weight: 800; padding: 4px 8px; border-radius: 6px; background: #64748b; color: white; min-width: 32px; display: inline-block; text-align: center;">-</span>
                                    </span>
                                </div>
                            </div>
                        `;
 
                        accordionItem.innerHTML = `
                            <!-- Accordion Header -->
                            <div class="student-accordion-header" style="display: flex; align-items: center; justify-content: space-between; padding: 15px 20px; cursor: pointer; background: #f8fafc; user-select: none;">
                                <div style="display: flex; align-items: center; gap: 15px;">
                                    <div class="student-avatar" style="width: 40px; height: 40px; border-radius: 50%; background: var(--gov-green-soft); color: var(--gov-green-dark); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 15px;">
                                        ${getInitials(s.student_name)}
                                    </div>
                                    <div>
                                        <div style="font-weight: 700; font-size: 15px; color: var(--gov-ink);">${s.student_name}</div>
                                        <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">MSSV: ${s.student_id}</div>
                                    </div>
                                </div>
                                
                                <div style="display: flex; align-items: center; gap: 15px;">
                                    <span class="graded-status-badge status-badge" style="font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 20px; background: #f1f5f9; color: var(--text-secondary);">
                                        Đã nhập: <span class="graded-count">0</span>/${courses.length} môn
                                    </span>
                                    <svg class="accordion-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="transition: transform 0.2s ease; color: var(--text-muted); ${isExpanded ? 'transform: rotate(180deg);' : ''}">
                                        <polyline points="6 9 12 15 18 9"></polyline>
                                    </svg>
                                </div>
                            </div>
                            
                            <!-- Accordion Body -->
                            <div class="student-accordion-body" style="display: ${isExpanded ? 'block' : 'none'}; border-top: 1px solid var(--gov-border); padding: 15px; background: white;">
                                ${courseRowsHTML}
                                
                                <div style="display: flex; justify-content: flex-end; gap: 10px;">
                                    <button class="btn btn-secondary btn-save-student-grades" data-student-id="${s.student_id}" style="padding: 8px 16px; font-size: 13px; font-weight: 600; border-radius: 8px; display: flex; align-items: center; gap: 6px;">
                                        💾 Lưu điểm học viên này
                                    </button>
                                </div>
                            </div>
                        `;
                        accordionContainer.appendChild(accordionItem);

                        // Initialize count & GPA
                        updateGradedCount(accordionItem);
                        updateSemesterGPA(accordionItem);

                        // Attach accordion header toggle click event
                        const header = accordionItem.querySelector('.student-accordion-header');
                        const body = accordionItem.querySelector('.student-accordion-body');
                        const arrow = accordionItem.querySelector('.accordion-arrow');
                        
                        header.addEventListener('click', () => {
                            const isNowExpanded = accordionItem.classList.contains('active');
                            if (isNowExpanded) {
                                accordionItem.classList.remove('active');
                                body.style.display = 'none';
                                arrow.style.transform = '';
                                if (expandedStudentId === s.student_id) {
                                    expandedStudentId = null;
                                }
                            } else {
                                accordionItem.classList.add('active');
                                body.style.display = 'block';
                                arrow.style.transform = 'rotate(180deg)';
                                expandedStudentId = s.student_id;
                            }
                        });

                        // Attach real-time input listeners to input fields
                        accordionItem.querySelectorAll('.final-input').forEach(input => {
                            input.addEventListener('input', (e) => {
                                const val = parseFloat(e.target.value);
                                const badge = e.target.closest('tr').querySelector('.letter-badge');
                                if (!isNaN(val) && val >= 0 && val <= 10) {
                                    let letter = '-';
                                    if (val >= 9.0) letter = 'A';
                                    else if (val >= 8.5) letter = 'B+';
                                    else if (val >= 7.0) letter = 'B';
                                    else if (val >= 6.5) letter = 'C+';
                                    else if (val >= 5.5) letter = 'C';
                                    else if (val >= 5.0) letter = 'D+';
                                    else if (val >= 4.0) letter = 'D';
                                    else letter = 'F';
                                    badge.textContent = letter;
                                    badge.style.background = getGradeColor(letter);
                                } else {
                                    badge.textContent = '-';
                                    badge.style.background = '#cbd5e1';
                                }
                                updateGradedCount(accordionItem);
                                updateSemesterGPA(accordionItem);
                            });
                        });

                        // Attach single student save event listener
                        const btnSaveStudent = accordionItem.querySelector('.btn-save-student-grades');
                        btnSaveStudent.addEventListener('click', async (e) => {
                            e.stopPropagation(); // Prevent accordion header toggle if event bubbles (not applicable here, but safe)
                            await saveStudentGrades(accordionItem, s.student_id);
                        });
                    });
                }

                if (globalSaveContainer) {
                    globalSaveContainer.style.display = 'block';
                }
            } catch (err) {
                if (accordionContainer) {
                    accordionContainer.innerHTML = `<div class="card text-danger text-center" style="padding: 30px;">Lỗi: ${err.message}</div>`;
                }
            }
        });
    }

    // Function to save grades for a single student
    async function saveStudentGrades(accordionItem, studentId) {
        const inputs = accordionItem.querySelectorAll('.final-input');
        const updates = [];
        let hasError = false;

        inputs.forEach(input => {
            const userCourseId = input.getAttribute('data-user-course-id');
            if (!userCourseId || userCourseId === 'null' || userCourseId === 'undefined') return;
            
            const val = input.value.trim();
            let floatVal = null;
            
            if (val !== '') {
                floatVal = parseFloat(val);
                if (isNaN(floatVal) || floatVal < 0 || floatVal > 10) {
                    hasError = true;
                }
            }

            updates.push({
                user_course_id: userCourseId,
                final_grade: floatVal
            });
        });

        if (hasError) {
            showToast('Điểm số phải từ 0 đến 10', 'error');
            return;
        }

        const btn = accordionItem.querySelector('.btn-save-student-grades');
        const origText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '⌛ Đang lưu...';

        try {
            const res = await fetch('/api/lecturer/grades', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ grades: updates })
            });

            if (!res.ok) throw new Error(await res.text());

            showToast('Lưu điểm thành công!');
            expandedStudentId = studentId; // Ensure we keep this student expanded after reload
            btnLoadGrades.click();
        } catch (err) {
            showToast('Lỗi: ' + err.message, 'error');
            btn.disabled = false;
            btn.innerHTML = origText;
        }
    }

    if (btnSaveGrades) {
        btnSaveGrades.addEventListener('click', async () => {
            const inputs = accordionContainer.querySelectorAll('.final-input');
            const updates = [];
            let hasError = false;

            inputs.forEach(input => {
                const userCourseId = input.getAttribute('data-user-course-id');
                if (!userCourseId || userCourseId === 'null' || userCourseId === 'undefined') return;
                
                const val = input.value.trim();
                let floatVal = null;
                
                if (val !== '') {
                    floatVal = parseFloat(val);
                    if (isNaN(floatVal) || floatVal < 0 || floatVal > 10) {
                        hasError = true;
                    }
                }

                updates.push({
                    user_course_id: userCourseId,
                    final_grade: floatVal
                });
            });

            if (hasError) {
                showToast('Điểm số phải từ 0 đến 10', 'error');
                return;
            }

            btnSaveGrades.disabled = true;
            btnSaveGrades.textContent = 'Đang lưu...';

            try {
                const res = await fetch('/api/lecturer/grades', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ grades: updates })
                });

                if (!res.ok) throw new Error(await res.text());

                showToast('Lưu toàn bộ điểm thành công!');
                btnLoadGrades.click();
            } catch (err) {
                showToast('Lỗi lưu điểm: ' + err.message, 'error');
            } finally {
                btnSaveGrades.disabled = false;
                btnSaveGrades.textContent = 'Lưu Tất Cả Điểm';
            }
        });
    }
});

function getGradeColor(letter) {
    if (!letter) return '#cbd5e1';
    if (letter.startsWith('A')) return '#10b981'; // Green
    if (letter.startsWith('B')) return '#3b82f6'; // Blue
    if (letter.startsWith('C')) return '#f59e0b'; // Yellow
    if (letter.startsWith('D')) return '#f97316'; // Orange
    if (letter === 'F') return '#ef4444'; // Red
    return '#cbd5e1';
}

async function loadLecturerClassesForGrades() {
    const classSelect = document.getElementById('grade-class-select');
    if (!classSelect) return;
    
    try {
        const res = await fetch('/api/lecturer/classes');
        const classes = await res.json();
        
        classSelect.innerHTML = '<option value="">-- Chọn Lớp --</option>';
        classes.forEach(c => {
            const option = document.createElement('option');
            option.value = c;
            option.textContent = c;
            classSelect.appendChild(option);
        });
    } catch (err) {
        console.error('Error loading lecturer homeroom classes:', err);
    }
}

