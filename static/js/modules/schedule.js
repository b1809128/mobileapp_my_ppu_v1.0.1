/**
 * my_ppu - Schedule Module
 * Quản lý tra cứu, ghim và hiển thị thời khóa biểu từ Excel
 */

// --- INITIALIZE SCHEDULE ---
async function initScheduleScreen() {
    const container = document.getElementById('schedule-results-container');
    if (!container) return;

    if (!state.scheduleData) {
        container.innerHTML = `
            <div class="text-center" style="padding: 40px 0;">
                <div class="loading-spinner" style="margin: 0 auto 15px auto;"></div>
                <p style="color: var(--text-secondary);">Đang tải dữ liệu thời khóa biểu từ máy chủ...</p>
            </div>
        `;
        try {
            state.scheduleData = await API.getSchedule();
        } catch (error) {
            container.innerHTML = `
                <div class="empty-state" style="color: var(--accent-red);">
                    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom: 15px;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>
                    <p style="font-weight: 600;">Không thể tải thời khóa biểu</p>
                    <p style="font-size: 13px; color: var(--text-muted); margin-top: 5px;">${error.message || 'Lỗi kết nối máy chủ'}</p>
                </div>
            `;
            return;
        }
    }

    // Set initial class from pinned or state, or default to homeroom class for GVCN
    const user = state.sessionUser;
    const pinnedClass = localStorage.getItem('my_ppu_pinned_class') || '';
    state.pinnedScheduleClass = pinnedClass;
    
    // Cập nhật trạng thái nút ghim và phím tắt
    updatePinButtonState();
    renderPinnedClassShortcut();

    if (!state.selectedScheduleClass) {
        if (pinnedClass) {
            state.selectedScheduleClass = pinnedClass;
        } else if (user && user.role === 'lecturer' && !user.department && !!user.class_name) {
            // First time entry for GVCN, default to their homeroom class
            state.selectedScheduleClass = user.class_name.split(',')[0].trim();
        }
    }

    const searchEl = document.getElementById('schedule-class-search');
    if (searchEl) {
        searchEl.disabled = false;
        searchEl.style.background = '';
        searchEl.style.cursor = '';
        searchEl.title = '';
    }
    const pinBtn = document.getElementById('btn-pin-class');
    if (pinBtn) pinBtn.style.display = 'inline-block';
    
    const shortcutContainer = document.getElementById('schedule-pinned-shortcut-container');
    if (shortcutContainer) shortcutContainer.style.display = 'block';

    if (state.selectedScheduleClass) {
        if (searchEl) searchEl.value = state.selectedScheduleClass;
        
        const clearBtn = document.getElementById('btn-clear-class');
        if (clearBtn) clearBtn.style.display = 'block';
        
        if (state.scheduleData && state.scheduleData.events) {
            const weeks = calculateScheduleWeeks(state.scheduleData.events);
            state.activeScheduleWeek = getDefaultWeekIndex(weeks, state.selectedScheduleClass);
        }
    } else {
        const clearBtn = document.getElementById('btn-clear-class');
        if (clearBtn) clearBtn.style.display = 'none';
    }

    renderSchedule();
}

// --- RENDER PINNED CLASS SHORTCUT ---
function renderPinnedClassShortcut() {
    const container = document.getElementById('schedule-pinned-shortcut-container');
    if (!container) return;
    
    const pinned = state.pinnedScheduleClass;
    if (pinned) {
        container.innerHTML = `
            <div class="pinned-shortcut-chip" id="chip-pinned-class" data-class="${pinned}">
                <span>📌 Lớp ghim: <strong>${pinned}</strong></span>
            </div>
        `;
        const chip = document.getElementById('chip-pinned-class');
        if (chip) {
            chip.addEventListener('click', () => {
                selectClass(pinned);
            });
        }
    } else {
        container.innerHTML = '';
    }
}

