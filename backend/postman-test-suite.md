# Bộ Test Case Toàn Diện Postman - LifeQuest API

Tài liệu này cung cấp đầy đủ các Test Case cho **100% API endpoints** của LifeQuest Backend. Từng test case được thiết kế bám sát từng logic nghiệp vụ trong `business-rules.md`, logic xử lý của `Service`, dữ liệu mẫu JSON cụ thể, mã trạng thái HTTP kỳ vọng và Postman Test Scripts tự động lưu biến môi trường.

---

## 1. Cấu hình Môi trường Postman (Environment Variables)

Khởi tạo một Postman Environment đặt tên là **`LifeQuest-Dev`** và khai báo các biến:

| Variable | Initial Value | Mô tả |
| :--- | :--- | :--- |
| `baseUrl` | `http://localhost:5000/api/v1` | URL gốc của API |
| `accessToken` | *(để trống)* | Tự động lưu sau khi Login/Register |
| `refreshToken` | *(để trống)* | Tự động lưu sau khi Login |
| `adminAccessToken` | *(để trống)* | Token tài khoản Admin |
| `goalId` | *(để trống)* | ID Goal vừa tạo |
| `milestoneId` | *(để trống)* | ID Milestone vừa tạo |
| `questId` | *(để trống)* | ID Quest vừa tạo |
| `scheduleId` | *(để trống)* | ID Schedule vừa tạo |
| `executionId` | *(để trống)* | ID Execution vừa tạo |
| `focusSessionId` | *(để trống)* | ID FocusSession vừa tạo |
| `proofId` | *(để trống)* | ID Proof vừa tạo |
| `rewardId` | *(để trống)* | ID Reward Item trong shop |
| `inventoryItemId` | *(để trống)* | ID vật phẩm trong túi đồ |
| `achievementId` | *(để trống)* | ID Achievement |
| `ruleId` | *(để trống)* | ID Streak Rule |
| `friendId` | *(để trống)* | ID tài khoản bạn bè |
| `friendRequestId` | *(để trống)* | ID lời mời kết bạn |
| `postId` | *(để trống)* | ID Social Post |
| `commentId` | *(để trống)* | ID Comment |
| `duoId` | *(để trống)* | ID Duo room |
| `duoMemberId` | *(để trống)* | ID Member trong Duo |
| `challengeId` | *(để trống)* | ID Challenge |
| `notificationId` | *(để trống)* | ID Notification |
| `deviceId` | *(để trống)* | ID Device đã đăng ký |
| `recommendationId`| *(để trống)* | ID Recommendation |
| `aiPlanId` | *(để trống)* | ID AI Plan |
| `reportId` | *(để trống)* | ID Report |

### Postman Tests Script mẫu để tự động lưu Token & ID:
Dán đoạn mã này vào tab **Tests** của Request Login / Tạo mới:
```javascript
if (pm.response.code === 200 || pm.response.code === 201) {
    var json = pm.response.json();
    if (json.data && json.data.accessToken) {
        pm.environment.set("accessToken", json.data.accessToken);
    }
    if (json.data && json.data.refreshToken) {
        pm.environment.set("refreshToken", json.data.refreshToken);
    }
    if (json.data && json.data.id) {
        pm.environment.set("currentCreatedId", json.data.id);
    }
}
```

---

## 2. Danh mục Test Case chi tiết theo từng Module

---

### MODULE 1: AUTHENTICATION (`/api/v1/auth`)

#### TC-AUTH-01: Đăng ký tài khoản User 1 (Thành công)
- **Method / URL**: `POST {{baseUrl}}/auth/register`
- **Headers**: `Content-Type: application/json`
- **Body (raw JSON)**:
  ```json
  {
    "email": "hero.tester@lifequest.io",
    "username": "herotester",
    "password": "Password123@",
    "displayName": "Hiệp Sĩ Quest"
  }
  ```
- **Kỳ vọng**: `201 Created`. Response có `accessToken`, `refreshToken`, `user` (`status: ACTIVE`).
- **Tests Script**:
  ```javascript
  pm.test("Status code is 201", () => pm.response.to.have.status(201));
  var res = pm.response.json();
  pm.environment.set("accessToken", res.data.accessToken);
  pm.environment.set("refreshToken", res.data.refreshToken);
  pm.environment.set("userId", res.data.user.id);
  ```

#### TC-AUTH-02: Đăng ký tài khoản User 2 (Để test Bạn bè, Duo, Pokes)
- **Method / URL**: `POST {{baseUrl}}/auth/register`
- **Body (raw JSON)**:
  ```json
  {
    "email": "partner.tester@lifequest.io",
    "username": "partnertester",
    "password": "Password123@",
    "displayName": "Đồng Đội Thân Thiết"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.user.id` vào biến `partnerId`.

#### TC-AUTH-03: Đăng ký trùng lặp Email / Username (Báo lỗi)
- **Method / URL**: `POST {{baseUrl}}/auth/register`
- **Body**: Dùng lại email `hero.tester@lifequest.io`
- **Kỳ vọng**: `409 Conflict`. `code: USER_ALREADY_EXISTS`.

#### TC-AUTH-04: Đăng nhập sai mật khẩu (Báo lỗi)
- **Method / URL**: `POST {{baseUrl}}/auth/login`
- **Body (raw JSON)**:
  ```json
  {
    "email": "hero.tester@lifequest.io",
    "password": "WrongPassword123"
  }
  ```
- **Kỳ vọng**: `401 Unauthorized`. `code: INVALID_CREDENTIALS`.

#### TC-AUTH-05: Đăng nhập hợp lệ (Thành công)
- **Method / URL**: `POST {{baseUrl}}/auth/login`
- **Body (raw JSON)**:
  ```json
  {
    "email": "hero.tester@lifequest.io",
    "password": "Password123@"
  }
  ```
- **Kỳ vọng**: `200 OK`. Cập nhật `accessToken`, `refreshToken`.

