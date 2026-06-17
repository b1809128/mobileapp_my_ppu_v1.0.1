/**
 * my_ppu - API Integration Module
 * Kết nối client với Python Flask REST API
 */

const API_BASE = '/api';

const API = {
    // 1. Quản lý hồ sơ học viên (Users)
    async getUsers() {
        try {
            const response = await fetch(`${API_BASE}/users`);
            if (!response.ok) throw new Error('Không thể lấy danh sách học viên');
            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async createUser(name, studentId) {
        try {
            const response = await fetch(`${API_BASE}/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, student_id: studentId })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tạo hồ sơ học viên');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteUser(userId) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa hồ sơ học viên');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 2. Quản lý học phần của học viên (Courses)
    async getUserCourses(userId) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/courses`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách môn học');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateCourse(userId, courseCode, courseData) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/courses/${courseCode}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(courseData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật môn học');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async addCustomCourse(userId, courseData) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/courses`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(courseData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể thêm môn học tự chọn');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteCustomCourse(userId, courseCode) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/courses/${courseCode}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa học phần tự chọn');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 3. Sao lưu và Khôi phục dữ liệu (Import/Export)
    async importData(userId, file) {
        try {
            const formData = new FormData();
            formData.append('file', file);

            const response = await fetch(`${API_BASE}/users/${userId}/import`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể nhập dữ liệu học tập');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 4. Quản lý hoạt động Đoàn thanh niên (Youth Union Activities)
    async getActivities(userId) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/activities`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách hoạt động');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async addActivity(userId, formData) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/activities`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể thêm hoạt động đoàn');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateActivity(userId, activityId, formData) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/activities/${activityId}`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật hoạt động đoàn');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteActivity(userId, activityId) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/activities/${activityId}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa hoạt động đoàn');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 5. Quản lý khen thưởng (Awards)
    async getAwards(userId) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/awards`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách khen thưởng');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async addAward(userId, formData) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/awards`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể thêm khen thưởng');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateAward(userId, awardId, formData) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/awards/${awardId}`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật khen thưởng');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteAward(userId, awardId) {
        try {
            const response = await fetch(`${API_BASE}/users/${userId}/awards/${awardId}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa khen thưởng');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 6. Quản lý thời khóa biểu (Schedule)
    async getSchedule() {
        try {
            const response = await fetch(`${API_BASE}/schedule`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải thời khóa biểu');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async uploadSchedule(file) {
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await fetch(`${API_BASE}/schedule/upload`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật thời khóa biểu');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 7. Xác thực tài khoản (Authentication)
    async login(username, password) {
        try {
            const response = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Đăng nhập thất bại');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async logout() {
        try {
            const response = await fetch(`${API_BASE}/auth/logout`, {
                method: 'POST'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Đăng xuất thất bại');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getProfile() {
        try {
            const response = await fetch(`${API_BASE}/auth/profile`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể lấy thông tin cá nhân');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateProfile(profileData) {
        try {
            const response = await fetch(`${API_BASE}/auth/profile`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(profileData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Cập nhật thông tin thất bại');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async changePassword(currentPassword, newPassword) {
        try {
            const response = await fetch(`${API_BASE}/auth/password`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Đổi mật khẩu thất bại');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getSession() {
        try {
            const response = await fetch(`${API_BASE}/auth/session`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể lấy phiên đăng nhập');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 8. Quản trị hệ thống (Admin Console)
    async getLogs(query = '', role = 'ALL') {
        try {
            const response = await fetch(`${API_BASE}/admin/logs?query=${encodeURIComponent(query)}&role=${encodeURIComponent(role)}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải nhật ký truy cập');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getAccounts() {
        try {
            const response = await fetch(`${API_BASE}/admin/accounts`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách tài khoản');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async createAccount(accountData) {
        try {
            const response = await fetch(`${API_BASE}/admin/accounts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(accountData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tạo tài khoản');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateAccount(userId, accountData) {
        try {
            const response = await fetch(`${API_BASE}/admin/accounts/${userId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(accountData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật tài khoản');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteAccount(userId) {
        try {
            const response = await fetch(`${API_BASE}/admin/accounts/${userId}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa tài khoản');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getAvailableCurriculums() {
        try {
            const response = await fetch(`${API_BASE}/admin/available_curriculums`);
            if (!response.ok) throw new Error('Không thể tải danh sách curriculum');
            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getAdminClasses() {
        try {
            const response = await fetch(`${API_BASE}/admin/classes`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách lớp học');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async createAdminClass(className, curriculumFile = null) {
        try {
            const response = await fetch(`${API_BASE}/admin/classes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ class_name: className, curriculum_file: curriculumFile })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tạo lớp học');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteAdminClass(classId) {
        try {
            const response = await fetch(`${API_BASE}/admin/classes/${classId}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa lớp học');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateAdminClass(classId, className, curriculumFile, lecturerIds) {
        try {
            const response = await fetch(`${API_BASE}/admin/classes/${classId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ class_name: className, curriculum_file: curriculumFile, lecturer_ids: lecturerIds })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật lớp học');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async importStudents(classId, file) {
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await fetch(`${API_BASE}/admin/classes/${classId}/import_students`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Lỗi nhập dữ liệu học viên');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async bulkStatus(classId, isActive) {
        try {
            const response = await fetch(`${API_BASE}/admin/classes/${classId}/bulk_status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_active: isActive })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Lỗi cập nhật trạng thái');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async resyncCurriculum(classId) {
        try {
            const response = await fetch(`${API_BASE}/admin/classes/${classId}/resync_curriculum`, {
                method: 'POST'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể đồng bộ KHHT');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },


    // 9. Nâng cấp Admin (Dashboard, Curriculum, Warnings, Announcements)
    async getAdminDashboard() {
        const response = await fetch(`${API_BASE}/admin/dashboard`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tải thống kê');
        return data;
    },
    
    async getAdminWarnings() {
        const response = await fetch(`${API_BASE}/admin/warnings`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tải cảnh báo học vụ');
        return data;
    },

    async getAdminCurriculum(filename = 'courses.json') {
        const response = await fetch(`${API_BASE}/admin/curriculum?file=${encodeURIComponent(filename)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tải chương trình đào tạo');
        return data;
    },

    async saveAdminCurriculum(courses, filename = 'courses.json') {
        const response = await fetch(`${API_BASE}/admin/curriculum?file=${encodeURIComponent(filename)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(courses)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể lưu chương trình đào tạo');
        return data;
    },

    async getAdminAnnouncements() {
        const response = await fetch(`${API_BASE}/admin/announcements`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách thông báo');
        return data;
    },

    async createAdminAnnouncement(annData) {
        const response = await fetch(`${API_BASE}/admin/announcements`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(annData)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tạo thông báo');
        return data;
    },

    async deleteAdminAnnouncement(annId) {
        const response = await fetch(`${API_BASE}/admin/announcements/${annId}`, {
            method: 'DELETE'
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể xóa thông báo');
        return data;
    },

    async getPublicAnnouncements() {
        const response = await fetch(`${API_BASE}/announcements`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tải thông báo');
        return data;
    },
    
    // 9. Lịch Thi (Exams)
    async getExams(className = '') {
        try {
            const url = className ? `${API_BASE}/exams?class_name=${encodeURIComponent(className)}` : `${API_BASE}/exams`;
            const response = await fetch(url);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Lỗi lấy lịch thi');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },
    
    async uploadExams(file) {
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await fetch(`${API_BASE}/exams/upload`, {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Lỗi upload lịch thi');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },
    
    async addExam(examData) {
        try {
            const response = await fetch(`${API_BASE}/exams`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(examData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Lỗi thêm lịch thi');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },
    
    async updateExam(rowIndex, examData) {
        try {
            const response = await fetch(`${API_BASE}/exams/${rowIndex}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(examData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Lỗi cập nhật lịch thi');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },
    
    async deleteExam(rowIndex) {
        try {
            const response = await fetch(`${API_BASE}/exams/${rowIndex}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Lỗi xoá lịch thi');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 10. Phân hệ Lịch trực gác & Ra vào cổng (Duty & Gate Pass)
    async getGuardSchedules(date = '', className = '') {
        try {
            const url = `${API_BASE}/duty/schedules?date=${encodeURIComponent(date)}&class_name=${encodeURIComponent(className)}`;
            const response = await fetch(url);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể lấy lịch trực gác');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async createGuardSchedule(scheduleData) {
        try {
            const response = await fetch(`${API_BASE}/duty/schedules`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(scheduleData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tạo lịch trực gác');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateGuardSchedule(id, scheduleData) {
        try {
            const response = await fetch(`${API_BASE}/duty/schedules/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(scheduleData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật lịch trực gác');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteGuardSchedule(id) {
        try {
            const response = await fetch(`${API_BASE}/duty/schedules/${id}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa lịch trực gác');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getGatePasses(date = '', className = '', studentId = '') {
        try {
            const url = `${API_BASE}/gate/passes?date=${encodeURIComponent(date)}&class_name=${encodeURIComponent(className)}&student_id=${encodeURIComponent(studentId)}`;
            const response = await fetch(url);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách ra vào cổng');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async createGatePass(passData) {
        try {
            const response = await fetch(`${API_BASE}/gate/passes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(passData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể đăng ký ra vào cổng');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateGatePass(id, passData) {
        try {
            const response = await fetch(`${API_BASE}/gate/passes/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(passData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật thông tin ra vào');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteGatePass(id) {
        try {
            const response = await fetch(`${API_BASE}/gate/passes/${id}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa đăng ký ra vào');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getPendingApprovals() {
        try {
            const response = await fetch(`${API_BASE}/lecturer/pending-approvals`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách chờ phê duyệt');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async approveRequest(type, id, action) {
        try {
            const response = await fetch(`${API_BASE}/lecturer/approve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type, id, action })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể phê duyệt yêu cầu');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // 11. Phân hệ Thư viện số (Digital Library)
    async getBooks(query = '', securityLevel = '', department = '') {
        try {
            const url = `${API_BASE}/library/books?query=${encodeURIComponent(query)}&security_level=${encodeURIComponent(securityLevel)}&department=${encodeURIComponent(department)}`;
            const response = await fetch(url);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể lấy danh sách sách');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async createBook(bookData) {
        try {
            const response = await fetch(`${API_BASE}/library/books`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bookData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể thêm sách mới');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async updateBook(bookId, bookData) {
        try {
            const response = await fetch(`${API_BASE}/library/books/${bookId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bookData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể cập nhật thông tin sách');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteBook(bookId) {
        try {
            const response = await fetch(`${API_BASE}/library/books/${bookId}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa đầu sách');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async getBookLoans() {
        try {
            const response = await fetch(`${API_BASE}/library/loans`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể tải danh sách mượn trả');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async createBookLoan(loanData) {
        try {
            const response = await fetch(`${API_BASE}/library/loans`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(loanData)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể đăng ký mượn sách');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async processBookLoan(loanId, action) {
        try {
            const response = await fetch(`${API_BASE}/library/loans/${loanId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xử lý yêu cầu mượn trả');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async deleteBookLoan(loanId) {
        try {
            const response = await fetch(`${API_BASE}/library/loans/${loanId}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xóa phiếu mượn sách');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async processBookProposal(bookId, action) {
        try {
            const response = await fetch(`${API_BASE}/library/books/${bookId}/approve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể xử lý đề xuất sách');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    async appointStudent(studentId, position) {
        try {
            const response = await fetch(`${API_BASE}/lecturer/appoint`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student_id: studentId, position })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Không thể bổ nhiệm chức vụ');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }
};