// --- SELECT CLASS ---
function selectClass(className) {
    state.selectedScheduleClass = className;
    
    const searchInput = document.getElementById('schedule-class-search');
    if (searchInput) {
        searchInput.value = className;
    }
    
    const clearBtn = document.getElementById('btn-clear-class');
    if (clearBtn) {
        clearBtn.style.display = className ? 'block' : 'none';
    }
    
    if (state.scheduleData && state.scheduleData.events) {
        const weeks = calculateScheduleWeeks(state.scheduleData.events);
        state.activeScheduleWeek = getDefaultWeekIndex(weeks, className);
    } else {
        state.activeScheduleWeek = 0;
    }
    
    updatePinButtonState();
    renderSchedule();
}

// --- SHOW SUGGESTIONS ---
let activeSuggestionIndex = -1;
function showSuggestions(query = '') {
    const container = document.getElementById('schedule-class-suggestions');
    const clearBtn = document.getElementById('btn-clear-class');
    if (!container || !state.scheduleData || !state.scheduleData.classes) return;
    
    const q = query.trim().toLowerCase();
    const matches = state.scheduleData.classes.filter(cls => cls.toLowerCase().includes(q));
    
    if (clearBtn) {
        clearBtn.style.display = query ? 'block' : 'none';
    }
    
    if (matches.length === 0) {
        container.innerHTML = '<div style="padding: 10px 14px; font-size: 13px; color: var(--text-muted); font-style: italic;">Không tìm thấy lớp học</div>';
        container.style.display = 'block';
        activeSuggestionIndex = -1;
        return;
    }
    
    container.innerHTML = '';
    matches.forEach((cls, idx) => {
        const div = document.createElement('div');
        div.className = 'autocomplete-suggestion';
        div.dataset.class = cls;
        div.innerText = cls;
        div.addEventListener('click', () => {
            selectClass(cls);
            container.style.display = 'none';
        });
        container.appendChild(div);
    });
    
    container.style.display = 'block';
    activeSuggestionIndex = -1;
}

// --- UPDATE PIN BUTTON STATE ---
function updatePinButtonState() {
    const pinBtn = document.getElementById('btn-pin-class');
    const pinText = document.getElementById('pin-btn-text');
    if (!pinBtn || !pinText) return;

    const isCurrentPinned = state.selectedScheduleClass && state.selectedScheduleClass === state.pinnedScheduleClass;
    
    if (isCurrentPinned) {
        pinBtn.classList.remove('btn-secondary');
        pinBtn.classList.add('btn-primary');
        pinText.innerText = 'Đã ghim lớp';
        pinBtn.style.background = 'var(--gov-green)';
        pinBtn.style.borderColor = 'var(--gov-green)';
    } else {
        pinBtn.classList.remove('btn-primary');
        pinBtn.classList.add('btn-secondary');
        pinText.innerText = 'Ghim lớp';
        pinBtn.style.background = '';
        pinBtn.style.borderColor = '';
    }
}

