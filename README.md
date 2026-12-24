# Phòng học giải phẫu 3D

Trang web tĩnh, mở được trên điện thoại. Cơ thể người đúng tỷ lệ ở lớp da: xoay, phóng to, chạm để xem tên vùng (Việt, Latinh, Anh), tô màu vùng và câu hỏi tìm vùng.

- `index.html`, `style.css`, `app.js`: trang và cảnh 3D (three.js 0.180.0 tải từ jsDelivr).
- `motion.js`: các động tác khớp, dáng đi.
- `drive.js`: điều khiển nhân vật bằng cần ảo hoặc bàn phím.
- `talk.js`: hai nhân vật trò chuyện. Trên claude.ai dùng Claude, ở nơi khác dùng mô hình miễn phí của OpenRouter do người xem tự kết nối, không có khóa nào trong mã.
- `regions.js`: tên và ghi chú của từng vùng, sửa chữ ở đây.
- `data/female.json`, `data/male.json`: hình nữ và nam chỉnh được vóc dáng, đã mặc đồ thể thao.
- `data/body.json`: hình nam từ ảnh cộng hưởng từ, đã mặc quần đùi.
- `data/rig.json`: khung xương rút gọn và trọng số để cử động.
- `tools/`: các bước tạo dữ liệu, chạy theo thứ tự `skin.py`, `regions.py`, `makehuman.py`, `look.py` (ảnh da, tóc, mắt), `clothes.py`.

Chạy thử trên máy: `python3 -m http.server`, rồi mở http://localhost:8000

## Nguồn dữ liệu và giấy phép

BodyParts3D 3.0, © The Database Center for Life Science. DBCLS hiện cấp phép [CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html). Bản sao dùng ở đây lấy từ [Kevin-Mattheus-Moerman/BodyParts3D](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D), ghi [CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en). `data/body.json` là bản chỉnh sửa (giữ mặt ngoài của da, giảm tam giác, chia vùng) và được chia sẻ theo CC BY-SA.

Hình nam và nữ chỉnh được: lưới, khung xương, ảnh da, tóc, lông mày, lông mi và mắt của [MakeHuman](https://github.com/makehumancommunity/makehuman), CC0 (xem LICENSE.md mục C của họ). Tóc và ảnh lấy từ gói `makehuman-data` 1.1.1 của Ubuntu. Phần da dưới quần áo được tô phẳng.

## Giới hạn

Hình MRI là một nam trưởng thành, không đại diện cho mọi người, không có vành tai và tóc. Hình chỉnh được do họa sĩ dựng, không phải số đo của người thật. Cả ba hình luôn mặc đồ thể thao, bề mặt dưới vải đã được làm trơn. Ranh giới vùng là gần đúng. Nội dung cần giảng viên duyệt trước khi dùng để dạy.
