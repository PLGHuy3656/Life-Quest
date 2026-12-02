# Build APK Android

Thư mục lệnh `UI mobile demo`. Dùng Node 24.21.0, npm 11.19.0, lockfile TV2, Capacitor 9, Gradle wrapper 9.8.2, AGP 9.4.1 và JDK 26 có sẵn trong `%USERPROFILE%/.jdks/openjdk-26.0.1`. Mã Java dùng source/target compatibility 21. Dùng Platform 37.0, Build Tools 37.0.0 (Gradle tự cài thêm 36.0.0) và ADB 37.0.3 trong SDK riêng `D:/Development/Tools/LifeQuestAndroidSdk`. Không cài emulator hoặc system image.

```powershell
$env:JAVA_HOME = Join-Path $env:USERPROFILE '.jdks/openjdk-26.0.1'
$env:ANDROID_HOME = 'D:/Development/Tools/LifeQuestAndroidSdk'
npm.cmd ci --no-audit --no-fund
npm.cmd run build
npx.cmd --no-install cap sync android
Push-Location android
.\gradlew.bat assembleDebug testDebugUnitTest --no-daemon --max-workers=1 '-Dorg.gradle.jvmargs=-Xmx384m -XX:MaxMetaspaceSize=256m'
Pop-Location
```

Lượt đầu Gradle nạp JVM 8 từ PATH và dừng vì yêu cầu JVM ≥17. Lượt hai dùng OpenJDK 26 và dừng ở `SDK location not found`. Đã kiểm kê đường dẫn phổ biến và cài tối thiểu platform/build tools, sau đó build lại với biến môi trường theo lệnh trên. `targetSdkVersion = 37` từ biến TV2 được nối vào module app vì trước đây biến được khai báo nhưng không dùng.

Variant `debug`, app ID `com.lifequest.mobile`, min API 26, Android portrait. Bản này chỉ chạy fixture preview và không kèm địa chỉ Backend, OTA hay khóa ký release. `adb devices -l` chưa thấy thiết bị hoặc emulator. Trạng thái cài đặt và mở app trên Android chưa xác minh.

APK lịch sử của TV2 ở GitHub Release là một asset khác. Xem [lịch sử nguồn](INT01M_CONTRIBUTOR_REUSE_AND_ANCESTRY.md).

## Kết quả xác minh

- Gradle báo BUILD SUCCESSFUL sau 3 phút 55 giây. 70/70 task thực thi, gồm assembleDebug và testDebugUnitTest. Có cảnh báo API Gradle deprecated.
- APK của lượt build ban đầu có kích thước 19.414.676 byte. SHA-256 `c3009d825542bab0d85a2ad4d8d686d53b14f8c4b009b030f3bba5244f439dd8`.
- aapt xác nhận app ID, MainActivity, min 26, compile 37 và target 37. apksigner xác minh chữ ký v2 với một signer trên APK debug.
- JUnit mẫu của TV2 qua 1/1. Android instrumented 0/1. ADB trả danh sách thiết bị rỗng sau khi build, nên chưa có kết quả cài hoặc mở.
- Chủ dự án có thể cài file APK debug trên thiết bị QA Android 8 trở lên. Nếu thiết bị đã có bản LifeQuest ký bằng khóa khác, dùng thiết bị QA riêng để tránh đụng dữ liệu app đang dùng. Đây là bản duyệt giao diện với fixture.

## Bản đồng bộ nhận diện Web

- APK debug của lượt đồng bộ nhận diện có kích thước 20.018.569 byte, SHA-256 9f4a6e62ae7b4237f63ed10d2d44ca6fa3b513049804d53de68a7236985637e6.
- TypeScript và Vite build thành công. Gradle assembleDebug offline thành công. Đã xác minh chữ ký APK và kiểm tra gói có ảnh Fox, favicon và icon Android mới. ADB chưa thấy thiết bị.
- Chromium đã xác minh ảnh Fox, favicon và bảng màu dock ở 320 và 390 px. SHA-256 của model Fox 3D và hai gói hoạt ảnh hiện dùng khớp với bản Web.

## Bản đồng bộ hoạt ảnh Fox

- APK debug hiện tại [app-debug.apk](<../../UI mobile demo/android/app/build/outputs/apk/debug/app-debug.apk>) có kích thước 20.337.460 byte, SHA-256 d3db41994a0478aed9ad0cf95c95d16a18c3e56e7f7a56ed4ae747073ea46fe5.
- TypeScript, Vite, Capacitor sync và Gradle assembleDebug offline đã chạy thành công. Đã xác minh chữ ký APK. ADB chưa thấy thiết bị.
- Chromium đã xác minh chớp mắt, giật tai, liếc nhìn và vẫy đuôi theo nhịp Web. Lớp cử động phụ nhường cho phản ứng khi chạm và tôn trọng tùy chọn giảm chuyển động.

- Đã kiểm tra chuỗi clip thực phát trên Dashboard bằng Chromium: idle → head_pet → idle → tail_touch → idle → sleep_loop → idle.
