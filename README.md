# Phòng học giải phẫu 3D

Trang web tĩnh, mở được trên điện thoại. Cơ thể người đúng tỷ lệ ở lớp da: xoay, phóng to, chạm để xem tên vùng (Việt, Latinh, Anh), tô màu vùng và câu hỏi tìm vùng.

- `index.html`, `style.css`, `app.js`: trang và cảnh 3D (three.js 0.180.0 tải từ jsDelivr).
- `regions.js`: tên và ghi chú của từng vùng, sửa chữ ở đây.
- `data/body.json`: hình cơ thể đã làm nhẹ.
- `tools/`: các bước tạo `data/body.json` từ dữ liệu gốc (`skin.py` rồi `regions.py`).

Chạy thử trên máy: `python3 -m http.server`, rồi mở http://localhost:8000

## Nguồn dữ liệu và giấy phép

BodyParts3D 3.0, © The Database Center for Life Science. DBCLS hiện cấp phép [CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html). Bản sao dùng ở đây lấy từ [Kevin-Mattheus-Moerman/BodyParts3D](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D), ghi [CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en). `data/body.json` là bản chỉnh sửa (giữ mặt ngoài của da, giảm tam giác, chia vùng) và được chia sẻ theo CC BY-SA.

## Giới hạn

Một cơ thể nam trưởng thành, không đại diện cho mọi người. Lớp da không có vành tai và tóc. Ranh giới vùng là gần đúng. Nội dung cần giảng viên duyệt trước khi dùng để dạy.
