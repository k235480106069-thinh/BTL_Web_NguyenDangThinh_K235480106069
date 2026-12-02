-- Cơ sở dữ liệu khởi tạo cho Bài tập lớn Lập trình Web
-- Sinh viên: Nguyễn Đăng Thịnh - K235480106069

CREATE DATABASE IF NOT EXISTS btl_web_thinh
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE btl_web_thinh;

CREATE TABLE IF NOT EXISTS quy_lop (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ho_ten VARCHAR(100) NOT NULL,
  ma_sv VARCHAR(20) NOT NULL UNIQUE,
  so_tien INT NOT NULL DEFAULT 0,
  ghi_chu VARCHAR(255),
  ngay_dong DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO quy_lop (ho_ten, ma_sv, so_tien, ghi_chu) VALUES
  ('Nguyễn Đăng Thịnh', 'K235480106069', 500000, 'Đóng đủ học kỳ 1 & 2'),
  ('Trần Minh Quân', 'K235480106012', 420000, 'Đóng quỹ lớp + hoạt động ngoại khóa'),
  ('Lê Thị Hương', 'K235480106025', 350000, 'Đóng đủ học kỳ 1'),
  ('Phạm Đức Anh', 'K235480106038', 280000, 'Đóng đợt 1'),
  ('Hoàng Gia Bảo', 'K235480106041', 200000, 'Đóng đợt 1'),
  ('Vũ Ngọc Lan', 'K235480106055', 450000, 'Đóng đủ học kỳ 1 & 2');