#### TC-AUTH-06: Làm mới Token (Refresh Token)
- **Method / URL**: `POST {{baseUrl}}/auth/refresh-token`
- **Body (raw JSON)**:
  ```json
  {
    "refreshToken": "{{refreshToken}}"
  }
  ```
- **Kỳ vọng**: `200 OK`. Nhận `accessToken` mới.

#### TC-AUTH-07: Đăng xuất (Logout)
- **Method / URL**: `POST {{baseUrl}}/auth/logout`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "refreshToken": "{{refreshToken}}"
  }
  ```
- **Kỳ vọng**: `200 OK`. `success: true`.

---

### MODULE 2: USERS & PROFILE (`/api/v1/users`)

#### TC-USER-01: Lấy thông tin cá nhân hiện tại
- **Method / URL**: `GET {{baseUrl}}/users/me`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Trả về user info kèm profile, settings, gamification (level, xp, coin).

#### TC-USER-02: Cập nhật Hồ sơ cá nhân (Profile)
- **Method / URL**: `PATCH {{baseUrl}}/users/me`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "displayName": "Hiệp Sĩ Quest Vĩ Đại",
    "bio": "Hành trình trở thành phiên bản tốt nhất của chính mình mỗi ngày!",
    "title": "Tân Binh Quyết Tâm"
  }
  ```
- **Kỳ vọng**: `200 OK`. Trả về thông tin profile đã cập nhật.

#### TC-USER-03: Cập nhật Cài đặt người dùng (Settings)
- **Method / URL**: `PATCH {{baseUrl}}/users/me/settings`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "theme": "DARK",
    "privacyMode": "FRIENDS",
    "notificationEnabled": true
  }
  ```
- **Kỳ vọng**: `200 OK`.

---

### MODULE 3: GOALS (`/api/v1/goals`)

#### TC-GOAL-01: Tạo Mục tiêu mới (Goal)
- **Method / URL**: `POST {{baseUrl}}/goals`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "title": "Chinh phục thể lực và sức khỏe toàn diện",
    "description": "Chạy bộ 100km và tập gym đều đặn trong 3 tháng tới",
    "priority": 2,
    "startDate": "2026-12-01",
    "dueDate": "2027-02-28"
  }
  ```