// --- SETUP EVENT LISTENERS ---
function setupScheduleEventListeners() {
    const classSearch = document.getElementById('schedule-class-search');
    const suggestionsContainer = document.getElementById('schedule-class-suggestions');
    const clearBtn = document.getElementById('btn-clear-class');
    const pinBtn = document.getElementById('btn-pin-class');
    const keywordSearch = document.getElementById('schedule-keyword-search');
    const uploadBtn = document.getElementById('btn-upload-excel');
    const fileInput = document.getElementById('schedule-excel-file-input');
    const helpBtn = document.getElementById('btn-schedule-help');
    const closeGuideBtn = document.getElementById('btn-close-schedule-guide');
    const guideCard = document.getElementById('schedule-upload-guide');
    
    if (classSearch) {
        classSearch.addEventListener('focus', function() {
            showSuggestions(this.value);
        });
        
        classSearch.addEventListener('input', function() {
            showSuggestions(this.value);
        });
        
        classSearch.addEventListener('keydown', function(e) {
            const items = suggestionsContainer.querySelectorAll('.autocomplete-suggestion');
            if (suggestionsContainer.style.display === 'block' && items.length > 0) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    activeSuggestionIndex = (activeSuggestionIndex + 1) % items.length;
                    highlightSuggestion(items);
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    activeSuggestionIndex = (activeSuggestionIndex - 1 + items.length) % items.length;
                    highlightSuggestion(items);
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (activeSuggestionIndex >= 0 && activeSuggestionIndex < items.length) {
                        const cls = items[activeSuggestionIndex].dataset.class;
                        selectClass(cls);
                        suggestionsContainer.style.display = 'none';
                    } else {
                        const cls = items[0].dataset.class;
                        selectClass(cls);
                        suggestionsContainer.style.display = 'none';
                    }
                } else if (e.key === 'Escape') {
                    suggestionsContainer.style.display = 'none';
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const query = this.value.trim().toLowerCase();
                if (query && state.scheduleData && state.scheduleData.classes) {
                    const matchedClass = state.scheduleData.classes.find(cls => cls.toLowerCase().includes(query));
                    if (matchedClass) {
                        selectClass(matchedClass);
                    }
                }
            }
        });
    }
    
    function highlightSuggestion(items) {
        items.forEach((item, idx) => {
            if (idx === activeSuggestionIndex) {
                item.classList.add('active');
                item.scrollIntoView({ block: 'nearest' });
            } else {
                item.classList.remove('active');
            }
        });
    }
    
    // Close suggestions list when clicking outside
    document.addEventListener('click', function(e) {
        if (classSearch && !classSearch.contains(e.target) && suggestionsContainer && !suggestionsContainer.contains(e.target)) {
            suggestionsContainer.style.display = 'none';
        }
    });
    
    // Clear button click
    if (clearBtn) {
        clearBtn.addEventListener('click', function() {
            if (classSearch) {
                classSearch.value = '';
            }
            selectClass('');
            if (suggestionsContainer) {
                suggestionsContainer.style.display = 'none';
            }
        });
    }

    // Pin class button click
    if (pinBtn) {
        pinBtn.addEventListener('click', function() {
            if (!state.selectedScheduleClass) {
                showToast('Vui lòng chọn lớp học trước khi ghim.', 'warning');
                return;
            }

            const currentPinned = localStorage.getItem('my_ppu_pinned_class');
            if (currentPinned === state.selectedScheduleClass) {
                // Unpin
                localStorage.removeItem('my_ppu_pinned_class');
                state.pinnedScheduleClass = '';
                showToast('Đã bỏ ghim lớp học.');
            } else {
                // Pin
                localStorage.setItem('my_ppu_pinned_class', state.selectedScheduleClass);
                state.pinnedScheduleClass = state.selectedScheduleClass;
                showToast(`Đã ghim lớp học: ${state.selectedScheduleClass}`);
            }

            updatePinButtonState();
            renderPinnedClassShortcut();
            if (typeof renderQuickHub === 'function') {
                renderQuickHub();
            }
        });
    }

    // Excel upload handler
    if (uploadBtn && fileInput) {
        uploadBtn.addEventListener('click', () => {
            fileInput.click();
        });
        
        fileInput.addEventListener('change', async function() {
            const file = this.files[0];
            if (!file) return;
            
            if (confirm(`Bạn có thực sự muốn cập nhật thời khóa biểu bằng file "${file.name}"? File cũ trên hệ thống sẽ bị thay thế.`)) {
                showToast('Đang tải tệp Excel lên máy chủ...', 'info');
                try {
                    const res = await API.uploadSchedule(file);
                    showToast(res.message || 'Cập nhật thời khóa biểu thành công!');
                    
                    // Clear search input and selection
                    state.scheduleData = null; // force reload from API
                    state.selectedScheduleClass = '';
                    if (classSearch) classSearch.value = '';
                    if (clearBtn) clearBtn.style.display = 'none';
                    
                    // Reload screen
                    await initScheduleScreen();
                } catch (error) {
                    showToast(error.message || 'Lỗi khi cập nhật thời khóa biểu', 'error');
                }
            }
            
            this.value = '';
        });
    }

    // Excel upload guide help toggles
    if (helpBtn && guideCard) {
        helpBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            if (guideCard.style.display === 'none') {
                guideCard.style.display = 'block';
            } else {
                guideCard.style.display = 'none';
            }
        });
    }
    
    if (closeGuideBtn && guideCard) {
        closeGuideBtn.addEventListener('click', function() {
            guideCard.style.display = 'none';
        });
    }

    // Keyword event search filter
    if (keywordSearch) {
        keywordSearch.addEventListener('input', function() {
            state.scheduleKeywordQuery = this.value.trim().toLowerCase();
            renderSchedule(false); // don't recalculate weeks, just filter views
        });
    }

    // Session filter tabs (Morning/Afternoon/Evening)
    document.querySelectorAll('.session-filter-group .btn-tab').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.session-filter-group .btn-tab').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            state.scheduleSessionFilter = this.dataset.session;
            renderSchedule(false);
        });
    });
}

