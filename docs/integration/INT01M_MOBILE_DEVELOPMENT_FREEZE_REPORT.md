# Đóng băng phạm vi LifeQuest Mobile

**IN DEVELOPMENT — FUNCTIONAL UI PROTOTYPE** · 02/12/2026

Web hiện tại là sản phẩm chính. Mobile được giữ như nguyên mẫu Android đang phát triển. Web Preview tại `http://127.0.0.1:45591/` trả HTTP 200 khi kiểm tra và có banner “Bản xem trước · Dữ liệu mô phỏng”. APK debug đã build thành công và được xác minh chữ ký trong lượt trước. Dữ liệu vẫn mô phỏng, tích hợp Backend còn dang dở, các màn hình thiếu để giai đoạn sau. Cài đặt Android, runtime Android và nghiệm thu sản phẩm chưa được xác minh.

## Bảo toàn nguồn và hiện vật

- Worktree `D:/Development/LifeQuest_Worktrees/Codex_Mobile`, nhánh `integration/mobile-tv2`. Cây mã Mobile và project Android giữ nguyên từ `c6182422a55f9ae344c64fc8b2c720b767aec9bb`. Commit chứa báo cáo này là điểm bàn giao đóng băng.
- Remote PR #27 ở `6f06cd680a6e2be84151b2d225b131bdd6c11d20` và PR #32 ở `1d4f697d67af8ddd3fcb93b179e77188dd10fce0`. Cả hai là tổ tiên của ứng viên. Merge thường `38371af0466f04ee4db421aaf9340865103a0d05` nối published develop với head PR #32, giữ 49 commit LGH206, gồm 42 commit đến PR #27 và 7 commit bổ sung. Commit TV2 độc lập `3e732317da820ce67a4c9845a2f66ed19ce358f1` vẫn ở remote `feature/demo-mobile-ui`. Prototype độc lập này có adapter Goals cũ và không thuộc ancestry tích hợp.
- Giữ kiến trúc React, TypeScript, Vite và Capacitor, thiết kế TV2, các chỉnh sửa giao diện và Fox, 19 ảnh gốc, 7 ảnh preview và toàn bộ báo cáo đã hoàn tất. [Ảnh gốc](evidence/INT01M/original) · [Ảnh preview](evidence/INT01M/preview)
- APK debug `com.lifequest.mobile`, min API 26, 20.337.460 byte, SHA-256 `d3db41994a0478aed9ad0cf95c95d16a18c3e56e7f7a56ed4ae747073ea46fe5`. Bản dựng nằm tại `UI mobile demo/android/app/build/outputs/apk/debug/app-debug.apk`. Bản sao đã đối chiếu checksum nằm tại `D:/Development/LifeQuest_Backups/INT01M_MOBILE_FREEZE_20261202/LifeQuest-Mobile-Frozen-debug.apk` kèm `SHA256SUMS.txt`, ngoài Git. Không build lại. [Bằng chứng build](INT01M_APK_BUILD_REPORT.md)

## Chuẩn bị tích hợp

Published develop được xác minh tại `1969a264c4adaa8a1fa988f251e447cf56c0bb8b`. Kiểm tra diff tích hợp bao phủ Web, Backend, migration chuẩn, Docker Primary, NiFi, Outbox, Notification V2 và mã collaboration. So với develop, ứng viên chỉ mang nguồn Mobile, minh chứng/tài liệu và workflow Mobile. `.gitignore` gốc trở về nội dung của develop để các quy tắc TV2 không áp dụng lên toàn repo. Quy tắc ignore cục bộ tiếp tục loại node_modules, APK và caches. Workflow lịch sử chỉ chạy job trên nhánh TV2 `feature/ui-mobile-demo-apk`; dispatch từ develop/main không chạy build hoặc phát hành OTA.

Snapshot đọc của nhánh Antigravity tại `86167fa` được dùng cho mô phỏng merge bằng `git merge-tree`. Kiểm tra cây merge giữ nguyên Web, Backend, migrations, infrastructure và cấu hình runtime của snapshot. Đây là kiểm tra tĩnh tại snapshot, cần lặp lại với SHA develop thực tế sau MERGE-04-R1. Không checkout hoặc sửa worktree Antigravity. Ứng viên được giữ tại local. Trình tự là chốt MERGE-04-R1, phối hợp merge thường Mobile vào develop, rồi đưa vào đợt merge thường develop → main của hệ thống.

## Phạm vi để sau

Tạm dừng thiết kế lại Mobile, màn hình mới, kết nối API, tính năng mới, thiết lập emulator, Responsive Web và tablet. Khi mở lại, ưu tiên cài APK và kiểm thử trên Android, rồi nối dữ liệu thật, bổ sung màn hình thiếu và nghiệm thu luồng nghiệp vụ với hợp đồng Backend đã chốt. Giữ các ảnh Mobile làm tham chiếu cho Responsive Web ở checkpoint riêng.

**INT-01M FROZEN — MOBILE PROTOTYPE PRESERVED — READY FOR FINAL INTEGRATION**
