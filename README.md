# Đường Đua Gọi Tên Học Sinh — Nhảy Bao Bố Sân Trường

Ứng dụng Web hỗ trợ giáo viên gọi tên học sinh kiểm tra bài cũ / hoạt động đầu giờ qua trò chơi **Đua Nhảy Bao Bố 2D** sinh động trên máy chiếu lớp học (Desktop) và điện thoại cầm tay (Mobile). Hoạt động thuần **Client-side**, siêu nhẹ và **chạy Offline 100% không cần mạng Internet**.

## Trải nghiệm & Tải về cho Giáo viên

- **Mở trực tuyến & Tự lưu Offline PWA (Máy tính / Điện thoại):**
  👉 **https://nguyenkhoahuan4391-lgtm.github.io/duong-dua-goi-ten-hoc-sinh/**
  *(Chỉ cần mở đường dẫn trên 1 lần khi có mạng, trình duyệt sẽ tự động lưu đệm toàn bộ ứng dụng qua Service Worker `sw.js` để dùng Offline tại lớp học không cần Wi-Fi/4G).*
- **Bản 1 tệp `.html` độc lập 100% cho USB / Máy chiếu chưa từng có mạng:**
  Chạy `npm run build` để xuất tệp `DuongDuaGoiTen_Offline.html` (~740 KB, đóng gói sẵn toàn bộ Font tiếng Việt, giao diện, âm thanh và bộ đọc Excel `.xlsx`/`.csv` trong 1 tệp duy nhất — bấm đúp mở trực tiếp bằng Chrome / Edge / Cốc Cốc).

![Mã QR Ứng Dụng](./QR_DuongDuaGoiTen.svg)

## Tính năng nổi bật

1. **Tự động xếp danh sách A–Z chuẩn Sổ điểm Việt Nam**: Tự sắp xếp theo **Tên → Họ → Tên đệm** (`a, ă, â, b, c, d, đ...`) ngay khi thêm mới hoặc nhập từ Excel.
2. **Nhập học sinh siêu tốc từ Excel / CSV**: Tự nhận diện cột `Họ và tên` hoặc tự gộp 2 cột `Họ đệm` + `Tên` (chuẩn VNEDU / SMAS), tự bỏ qua dòng tiêu đề, cột STT và lọc trùng tên. Có sẵn nút tải **File mẫu `.xlsx`**.
3. **Quản lý nhiều lớp & Lưu tự động (`localStorage`)**: Chuyển lớp 1 chạm, theo dõi vòng gọi (*"Mỗi bạn chỉ được gọi 1 lần trong vòng"*), nút **Làm mới vòng**, và **Sao lưu / Khôi phục `.json`** để đồng bộ giữa máy tính và điện thoại.
4. **Đường đua Nhảy Bao Bố 2D kịch tính đến giây cuối (60 FPS)**:
   - Chờ tại vạch cho đến khi giáo viên bấm **`Xuất phát`** (hỗ trợ cả phím `Space` / `Enter` / bút trình chiếu).
   - Xung lực bứt tốc, lội ngược dòng, trượt vỏ chuối và rướn người cán đích sát nút (**Photo-Finish**) gay cấn từ đầu tới sát vạch đích.
   - Thuật toán xáo trộn chuẩn mật mã **`crypto.getRandomValues` (CSPRNG)** đảm bảo xác suất công bằng tuyệt đối.
5. **Chế độ Trình chiếu & Trò Cưng kín đáo**:
   - Bật **Chế độ trình chiếu** để ẩn hoàn toàn nút `Trò Cưng` trên màn hình máy chiếu.
   - Hỗ trợ chọn/bỏ ngầm trực tiếp trên danh sách lớp bằng **`Alt + Click`** (máy tính) hoặc **nhấn giữ 1 giây vào STT** (điện thoại), phím tắt **`Alt + T`**.

## Phát triển từ mã nguồn

```bash
npm install
npm run dev     # Chạy môi trường phát triển
npm run build   # Đóng gói dist/, web/ và xuất tệp DuongDuaGoiTen_Offline.html
```
