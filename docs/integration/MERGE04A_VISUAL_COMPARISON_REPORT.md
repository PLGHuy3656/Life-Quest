# MERGE-04A-UAT-R1 — VISUAL COMPARISON REPORT

All screenshots below were captured during real PostgreSQL-backed live browser E2E runs (`--retries=0`) and visually inspected.

## Evidence Directory
- Restored UAT-R1 screenshots: `docs/integration/screenshots/merge04a_uat_r1/`
- Prior `MERGE-04A` reference screenshots: `docs/integration/screenshots/merge04a/` & `docs/integration/screenshots/int01g/`

## Inspected Restored Screens

| Screen | Viewport | Screenshot File | Visual Inspection Result |
|---|---|---|---|
| **Album Bookshelf (`/album`)** | `1440x900` | `after-album-shelf-desktop.png` | Original `ClothCover` notebooks, auto-collected `Ảnh minh chứng Task` card, `Sổ lưu niệm / Thư viện / Dòng thời gian` capsule, `Tạo album` / `Thêm ảnh` actions, real cover photo rendered cleanly. |
| **Album Open Book (`/album/:id`)** | `1440x900` | `after-album-openbook-desktop.png` | Original 2-page `OpenBookView` spread with real authenticated photos + owner management strip (`Chọn từ thư viện / minh chứng`, `Tải ảnh mới vào sổ`, `Ảnh bìa`, `Đặt bìa`, `Gỡ`). |
| **Shop Hub (`/shop`)** | `1440x900` | `after-shop-hub-desktop.png` | Original `Tiệm LifeQuest` 4-category bar (`Fox`, `Hồ sơ`, `Tin nhắn`, `Album`), 18 Fox items with pastel pedestals, `FOX ATELIER · MẶC THỬ NHANH` frosted dock, `500 Xu` Wallet pill, `Thanh toán` button, `Phòng thử đồ 3D`. |
| **Shop Chat Frames & Backgrounds** | `1440x900` | `after-shop-messages-chat-items-desktop.png` | Original `Trang trí Tin nhắn` cards with mini-chat previews (`Nền Thảo Nguyên Hoàng Hôn` 120 Xu, `Nền Trại Đêm Lấp Lánh` 140 Xu, `Bong Bóng Giấy Nhật Ký` 100 Xu, `Bong Bóng Ngọc Bích` 110 Xu) — all live with `Đổi Xu`. |
| **Checkout / Payment (`/shop/topup`)** | `1440x900` | `after-shop-checkout-desktop.png` | Live atomic Coin Checkout (`230 Xu`, projected balance `210 Xu`, `Xác nhận thanh toán`) above the restored 2-column 6 VND packages + disabled `Thanh toán (Chờ Payment API)`. |
| **Coin Wallet (`/shop/wallet`)** | `1440x900` | `after-shop-wallet-desktop.png` | Original `Ví Xu` ledger showing real PostgreSQL transactions (`-230 Xu`, `-60 Xu`, `+15 Xu`) + frosted dark navy bottom dock (`210 Xu · Dữ liệu máy chủ (LIVE)`). |
| **Wardrobe (`/wardrobe`)** | `1440x900` | `after-wardrobe-wooden-closet-desktop.png` | Original Scandinavian Wooden Closet (`Ngăn kéo`, `Hộc tủ`, `Cá nhân hóa`, botanical leaves) + 3D Fox Dressing Room. |
| **Profile Achievements (Preserved)** | `1440x900` | `after-profile-achievements-preserved-desktop.png` | Preserved `MERGE-04A` `Huy hiệu & Thành tựu thực tế` grid (`2/10` unlocked) with 3D Fox visibly wearing the newly purchased & equipped `Băng đô Thể thao`. |
| **Shop Narrow Viewport** | `900x760` | `after-shop-narrow.png` | Clean 2-column responsive layout, real updated `110 Xu` balance, `Thiếu Xu` pills, zero horizontal overflow. |
