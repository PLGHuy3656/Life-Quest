# Nhánh TV2 và lịch sử tích hợp

| Nhánh / PR | Head từ remote | Nguồn và quyết định |
| --- | --- | --- |
| [feature/mobile-ui, PR #27](https://github.com/PLGHuy3656/Life-Quest/pull/27) | `6f06cd680a6e2be84151b2d225b131bdd6c11d20` | 42 commit LGH206 chưa có trong develop; bản React demo với 18 màn hình và tài sản Fox. Nằm trong ancestry của PR #32. |
| [feature/ui-mobile-demo-apk, PR #32](https://github.com/PLGHuy3656/Life-Quest/pull/32) | `1d4f697d67af8ddd3fcb93b179e77188dd10fce0` | Thêm 7 commit LGH206 gồm Capacitor Android, splash, icon, sửa Dashboard và Wardrobe. Chứa mã build và cấu hình phát hành APK; không có APK được track. Chọn làm nguồn vì giữ chuỗi thiết kế và có project Android. |
| feature/demo-mobile-ui | `3e732317da820ce67a4c9845a2f66ed19ce358f1` | Một commit LGH206 riêng, demo RPG React JSX. Có adapter Goals HTTP cũ dùng userId cấu hình, thiếu bearer và fallback mock kể cả khi request ghi lỗi. Giữ nguyên ở nhánh nguồn; không dùng adapter hoặc merge nhánh này vào track. |

Worktree `D:/Development/LifeQuest_Worktrees/Codex_Mobile`, nhánh `integration/mobile-tv2`. Cha thứ nhất của merge `38371af` là published develop `1969a264c4adaa8a1fa988f251e447cf56c0bb8b` ([PR #36](https://github.com/PLGHuy3656/Life-Quest/pull/36)). Cha thứ hai là head PR #32. Merge thường giữ toàn bộ 49 commit LGH206 của chuỗi đã chọn. Xung đột duy nhất ở `.gitignore`, đã giữ quy tắc secrets và bổ sung quy tắc TV2. Diff staged được kiểm tra cho Backend, Web, mascot, Primary Compose và local-runtime. Có ba thư mục prototype đi kèm lịch sử, ứng dụng được sửa nằm trong `UI mobile demo/`.

Remote tag `ui-mobile-demo-apk` trỏ đến `eebb91325ea724f458979db9f6618cbe275d1d2f`; ảnh gốc được chụp từ source commit đã chọn để tránh nhầm tag với APK cùng SHA. Chưa có xác nhận thiết kế từ chủ dự án.

GitHub API xác nhận PR #27 và #32 đang mở vào main, lần lượt 42 và 49 commit; PR #36 đã merge vào develop. GitHub Release của TV2 có asset LifeQuest-Mobile.apk 19.419.828 byte, SHA-256 metadata c844b9cb1e544207462e8e99c4f11b622c7062eda7edc43b65030dacd3aebefd. Asset lịch sử chưa được cài hoặc chạy và không chứa các chỉnh sửa của worktree này.
