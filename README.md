# Một sào ruộng

Game mô phỏng trồng lúa nước ở đồng bằng Bắc Bộ: làm đất, gieo mạ, cấy, bón phân, giữ nước, gặt, bán thóc và lo chi tiêu trong nhà. Đồ họa pixel, chơi dọc trên điện thoại, một người chơi.

Anh IT về tập làm ruộng. Bác Điền cho bốn vụ, rồi chấm: cấy chưa tốt, cấy tốt, hay nắm vững quy trình.

## Chạy trên máy

Cần Node.js, không phải cài thêm gì.

```
node tools/serve.mjs
```

Mở http://localhost:8080, hoặc địa chỉ in ra màn hình nếu chơi bằng điện thoại cùng Wi-Fi.

Chạy kiểm thử: `node --test`

## Cần biết

- Ván chơi lưu trong trình duyệt của bạn, không gửi đi đâu.
- Nhiều con số (năng suất, giá máy, lượng phân) là ước lượng để chơi. Nguồn nằm trong `data/economy.json`. Làm ruộng thật thì hỏi khuyến nông xã.