// --- CALCULATE WEEKS (GLOBAL) ---
function calculateScheduleWeeks(events) {
    if (!events || events.length === 0) return [];

    // Find unique Mondays across all events globally
    const mondaysMap = new Map();
    
    events.forEach(evt => {
        if (!evt.date) return;
        const monday = getMondayDate(evt.date);
        const mondayStr = formatDateString(monday);
        if (!mondaysMap.has(mondayStr)) {
            mondaysMap.set(mondayStr, monday);
        }
    });

    // Sort Mondays chronologically
    const sortedMondaysStr = Array.from(mondaysMap.keys()).sort();
    
    return sortedMondaysStr.map((monStr, idx) => {
        const monObj = mondaysMap.get(monStr);
        const sunObj = new Date(monObj);
        sunObj.setDate(sunObj.getDate() + 6);
        return {
            mondayStr: monStr,
            sundayStr: formatDateString(sunObj),
            label: `Tuần ${idx + 1} (${formatShortDate(monObj)} - ${formatShortDate(sunObj)})`
        };
    });
}

// --- GET DEFAULT WEEK INDEX ---
function getDefaultWeekIndex(weeks, className) {
    if (!weeks || weeks.length === 0) return 0;
    
    const todayStr = formatDateString(new Date());
    
    // 1. If today is in range, default to today's week
    const todayWeekIdx = weeks.findIndex(wk => todayStr >= wk.mondayStr && todayStr <= wk.sundayStr);
    if (todayWeekIdx !== -1) return todayWeekIdx;
    
    // 2. Otherwise, find the first week containing events for this class
    if (className && state.scheduleData && state.scheduleData.events) {
        const classEvents = state.scheduleData.events.filter(evt => evt.class_name === className);
        if (classEvents.length > 0) {
            const sortedDates = classEvents.map(e => e.date).sort();
            const firstDate = sortedDates[0];
            const firstEventWeekIdx = weeks.findIndex(wk => firstDate >= wk.mondayStr && firstDate <= wk.sundayStr);
            if (firstEventWeekIdx !== -1) return firstEventWeekIdx;
        }
    }
    
    // 3. Fallback to first week
    return 0;
}