- **Kỳ vọng**: `201 Created`. `progress: 0`, `status: IN_PROGRESS`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("goalId", res.data.id);
  ```

#### TC-GOAL-02: Lấy danh sách Mục tiêu
- **Method / URL**: `GET {{baseUrl}}/goals?status=IN_PROGRESS`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Danh sách chứa mục tiêu vừa tạo.

#### TC-GOAL-03: Xem chi tiết Mục tiêu theo ID
- **Method / URL**: `GET {{baseUrl}}/goals/{{goalId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-GOAL-04: Cập nhật Mục tiêu
- **Method / URL**: `PATCH {{baseUrl}}/goals/{{goalId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "title": "Chinh phục thể lực đỉnh cao và sức khỏe toàn diện (Nâng cấp)",
    "priority": 3
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-GOAL-05: Xóa/Lưu trữ Mục tiêu (Soft delete)
- **Method / URL**: `DELETE {{baseUrl}}/goals/{{goalId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `archivedAt` có giá trị ngày giờ.

---

### MODULE 4: MILESTONES (`/api/v1/milestones` & `/api/v1/goals/:goalId/milestones`)

#### TC-MILE-01: Tạo Cột mốc trong Mục tiêu (Milestone)
- **Method / URL**: `POST {{baseUrl}}/goals/{{goalId}}/milestones`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "title": "Cột mốc 1: Hoàn thành 25km chạy đầu tiên",
    "description": "Xây dựng thói quen chạy 3 buổi/tuần",
    "position": 1,
    "startDate": "2026-12-01",
    "dueDate": "2026-12-31"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `milestoneId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("milestoneId", res.data.id);
  ```

#### TC-MILE-02: Tạo Cột mốc trùng position trên cùng Goal (Báo lỗi)
- **Method / URL**: `POST {{baseUrl}}/goals/{{goalId}}/milestones`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body**: Dùng lại `position: 1`
- **Kỳ vọng**: `400 Bad Request` hoặc `409 Conflict` (ràng buộc `UNIQUE(goal_id, position)`).

#### TC-MILE-03: Lấy danh sách Cột mốc của Goal
- **Method / URL**: `GET {{baseUrl}}/goals/{{goalId}}/milestones`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-MILE-04: Xem chi tiết Cột mốc
- **Method / URL**: `GET {{baseUrl}}/milestones/{{milestoneId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-MILE-05: Cập nhật Cột mốc
- **Method / URL**: `PATCH {{baseUrl}}/milestones/{{milestoneId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "title": "Cột mốc 1: Chạy 30km (Tăng cự ly)",
    "description": "Chạy bền vững"
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-MILE-06: Xóa Cột mốc
- **Method / URL**: `DELETE {{baseUrl}}/milestones/{{milestoneId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 5: QUESTS (`/api/v1/quests`)

#### TC-QUEST-01: Tạo Nhiệm vụ gắn với Goal & Milestone (Yêu cầu Proof)
- **Method / URL**: `POST {{baseUrl}}/quests`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "title": "Chạy bộ 5km buổi sáng",
    "description": "Chạy quanh công viên và chụp ảnh đồng hồ đo quãng đường",
    "goalId": "{{goalId}}",
    "milestoneId": "{{milestoneId}}",
    "type": "PROGRESS",
    "priority": 2,
    "proofRequirement": "REQUIRED",
    "targetValue": 5,
    "targetUnit": "km",
    "estimatedDurationSeconds": 1800,
    "xpReward": 50,
    "coinReward": 25
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `questId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("questId", res.data.id);
  ```

#### TC-QUEST-02: Tạo Nhiệm vụ Độc lập (Standalone Quest)
- **Method / URL**: `POST {{baseUrl}}/quests`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "title": "Đọc 20 trang sách Đắc Nhân Tâm",
    "type": "SIMPLE",
    "priority": 1,
    "proofRequirement": "NONE",
    "estimatedDurationSeconds": 1200
  }
  ```
- **Kỳ vọng**: `201 Created`. `goalId` và `milestoneId` là null.

#### TC-QUEST-03: Lấy danh sách Nhiệm vụ (kèm bộ lọc)
- **Method / URL**: `GET {{baseUrl}}/quests?status=TODO&priority=2`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-QUEST-04: Xem chi tiết Nhiệm vụ theo ID
- **Method / URL**: `GET {{baseUrl}}/quests/{{questId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-QUEST-05: Cập nhật Nhiệm vụ
- **Method / URL**: `PATCH {{baseUrl}}/quests/{{questId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "title": "Chạy bộ 6km buổi sáng (Tăng mục tiêu)",
    "targetValue": 6
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-QUEST-06: Xóa / Lưu trữ Nhiệm vụ
- **Method / URL**: `DELETE {{baseUrl}}/quests/{{questId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 6: SCHEDULES (`/api/v1/schedules` & `/api/v1/quests/:questId/schedules`)

#### TC-SCHED-01: Tạo Lịch lặp lại (Recurring Schedule) cho Quest
- **Method / URL**: `POST {{baseUrl}}/quests/{{questId}}/schedules`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "scheduleType": "RECURRING",
    "cronExpression": "0 6 * * 1,3,5",
    "startDate": "2026-12-01T00:00:00.000Z",
    "repeatUntil": "2027-01-31T23:59:59.000Z",
    "preferredTime": "06:00"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `scheduleId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("scheduleId", res.data.id);
  ```

#### TC-SCHED-02: Lấy danh sách Lịch của một Quest
- **Method / URL**: `GET {{baseUrl}}/quests/{{questId}}/schedules`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-SCHED-03: Xem chi tiết một Lịch
- **Method / URL**: `GET {{baseUrl}}/schedules/{{scheduleId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-SCHED-04: Cập nhật Lịch
- **Method / URL**: `PATCH {{baseUrl}}/schedules/{{scheduleId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "preferredTime": "06:30"
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-SCHED-05: Xóa Lịch
- **Method / URL**: `DELETE {{baseUrl}}/schedules/{{scheduleId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 7: TODAY DASHBOARD (`/api/v1/today`)

#### TC-TODAY-01: Lấy tổng quan công việc hôm nay
- **Method / URL**: `GET {{baseUrl}}/today`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Danh sách các executions hôm nay, tỷ lệ hoàn thành, thời gian tập trung dự kiến.

---

### MODULE 8: EXECUTIONS (`/api/v1/executions` & `/api/v1/quests/:questId/executions`)

#### TC-EXEC-01: Lên kế hoạch thực hiện Nhiệm vụ (Tạo Execution)
- **Method / URL**: `POST {{baseUrl}}/quests/{{questId}}/executions` (hoặc `POST {{baseUrl}}/executions`)
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "scheduledAt": "2026-12-01T06:00:00.000Z",
    "startImmediately": false
  }
  ```
- **Kỳ vọng**: `201 Created`. `status: PLANNED`. Lưu `data.id` vào `executionId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("executionId", res.data.id);
  ```

#### TC-EXEC-02: Lấy danh sách Executions
- **Method / URL**: `GET {{baseUrl}}/executions?status=PLANNED`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-EXEC-03: Xem chi tiết Execution theo ID
- **Method / URL**: `GET {{baseUrl}}/executions/{{executionId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-EXEC-04: Bắt đầu thực hiện (PLANNED -> IN_PROGRESS)
- **Method / URL**: `POST {{baseUrl}}/executions/{{executionId}}/start`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: IN_PROGRESS`, `startedAt` được gán thời gian hiện tại.

#### TC-EXEC-05: Cập nhật tiến độ Execution
- **Method / URL**: `PATCH {{baseUrl}}/executions/{{executionId}}/progress`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "progressValue": 3.5,
    "durationSeconds": 900
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-EXEC-06: Hoàn thành Execution khi Quest yêu cầu Proof nhưng CHƯA có Proof (Báo lỗi nghiệp vụ)
- **Method / URL**: `POST {{baseUrl}}/executions/{{executionId}}/complete`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `400 Bad Request`. `code: PROOF_REQUIRED`. Bắt buộc tải proof trước!

#### TC-EXEC-07: Bỏ qua Execution (Skip)
- **Method / URL**: `POST {{baseUrl}}/executions/{{executionId}}/skip`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: SKIPPED`.

#### TC-EXEC-08: Hủy bỏ Execution (Abandon)
- **Method / URL**: `POST {{baseUrl}}/executions/{{executionId}}/abandon`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: ABANDONED`.

---

### MODULE 9: FOCUS SESSIONS (`/api/v1/focus-sessions` & `/api/v1/executions/:executionId/focus-sessions`)

#### TC-FOCUS-01: Tạo phiên tập trung Focus Session
- **Method / URL**: `POST {{baseUrl}}/executions/{{executionId}}/focus-sessions`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "targetDurationSeconds": 1500
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `focusSessionId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("focusSessionId", res.data.id);
  ```

#### TC-FOCUS-02: Bắt đầu tính giờ phiên tập trung (Start)
- **Method / URL**: `POST {{baseUrl}}/focus-sessions/{{focusSessionId}}/start`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: ACTIVE`.

#### TC-FOCUS-03: Tạm dừng phiên tập trung (Pause)
- **Method / URL**: `POST {{baseUrl}}/focus-sessions/{{focusSessionId}}/pause`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: PAUSED`.

#### TC-FOCUS-04: Tiếp tục phiên tập trung (Resume)
- **Method / URL**: `POST {{baseUrl}}/focus-sessions/{{focusSessionId}}/resume`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: ACTIVE`.

#### TC-FOCUS-05: Ghi nhận ngắt quãng (Interruption)
- **Method / URL**: `POST {{baseUrl}}/focus-sessions/{{focusSessionId}}/interrupt`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "reason": "Có cuộc gọi khẩn từ gia đình",
    "durationSeconds": 120
  }
  ```
- **Kỳ vọng**: `201 Created`.

#### TC-FOCUS-06: Hoàn thành phiên tập trung (Complete)
- **Method / URL**: `POST {{baseUrl}}/focus-sessions/{{focusSessionId}}/complete`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: COMPLETED`.

#### TC-FOCUS-07: Hủy bỏ phiên tập trung (Abandon)
- **Method / URL**: `POST {{baseUrl}}/focus-sessions/{{focusSessionId}}/abandon`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: ABANDONED`.

---

### MODULE 10: PROOFS (`/api/v1/proofs` & `/api/v1/executions/:executionId/proofs`)

#### TC-PROOF-01: Tải lên minh chứng (Proof) cho Execution
- **Method / URL**: `POST {{baseUrl}}/executions/{{executionId}}/proofs`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "mediaUrl": "https://storage.lifequest.io/proofs/run_5km_watch_result.png",
    "mimeType": "image/png",
    "fileSize": 1048576,
    "visibility": "FRIENDS"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `proofId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("proofId", res.data.id);
  ```

#### TC-PROOF-02: Lấy danh sách Minh chứng của Execution
- **Method / URL**: `GET {{baseUrl}}/executions/{{executionId}}/proofs`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-PROOF-03: Hoàn thành Execution sau khi đã có Proof hợp lệ (Thành công & Cộng thưởng)
- **Method / URL**: `POST {{baseUrl}}/executions/{{executionId}}/complete`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: COMPLETED`, cộng XP và Coin tự động vào Gamification.

#### TC-PROOF-04: Thay đổi chế độ hiển thị Proof (Share)
- **Method / URL**: `POST {{baseUrl}}/proofs/{{proofId}}/share`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "visibility": "PUBLIC"
  }
  ```
- **Kỳ vọng**: `200 OK`. `visibility: PUBLIC`.

#### TC-PROOF-05: Xóa Minh chứng (Soft delete)
- **Method / URL**: `DELETE {{baseUrl}}/proofs/{{proofId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 11: GAMIFICATION (`/api/v1/gamification`)

#### TC-GAME-01: Lấy tổng quan Gamification cá nhân
- **Method / URL**: `GET {{baseUrl}}/gamification/me`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Trả về: `level`, `totalXp`, `nextLevelXp`, `coinBalance`.

#### TC-GAME-02: Xem lịch sử biến động XP
- **Method / URL**: `GET {{baseUrl}}/gamification/me/xp-transactions?page=1&limit=10`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Có phân trang và danh sách `amount`, `sourceType`, `idempotencyKey`.

#### TC-GAME-03: Xem lịch sử giao dịch Coin
- **Method / URL**: `GET {{baseUrl}}/gamification/me/coin-transactions?page=1&limit=10`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Có `type` (EARNED, SPENT), `amount`, `reason`.

---

### MODULE 12: ACHIEVEMENTS (`/api/v1/achievements` & `/api/v1/users/me/achievements`)

#### TC-ACH-01: Xem danh mục Thành tựu hệ thống
- **Method / URL**: `GET {{baseUrl}}/achievements`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Các huy hiệu ẩn `isHidden: true` chưa mở khóa sẽ được che tên/mô tả thành "Thành tựu ẩn".
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  if (res.data && res.data.length > 0) {
      pm.environment.set("achievementId", res.data[0].id);
  }
  ```

#### TC-ACH-02: Xem chi tiết Thành tựu
- **Method / URL**: `GET {{baseUrl}}/achievements/{{achievementId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-ACH-03: Xem danh sách Thành tựu và tiến độ của tôi
- **Method / URL**: `GET {{baseUrl}}/users/me/achievements` (hoặc `GET {{baseUrl}}/achievements/me`)
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Kèm `progress`, `isUnlocked`, `unlockedAt`.

---

### MODULE 13: REWARDS & INVENTORY (`/api/v1/rewards` & `/api/v1/inventory`)

#### TC-REW-01: Xem danh mục Vật phẩm trong Cửa hàng
- **Method / URL**: `GET {{baseUrl}}/rewards?category=AVATAR_FRAME`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  if (res.data && res.data.length > 0) {
      pm.environment.set("rewardId", res.data[0].id);
  }
  ```

#### TC-REW-02: Xem chi tiết Vật phẩm
- **Method / URL**: `GET {{baseUrl}}/rewards/{{rewardId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-REW-03: Mua Vật phẩm khi không đủ Coin (Báo lỗi nghiệp vụ)
- Giả sử `priceCoin` là 999999 mà user chưa đủ:
- **Method / URL**: `POST {{baseUrl}}/rewards/{{rewardId}}/purchase`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `400 Bad Request`. `code: INSUFFICIENT_COINS`.

#### TC-REW-04: Mua Vật phẩm thành công (Atomic Transaction)
- Giả sử user đủ coin:
- **Method / URL**: `POST {{baseUrl}}/rewards/{{rewardId}}/purchase`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `201 Created`. Trả về `inventoryItem` và `newBalance` đã trừ coin. Lưu `inventoryItem.id` vào `inventoryItemId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  if (res.data && res.data.inventoryItem) {
      pm.environment.set("inventoryItemId", res.data.inventoryItem.id);
  }
  ```

#### TC-REW-05: Mua trùng lặp vật phẩm đơn bản (Báo lỗi)
- **Method / URL**: `POST {{baseUrl}}/rewards/{{rewardId}}/purchase`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `409 Conflict`. `code: ALREADY_OWNED`.

#### TC-REW-06: Xem Túi đồ (Inventory)
- **Method / URL**: `GET {{baseUrl}}/inventory`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Trả về danh sách vật phẩm đã sở hữu.

#### TC-REW-07: Trang bị Vật phẩm (Equip)
- **Method / URL**: `POST {{baseUrl}}/inventory/{{inventoryItemId}}/equip`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `isEquipped: true`, tự động gỡ vật phẩm cùng loại.

#### TC-REW-08: Gỡ trang bị Vật phẩm (Unequip)
- **Method / URL**: `POST {{baseUrl}}/inventory/{{inventoryItemId}}/unequip`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `isEquipped: false`.

---

### MODULE 14: STREAKS (`/api/v1/streak-rules` & `/api/v1/streaks`)

#### TC-STRK-01: Tạo Quy tắc Streak mới
- **Method / URL**: `POST {{baseUrl}}/streak-rules`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "ruleType": "QUEST_COMPLETION",
    "frequency": "DAILY",
    "targetValue": 1
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `ruleId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("ruleId", res.data.id);
  ```

#### TC-STRK-02: Lấy danh sách Quy tắc Streak
- **Method / URL**: `GET {{baseUrl}}/streak-rules`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-STRK-03: Xem chi tiết Quy tắc Streak
- **Method / URL**: `GET {{baseUrl}}/streak-rules/{{ruleId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-STRK-04: Cập nhật Quy tắc Streak
- **Method / URL**: `PATCH {{baseUrl}}/streak-rules/{{ruleId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "targetValue": 2,
    "frequency": "DAILY"
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-STRK-05: Xem tiến trình Chuỗi Streak của người dùng
- **Method / URL**: `GET {{baseUrl}}/streaks`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Trả về `currentCount`, `longestCount`, `lastQualifiedDate`.

#### TC-STRK-06: Vô hiệu hóa Quy tắc Streak
- **Method / URL**: `DELETE {{baseUrl}}/streak-rules/{{ruleId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 15: FRIENDS & POKES (`/api/v1/friends`, `/api/v1/friend-requests`, `/api/v1/pokes`)

#### TC-FRND-01: Tìm kiếm người dùng để kết bạn
- **Method / URL**: `GET {{baseUrl}}/friends/search?q=partnertester`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Tìm thấy user 2. Lưu `id` vào `partnerId`.

#### TC-FRND-02: Tự gửi lời mời kết bạn cho chính mình (Báo lỗi)
- **Method / URL**: `POST {{baseUrl}}/friend-requests`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "receiverId": "{{userId}}"
  }
  ```
- **Kỳ vọng**: `400 Bad Request`. `code: SELF_REQUEST_NOT_ALLOWED`.

#### TC-FRND-03: Gửi lời mời kết bạn cho User 2 (Thành công)
- **Method / URL**: `POST {{baseUrl}}/friend-requests`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "receiverId": "{{partnerId}}"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `friendRequestId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("friendRequestId", res.data.id);
  ```

#### TC-FRND-04: Lấy danh sách lời mời kết bạn đang chờ
- **Method / URL**: `GET {{baseUrl}}/friend-requests?type=outgoing`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-FRND-05: User 2 chấp nhận lời mời kết bạn
*(Đổi header Bearer sang Token của User 2)*
- **Method / URL**: `POST {{baseUrl}}/friend-requests/{{friendRequestId}}/accept`
- **Headers**: `Authorization: Bearer {{partnerAccessToken}}`
- **Kỳ vọng**: `200 OK`. `status: ACCEPTED`.

#### TC-FRND-06: Lấy danh sách Bạn bè chính thức
- **Method / URL**: `GET {{baseUrl}}/friends`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Danh sách chứa bạn bè với level và XP.

#### TC-FRND-07: Gửi Poke thúc đẩy bạn bè (Thành công)
- **Method / URL**: `POST {{baseUrl}}/pokes`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "receiverId": "{{partnerId}}"
  }
  ```
- **Kỳ vọng**: `201 Created`.

#### TC-FRND-08: Gửi Poke liên tiếp trong 60 phút (Báo lỗi Cooldown)
- **Method / URL**: `POST {{baseUrl}}/pokes`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**: Dùng lại `receiverId: {{partnerId}}`
- **Kỳ vọng**: `429 Too Many Requests`. `code: POKE_COOLDOWN`.

#### TC-FRND-09: Hủy kết bạn (Remove Friend)
- **Method / URL**: `DELETE {{baseUrl}}/friends/{{partnerId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-FRND-10: Chặn người dùng (Block User)
- **Method / URL**: `POST {{baseUrl}}/friends/{{partnerId}}/block`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: BLOCKED`.

---

### MODULE 16: SOCIAL FEED, POSTS, REACTIONS & COMMENTS (`/api/v1/feed`, `/api/v1/posts`, `/api/v1/comments`)

#### TC-SOC-01: Đăng bài viết mới lên mạng xã hội
- **Method / URL**: `POST {{baseUrl}}/posts`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "postType": "QUEST_COMPLETED",
    "caption": "Vừa hoàn thành chặng chạy 5km rực lửa chào buổi sáng! Cố lên tôi ơi!",
    "visibility": "PUBLIC",
    "sourceType": "QUEST",
    "sourceId": "{{questId}}"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `postId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("postId", res.data.id);
  ```

#### TC-SOC-02: Lấy Bảng tin (Feed)
- **Method / URL**: `GET {{baseUrl}}/feed?page=1&limit=20`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Bảng tin tổng hợp bài viết PUBLIC và FRIENDS.

#### TC-SOC-03: Xem chi tiết bài viết
- **Method / URL**: `GET {{baseUrl}}/posts/{{postId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Kèm `reactions` và số lượng `comments`.

#### TC-SOC-04: Cập nhật bài viết của mình
- **Method / URL**: `PATCH {{baseUrl}}/posts/{{postId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "caption": "Vừa hoàn thành chặng chạy 5km rực lửa! (Đã chỉnh sửa cảm xúc)",
    "visibility": "PUBLIC"
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-SOC-05: Thả cảm xúc vào bài viết (Reaction - Toggle lần 1)
- **Method / URL**: `POST {{baseUrl}}/posts/{{postId}}/reactions`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "reactionType": "FIRE"
  }
  ```
- **Kỳ vọng**: `200 OK`. `reacted: true`.

#### TC-SOC-06: Thả lại cùng cảm xúc (Reaction - Toggle lần 2 tự hủy)
- **Method / URL**: `POST {{baseUrl}}/posts/{{postId}}/reactions`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "reactionType": "FIRE"
  }
  ```
- **Kỳ vọng**: `200 OK`. `reacted: false`.

#### TC-SOC-07: Thêm bình luận vào bài viết
- **Method / URL**: `POST {{baseUrl}}/posts/{{postId}}/comments`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "content": "Tuyệt vời quá bạn ơi, giữ vững phong độ nhé!"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `commentId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("commentId", res.data.id);
  ```

#### TC-SOC-08: Lấy danh sách bình luận của bài viết
- **Method / URL**: `GET {{baseUrl}}/posts/{{postId}}/comments?page=1&limit=20`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-SOC-09: Xóa bình luận
- **Method / URL**: `DELETE {{baseUrl}}/comments/{{commentId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-SOC-10: Xóa bài viết (Soft delete)
- **Method / URL**: `DELETE {{baseUrl}}/posts/{{postId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 17: DUOS (`/api/v1/duos`)

#### TC-DUO-01: Tạo phòng Duo mời bạn bè
- **Method / URL**: `POST {{baseUrl}}/duos`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "partnerId": "{{partnerId}}",
    "ruleId": "{{ruleId}}"
  }
  ```
- **Kỳ vọng**: `201 Created`. `status: PENDING`. Người tạo có status `ACCEPTED`, đối tác có status `INVITED`. Lưu `data.id` vào `duoId` và tìm id của member `INVITED` lưu vào `duoMemberId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("duoId", res.data.id);
  var invited = res.data.members.find(m => m.status === 'INVITED');
  if (invited) pm.environment.set("duoMemberId", invited.id);
  ```

#### TC-DUO-02: Lấy danh sách Duo của tôi
- **Method / URL**: `GET {{baseUrl}}/duos`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-DUO-03: Xem chi tiết phòng Duo
- **Method / URL**: `GET {{baseUrl}}/duos/{{duoId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Hiển thị `currentStreak`, `longestStreak` và thông tin 2 thành viên.

#### TC-DUO-04: Đối tác chấp nhận tham gia Duo (Kích hoạt ACTIVE)
*(Đổi header Bearer sang Token của User 2)*
- **Method / URL**: `POST {{baseUrl}}/duos/{{duoId}}/invitations/{{duoMemberId}}/accept`
- **Headers**: `Authorization: Bearer {{partnerAccessToken}}`
- **Kỳ vọng**: `200 OK`. Trạng thái Duo chuyển sang `ACTIVE`.

#### TC-DUO-05: Rời khỏi phòng Duo (Chuyển sang DISBANDED)
- **Method / URL**: `POST {{baseUrl}}/duos/{{duoId}}/leave`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Trạng thái Duo chuyển sang `DISBANDED`.

---

### MODULE 18: CHALLENGES (`/api/v1/challenges`)

#### TC-CHAL-01: Tạo Thử thách mới (Challenge)
- **Method / URL**: `POST {{baseUrl}}/challenges`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "name": "Thử thách 30 ngày kỷ luật thép",
    "description": "Mỗi ngày hoàn thành ít nhất 1 nhiệm vụ và 30 phút tập trung",
    "conditionType": "DAILY_QUEST",
    "conditionConfig": {
      "minQuestsPerDay": 1,
      "minFocusMinutes": 30
    },
    "startAt": "2026-12-01T00:00:00.000Z",
    "endAt": "2026-12-31T23:59:59.000Z",
    "rewardConfig": {
      "bonusXp": 500,
      "bonusCoin": 200,
      "badgeCode": "CHAMPION_DEC"
    }
  }
  ```
- **Kỳ vọng**: `201 Created`. `status: UPCOMING`. Creator tự động là thành viên `ACCEPTED`. Lưu `data.id` vào `challengeId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("challengeId", res.data.id);
  ```

#### TC-CHAL-02: Lấy danh sách Thử thách
- **Method / URL**: `GET {{baseUrl}}/challenges?status=UPCOMING`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-CHAL-03: Xem chi tiết Thử thách
- **Method / URL**: `GET {{baseUrl}}/challenges/{{challengeId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-CHAL-04: Mời bạn bè tham gia Thử thách
- **Method / URL**: `POST {{baseUrl}}/challenges/{{challengeId}}/members/{{partnerId}}/invite`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: INVITED`.

#### TC-CHAL-05: Bạn bè chấp nhận tham gia Thử thách
*(Đổi header Bearer sang Token của User 2)*
- **Method / URL**: `POST {{baseUrl}}/challenges/{{challengeId}}/members/{{partnerId}}/accept`
- **Headers**: `Authorization: Bearer {{partnerAccessToken}}`
- **Kỳ vọng**: `200 OK`. `status: ACCEPTED`.

#### TC-CHAL-06: Xem Bảng xếp hạng Thử thách (Leaderboard)
- **Method / URL**: `GET {{baseUrl}}/challenges/{{challengeId}}/leaderboard`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Danh sách xếp hạng từ cao xuống thấp kèm `rank`.

#### TC-CHAL-07: Xem tiến độ cá nhân trong Thử thách
- **Method / URL**: `GET {{baseUrl}}/challenges/{{challengeId}}/progress`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-CHAL-08: Rời khỏi Thử thách
*(User 2 rời khỏi)*
- **Method / URL**: `POST {{baseUrl}}/challenges/{{challengeId}}/leave`
- **Headers**: `Authorization: Bearer {{partnerAccessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-CHAL-09: Hủy Thử thách (Creator hủy)
- **Method / URL**: `DELETE {{baseUrl}}/challenges/{{challengeId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: CANCELLED`.

---

### MODULE 19: NOTIFICATIONS & DEVICES (`/api/v1/notifications`, `/api/v1/devices`)

#### TC-NOTI-01: Đăng ký Thiết bị nhận Push
- **Method / URL**: `POST {{baseUrl}}/devices`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "platform": "ANDROID",
    "pushToken": "fcm_mock_token_abc123456789",
    "deviceName": "Samsung Galaxy S24"
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `deviceId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("deviceId", res.data.id);
  ```

#### TC-NOTI-02: Lấy danh sách Thông báo (kèm số lượng unread)
- **Method / URL**: `GET {{baseUrl}}/notifications?page=1&limit=20`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Kèm `unreadCount`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  if (res.data && res.data.length > 0) {
      pm.environment.set("notificationId", res.data[0].id);
  }
  ```

#### TC-NOTI-03: Đánh dấu một thông báo là đã đọc
- **Method / URL**: `POST {{baseUrl}}/notifications/{{notificationId}}/read`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `readAt` được cập nhật.

#### TC-NOTI-04: Đánh dấu tất cả thông báo là đã đọc
- **Method / URL**: `POST {{baseUrl}}/notifications/read-all`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-NOTI-05: Xem cài đặt nhận Thông báo
- **Method / URL**: `GET {{baseUrl}}/notifications/settings`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `notificationEnabled: boolean`.

#### TC-NOTI-06: Cập nhật cài đặt nhận Thông báo
- **Method / URL**: `PATCH {{baseUrl}}/notifications/settings`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "notificationEnabled": false
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-NOTI-07: Hủy đăng ký Thiết bị
- **Method / URL**: `DELETE {{baseUrl}}/devices/{{deviceId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 20: ANALYTICS & BEHAVIOR EVENTS (`/api/v1/analytics`)

#### TC-ANA-01: Ghi nhận sự kiện hành vi (Behavior Event) từ Client
- **Method / URL**: `POST {{baseUrl}}/analytics/events`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "eventType": "APP_OPEN",
    "source": "MOBILE_HOME",
    "metadata": {
      "batteryLevel": 95,
      "network": "WIFI"
    }
  }
  ```
- **Kỳ vọng**: `201 Created`.

#### TC-ANA-02: Lấy thống kê tổng quan (Overview)
- **Method / URL**: `GET {{baseUrl}}/analytics/overview`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Trả về `completedQuests`, `totalFocusMinutes`, `level`, `totalXp`, `coinBalance`, `currentStreak`, `longestStreak`.

#### TC-ANA-03: Lấy thống kê 7 ngày qua (Weekly)
- **Method / URL**: `GET {{baseUrl}}/analytics/weekly`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Mảng 7 phần tử ứng với 7 ngày gần nhất.

#### TC-ANA-04: Lấy thống kê hiệu suất Nhiệm vụ (Quests)
- **Method / URL**: `GET {{baseUrl}}/analytics/quests`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Tỷ lệ `completionRate`, phân bổ theo `priority`.

#### TC-ANA-05: Lấy thống kê phiên tập trung (Focus)
- **Method / URL**: `GET {{baseUrl}}/analytics/focus`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. Tỷ lệ hoàn thành và số lần ngắt quãng.

#### TC-ANA-06: Lấy thống kê Chuỗi (Streaks)
- **Method / URL**: `GET {{baseUrl}}/analytics/streaks`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-ANA-07: Xem lịch sử sự kiện hành vi
- **Method / URL**: `GET {{baseUrl}}/analytics/behavior?page=1&limit=20`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

---

### MODULE 21: RECOMMENDATIONS (`/api/v1/recommendations`)

#### TC-REC-01: Lấy danh sách gợi ý thông minh
- **Method / URL**: `GET {{baseUrl}}/recommendations?status=PENDING`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  if (res.data && res.data.length > 0) {
      pm.environment.set("recommendationId", res.data[0].id);
  }
  ```

#### TC-REC-02: Chấp nhận gợi ý
- **Method / URL**: `POST {{baseUrl}}/recommendations/{{recommendationId}}/accept`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: ACCEPTED`.

#### TC-REC-03: Từ chối gợi ý
- **Method / URL**: `POST {{baseUrl}}/recommendations/{{recommendationId}}/reject`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: REJECTED`.

---

### MODULE 22: AI PLANS (`/api/v1/ai-plans`)

#### TC-AI-01: Yêu cầu AI thiết kế lộ trình mục tiêu cá nhân
- **Method / URL**: `POST {{baseUrl}}/ai-plans`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "prompt": "Học lập trình Backend Node.js từ con số 0 để đi làm trong 60 ngày",
    "timeframeDays": 60,
    "targetCategory": "Học tập & Sự nghiệp",
    "dailyAvailableMinutes": 90
  }
  ```
- **Kỳ vọng**: `201 Created`. `status: DRAFT`. Sinh sẵn cấu trúc Goal, Milestones, Quests. Lưu `data.id` vào `aiPlanId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("aiPlanId", res.data.id);
  ```

#### TC-AI-02: Xem chi tiết Kế hoạch AI dự thảo
- **Method / URL**: `GET {{baseUrl}}/ai-plans/{{aiPlanId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-AI-03: Yêu cầu AI sinh lại (Regenerate) theo góp ý
- **Method / URL**: `POST {{baseUrl}}/ai-plans/{{aiPlanId}}/regenerate`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "feedback": "Hãy tập trung nhiều hơn vào kiến trúc Clean Code và Prisma PostgreSQL thay vì MongoDB"
  }
  ```
- **Kỳ vọng**: `200 OK`. Cập nhật bản nháp mới.

#### TC-AI-04: Người dùng tự chỉnh sửa bản nháp kế hoạch
- **Method / URL**: `PATCH {{baseUrl}}/ai-plans/{{aiPlanId}}`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "generatedPlan": {
      "goal": {
        "title": "Học lập trình Backend Node.js Chuyên Sâu",
        "description": "Lộ trình tối ưu hóa",
        "priority": 3
      },
      "milestones": []
    }
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-AI-05: Chấp nhận và áp dụng Kế hoạch AI vào thực tế (Accept)
- **Method / URL**: `POST {{baseUrl}}/ai-plans/{{aiPlanId}}/accept`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: APPLIED`. Hệ thống tự động tạo các bản ghi `Goal`, `Milestone`, `Quest` trong cùng transaction! Trả về `goalId`.

#### TC-AI-06: Từ chối Kế hoạch AI (Reject)
- **Method / URL**: `POST {{baseUrl}}/ai-plans/{{aiPlanId}}/reject`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `200 OK`. `status: REJECTED`.

---

### MODULE 23: REPORTS & ADMIN (`/api/v1/reports`, `/api/v1/admin/*`)

#### TC-REP-01: Người dùng gửi Báo cáo vi phạm (Report)
- **Method / URL**: `POST {{baseUrl}}/reports`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "targetType": "POST",
    "targetId": "{{postId}}",
    "reason": "Nội dung phản cảm hoặc spam",
    "description": "Bài đăng có liên kết quảng cáo không phù hợp"
  }
  ```
- **Kỳ vọng**: `201 Created`. `status: PENDING`. Lưu `data.id` vào `reportId`.
- **Tests Script**:
  ```javascript
  var res = pm.response.json();
  pm.environment.set("reportId", res.data.id);
  ```

#### TC-ADM-01: Truy cập API Admin không có quyền Admin (Báo lỗi 403)
- Dùng Token của user bình thường:
- **Method / URL**: `GET {{baseUrl}}/admin/users`
- **Headers**: `Authorization: Bearer {{accessToken}}`
- **Kỳ vọng**: `403 Forbidden`. `code: FORBIDDEN`.

> **Lưu ý chuẩn bị tài khoản Admin**: Để thực hiện các test case Admin tiếp theo, hãy cập nhật `role = 'ADMIN'` cho một user trong cơ sở dữ liệu hoặc đăng nhập bằng tài khoản có quyền Admin và lưu token vào biến `adminAccessToken`.

#### TC-ADM-02: Admin lấy danh sách Người dùng toàn hệ thống
- **Method / URL**: `GET {{baseUrl}}/admin/users?page=1&limit=20`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-ADM-03: Admin cập nhật trạng thái Người dùng (Khóa/Tạm dừng)
- **Method / URL**: `PATCH {{baseUrl}}/admin/users/{{partnerId}}/status`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "status": "SUSPENDED"
  }
  ```
- **Kỳ vọng**: `200 OK`. Tự động ghi nhật ký `audit_logs`.

#### TC-ADM-04: Admin xem danh sách Báo cáo vi phạm
- **Method / URL**: `GET {{baseUrl}}/admin/reports?status=PENDING`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-ADM-05: Admin duyệt xử lý Báo cáo
- **Method / URL**: `PATCH {{baseUrl}}/admin/reports/{{reportId}}`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "status": "RESOLVED"
  }
  ```
- **Kỳ vọng**: `200 OK`. Cập nhật `reviewedBy`, `reviewedAt` và ghi `audit_logs`.

#### TC-ADM-06: Admin tạo mới Huy hiệu hệ thống (Achievement)
- **Method / URL**: `POST {{baseUrl}}/admin/achievements`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "code": "RUNNER_MASTER_100K",
    "name": "Bậc Thầy Chạy Bộ 100km",
    "description": "Chạy tích lũy đạt mốc 100km trên hệ thống",
    "type": "STREAK",
    "conditionConfig": {
      "targetKm": 100
    },
    "rewardXp": 500,
    "rewardCoin": 250,
    "isHidden": false
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `adminAchievementId`.

#### TC-ADM-07: Admin cập nhật Huy hiệu
- **Method / URL**: `PATCH {{baseUrl}}/admin/achievements/{{adminAchievementId}}`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "rewardCoin": 300
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-ADM-08: Admin vô hiệu hóa Huy hiệu
- **Method / URL**: `DELETE {{baseUrl}}/admin/achievements/{{adminAchievementId}}`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-ADM-09: Admin tạo mới Vật phẩm Cửa hàng (Reward Item)
- **Method / URL**: `POST {{baseUrl}}/admin/rewards`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "code": "FRAME_GOLDEN_PHOENIX",
    "name": "Khung Avatar Phượng Hoàng Vàng",
    "description": "Vật phẩm cao cấp dành cho chiến binh kiên trì",
    "category": "AVATAR_FRAME",
    "priceCoin": 1500,
    "requiredLevel": 5,
    "metadata": {
      "color": "GOLD",
      "glow": true
    }
  }
  ```
- **Kỳ vọng**: `201 Created`. Lưu `data.id` vào `adminRewardId`.

#### TC-ADM-10: Admin chỉnh sửa Vật phẩm Cửa hàng
- **Method / URL**: `PATCH {{baseUrl}}/admin/rewards/{{adminRewardId}}`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Body (raw JSON)**:
  ```json
  {
    "priceCoin": 1200
  }
  ```
- **Kỳ vọng**: `200 OK`.

#### TC-ADM-11: Admin vô hiệu hóa Vật phẩm Cửa hàng
- **Method / URL**: `DELETE {{baseUrl}}/admin/rewards/{{adminRewardId}}`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-ADM-12: Admin xem danh sách toàn bộ Thử thách
- **Method / URL**: `GET {{baseUrl}}/admin/challenges`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Kỳ vọng**: `200 OK`.

#### TC-ADM-13: Admin xem Thống kê toàn hệ thống
- **Method / URL**: `GET {{baseUrl}}/admin/analytics`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Kỳ vọng**: `200 OK`. Trả về `totalUsers`, `activeUsers`, `totalQuests`, `completedExecutions`, `activeDuos`, `activeChallenges`.

#### TC-ADM-14: Admin xem Nhật ký kiểm toán (Audit Logs)
- **Method / URL**: `GET {{baseUrl}}/admin/audit-logs?page=1&limit=50`
- **Headers**: `Authorization: Bearer {{adminAccessToken}}`
- **Kỳ vọng**: `200 OK`. Danh sách ghi nhận chi tiết hành vi quản trị, `action`, `actorUserId`, `oldData`, `newData`, IP.