// Helper date functions (timezone safe)
function parseLocalDate(dateStr) {
    const parts = dateStr.split('-');
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function getMondayDate(dateStr) {
    const d = parseLocalDate(dateStr);
    const day = d.getDay(); // 0 is Sunday, 1 is Monday...
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    return d;
}

function formatShortDate(dateObj) {
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}`;
}

function formatDateString(dateObj) {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

// --- RENDER TODAY BANNER ---
function renderTodayBanner(classEvents) {
    const banner = document.getElementById('schedule-today-banner');
    if (!banner) return;

    if (!state.selectedScheduleClass || classEvents.length === 0) {
        banner.style.display = 'none';
        return;
    }

    const todayStr = formatDateString(new Date());
    const todayEvents = classEvents.filter(evt => evt.date === todayStr);

    banner.style.display = 'block';
    
    if (todayEvents.length > 0) {
        let eventsHtml = '';
        todayEvents.forEach(evt => {
            const timeText = evt.session ? `${evt.session}` : 'Lịch học';
            const periodsText = evt.periods ? ` (${evt.periods} tiết)` : '';
            const subjectText = evt.subject ? `${evt.subject}` : 'Học phần';
            const lecturerText = evt.lecturer ? ` - GV: ${evt.lecturer}` : '';
            
            eventsHtml += `
                <div style="background: #ffffff; border: 1.5px solid #bbf7d0; border-radius: 8px; padding: 10px 14px; margin-top: 8px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.02); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;">
                    <div>
                        <span style="font-weight: 700; color: var(--gov-green-dark); font-size: 13px;">${timeText}${periodsText}</span>
                        <span style="margin: 0 8px; color: #cbd5e1;">|</span>
                        <strong style="color: var(--text-primary); font-size: 13.5px;">${subjectText}</strong>
                        ${evt.lecturer ? `<span style="font-size: 12.5px; color: var(--text-secondary); margin-left: 6px;">(${lecturerText})</span>` : ''}
                    </div>
                    ${evt.room ? `<span style="font-weight: 700; font-size: 12px; color: var(--gov-green-dark); background: var(--gov-green-soft); padding: 3px 8px; border-radius: 4px;">P. ${evt.room}</span>` : ''}
                </div>
            `;
        });

        banner.innerHTML = `
            <div class="card" style="background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 1px solid #bbf7d0; border-left: 5px solid var(--gov-green); padding: 16px 20px; border-radius: 12px; box-shadow: 0 4px 15px rgba(22, 163, 74, 0.05); animation: fadeIn 0.3s ease;">
                <div style="display: flex; align-items: flex-start; gap: 10px; flex-direction: column;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span style="font-size: 18px; line-height: 1;">🔔</span>
                        <h4 style="margin: 0; font-size: 14px; font-weight: 700; color: #166534; text-transform: uppercase; letter-spacing: 0.02em;">Lịch học hôm nay</h4>
                    </div>
                    <div style="width: 100%;">
                        ${eventsHtml}
                    </div>
                </div>
            </div>
        `;
    } else {
        banner.innerHTML = `
            <div class="card" style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border: 1px solid #e2e8f0; border-left: 5px solid #64748b; padding: 15px 20px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.02); animation: fadeIn 0.3s ease;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-size: 16px; line-height: 1;">🌴</span>
                    <span style="font-size: 13.5px; font-weight: 600; color: #475569;">Hôm nay bạn không có lịch học. Hãy tận hưởng ngày nghỉ ngơi!</span>
                </div>
            </div>
        `;
    }
}

// --- RENDER SCHEDULE ---
function renderSchedule(recalcWeeks = true) {
    const container = document.getElementById('schedule-results-container');
    if (!container) return;

    if (!state.selectedScheduleClass) {
        container.innerHTML = `
            <div class="empty-state">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--text-muted); margin-bottom: 15px;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                <p style="font-weight: 500; font-size: 15px; color: var(--text-secondary);">Vui lòng chọn lớp học để hiển thị thời khóa biểu.</p>
            </div>
        `;
        const tabsContainer = document.getElementById('schedule-week-tabs');
        if (tabsContainer) tabsContainer.innerHTML = '';
        renderTodayBanner([]);
        return;
    }

    // Filter events belonging to selected class
    const classEvents = state.scheduleData.events.filter(evt => evt.class_name === state.selectedScheduleClass);
    
    // Render today's banner
    renderTodayBanner(classEvents);

    if (classEvents.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p style="font-weight: 500; font-size: 15px; color: var(--accent-red);">Không có lịch học nào được tìm thấy cho lớp này.</p>
            </div>
        `;
        const tabsContainer = document.getElementById('schedule-week-tabs');
        if (tabsContainer) tabsContainer.innerHTML = '';
        return;
    }

    // Calculate weeks globally based on ALL events
    const weeks = calculateScheduleWeeks(state.scheduleData.events);
    
    // Render week tabs
    const tabsContainer = document.getElementById('schedule-week-tabs');
    if (recalcWeeks && tabsContainer) {
        tabsContainer.innerHTML = '';
        if (weeks.length === 0) {
            tabsContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 13px;">Không xác định được tuần học</span>';
        } else {
            weeks.forEach((wk, wIdx) => {
                const btn = document.createElement('button');
                btn.className = `btn btn-tab ${state.activeScheduleWeek === wIdx ? 'active' : ''}`;
                
                const weekName = `Tuần ${wIdx + 1}`;
                const dateRange = wk.label.substring(wk.label.indexOf('(') + 1, wk.label.length - 1);
                
                btn.innerHTML = `
                    <span class="week-label">${weekName}</span>
                    <span class="week-dates">${dateRange}</span>
                `;
                btn.addEventListener('click', () => {
                    tabsContainer.querySelectorAll('.btn-tab').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    state.activeScheduleWeek = wIdx;
                    renderSchedule(false);
                });
                tabsContainer.appendChild(btn);
            });
        }
    }

    // Filter events of current active week
    const currentWeek = weeks[state.activeScheduleWeek];
    let filteredEvents = classEvents;
    
    if (currentWeek) {
        filteredEvents = classEvents.filter(evt => evt.date >= currentWeek.mondayStr && evt.date <= currentWeek.sundayStr);
    }

    // Apply Session filter
    if (state.scheduleSessionFilter !== 'all') {
        filteredEvents = filteredEvents.filter(evt => {
            const sess = evt.session ? evt.session.trim() : '';
            return sess.toLowerCase().includes(state.scheduleSessionFilter.toLowerCase());
        });
    }

    // Apply Keyword search filter
    if (state.scheduleKeywordQuery) {
        const q = state.scheduleKeywordQuery;
        filteredEvents = filteredEvents.filter(evt => {
            return (evt.subject && evt.subject.toLowerCase().includes(q)) ||
                   (evt.lecturer && evt.lecturer.toLowerCase().includes(q)) ||
                   (evt.room && evt.room.toLowerCase().includes(q)) ||
                   (evt.weekday && evt.weekday.toLowerCase().includes(q)) ||
                   (evt.details && evt.details.toLowerCase().includes(q)) ||
                   (evt.department && evt.department.toLowerCase().includes(q));
        });
    }

    if (filteredEvents.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color: var(--text-muted); margin-bottom: 10px;"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                <p style="font-weight: 500; font-size: 14px; color: var(--text-secondary);">Không có lịch học nào khớp với điều kiện lọc hiện tại.</p>
            </div>
        `;
        return;
    }

    // Sort filtered events by date then by session
    const getSessionOrder = (sess) => {
        if (!sess) return 9;
        const s = sess.trim().toLowerCase();
        if (s.includes('sáng')) return 1;
        if (s.includes('chiều')) return 2;
        if (s.includes('tối')) return 3;
        return 4;
    };

    filteredEvents.sort((a, b) => {
        if (a.date !== b.date) {
            return a.date.localeCompare(b.date);
        }
        return getSessionOrder(a.session) - getSessionOrder(b.session);
    });

    // Group filtered events by date
    const eventsByDate = new Map();
    filteredEvents.forEach(evt => {
        if (!eventsByDate.has(evt.date)) {
            eventsByDate.set(evt.date, []);
        }
        eventsByDate.get(evt.date).push(evt);
    });

    // Render grouped days
    container.innerHTML = '';
    
    // Sort dates
    const sortedDates = Array.from(eventsByDate.keys()).sort();
    
    const getVietnameseWeekday = (dateStr, valFromExcel) => {
        if (valFromExcel) {
            const v = valFromExcel.trim();
            if (v.toLowerCase().includes('hai') || v.includes('2')) return 'Thứ Hai';
            if (v.toLowerCase().includes('ba') || v.includes('3')) return 'Thứ Ba';
            if (v.toLowerCase().includes('tư') || v.includes('4')) return 'Thứ Tư';
            if (v.toLowerCase().includes('năm') || v.includes('5')) return 'Thứ Năm';
            if (v.toLowerCase().includes('sáu') || v.includes('6')) return 'Thứ Sáu';
            if (v.toLowerCase().includes('bảy') || v.includes('7')) return 'Thứ Bảy';
            if (v.toLowerCase().includes('nhật') || v.toLowerCase().includes('cn')) return 'Chủ Nhật';
            return v;
        }
        const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
        const dayIdx = parseLocalDate(dateStr).getDay();
        return days[dayIdx];
    };

    const formatDateDMY = (dateStr) => {
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        return dateStr;
    };

    sortedDates.forEach(dt => {
        const evts = eventsByDate.get(dt);
        const firstEvt = evts[0];
        const vnWeekday = getVietnameseWeekday(dt, firstEvt.weekday);
        
        // Day Container
        const daySection = document.createElement('div');
        daySection.className = 'schedule-day-section';
        daySection.style.marginBottom = '25px';

        // Header for Day
        const dayHeader = document.createElement('div');
        dayHeader.className = 'schedule-day-header';
        dayHeader.style.display = 'flex';
        dayHeader.style.alignItems = 'center';
        dayHeader.style.gap = '10px';
        dayHeader.style.paddingBottom = '8px';
        dayHeader.style.borderBottom = '2px solid var(--gov-green-soft)';
        dayHeader.style.marginBottom = '12px';

        dayHeader.innerHTML = `
            <span class="day-weekday" style="font-weight: 700; font-size: 15px; color: var(--gov-green-dark); background: var(--gov-green-soft); padding: 4px 10px; border-radius: 6px;">${vnWeekday}</span>
            <span class="day-date" style="font-size: 14px; font-weight: 600; color: var(--text-secondary);">${formatDateDMY(dt)}</span>
        `;
        
        daySection.appendChild(dayHeader);

        // Events list container
        const eventsGrid = document.createElement('div');
        eventsGrid.className = 'schedule-events-grid';
        eventsGrid.style.display = 'grid';
        eventsGrid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(320px, 1fr))';
        eventsGrid.style.gap = '15px';

        evts.forEach(evt => {
            const evCard = document.createElement('div');
            evCard.className = 'schedule-event-card card';
            evCard.style.padding = '15px';
            evCard.style.borderRadius = '10px';
            evCard.style.borderLeft = '4px solid var(--gov-green)';
            evCard.style.position = 'relative';
            evCard.style.display = 'flex';
            evCard.style.flexDirection = 'column';
            evCard.style.gap = '8px';
            
            const sessText = evt.session || 'Lịch học';
            const periodText = evt.periods ? ` (${evt.periods} tiết)` : '';
            
            let badgeBg = 'var(--gov-green-soft-2)';
            let badgeColor = 'var(--gov-green-dark)';
            
            if (sessText.toLowerCase().includes('sáng')) {
                badgeBg = '#e0f2fe';
                badgeColor = '#0369a1';
            } else if (sessText.toLowerCase().includes('chiều')) {
                badgeBg = '#fef3c7';
                badgeColor = '#b45309';
            } else if (sessText.toLowerCase().includes('tối')) {
                badgeBg = '#f3e8ff';
                badgeColor = '#6b21a8';
            }

            evCard.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                    <span style="font-weight: 700; font-size: 11px; text-transform: uppercase; background: ${badgeBg}; color: ${badgeColor}; padding: 3px 8px; border-radius: 4px; display: inline-block;">
                        ${sessText}${periodText}
                    </span>
                    ${evt.room ? `<span style="font-weight: 700; font-size: 12px; color: var(--gov-green-dark); background: var(--gov-green-soft); border: 1px solid var(--gov-green-soft-2); padding: 2px 6px; border-radius: 4px;">P. ${evt.room}</span>` : ''}
                </div>
                <h4 style="margin: 4px 0 0 0; font-size: 14px; font-weight: 700; color: var(--text-primary); line-height: 1.4;">${evt.subject || 'Chưa rõ học phần'}</h4>
                
                <div style="display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--text-secondary); margin-top: 5px;">
                    ${evt.lecturer ? `
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--text-muted);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            <span>GV: <strong>${evt.lecturer}</strong></span>
                        </div>
                    ` : ''}
                    ${evt.department ? `
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--text-muted);"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                            <span>Khoa: ${evt.department}</span>
                        </div>
                    ` : ''}
                    ${evt.campus ? `
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--text-muted);"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                            <span>Cơ sở: ${evt.campus}</span>
                        </div>
                    ` : ''}
                    ${evt.details ? `
                        <div style="display: flex; align-items: center; gap: 6px; color: var(--text-muted); font-style: italic;">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                            <span>Chi tiết: ${evt.details}</span>
                        </div>
                    ` : ''}
                </div>
            `;
            
            eventsGrid.appendChild(evCard);
        });

        daySection.appendChild(eventsGrid);
        container.appendChild(daySection);
    });
}
