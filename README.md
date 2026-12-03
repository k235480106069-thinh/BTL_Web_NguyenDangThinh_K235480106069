# BÀI TẬP LỚN

## Thông tin sinh viên

| Hạng mục | Thông tin |
| :--- | :--- |
| **Họ và tên** | Nguyễn Đăng Thịnh |
| **Mã sinh viên** | K235480106069 |
| **Lớp** | K59KMT |
| **Học phần** | Phát triển ứng dụng trên nền web |
| **Tên dự án** | `BTL_Web_NguyenDangThinh_K235480106069` |
| **Kho lưu trữ GitHub** | `https://github.com/k235480106069-thinh/BTL_Web_NguyenDangThinh_K235480106069` |
| **Website 1 (Subdomain 1)** | `https://site1.thinhk59.dpdns.org` |
| **Website 2 (Subdomain 2)** | `https://site2.thinhk59.dpdns.org` |
| **API Endpoint** | `https://site2.thinhk59.dpdns.org/api/quylop` |

---

## Cấu trúc thư mục dự án

```text
BTL_Web_NguyenDangThinh_K235480106069/
├── docker-compose.yml          # Điều phối 5 container: nginx, nodered, mariadb, phpmyadmin, cloudflared
├── .env.example                # Mẫu biến môi trường (copy sang .env để điền Cloudflare Tunnel Token)
├── .gitignore                  # Loại trừ file .env nhạy cảm khi push lên GitHub Public
├── README.md                   # Báo cáo chi tiết Bài tập 1 & Bài tập 2
├── images/                     # Thư mục lưu toàn bộ ảnh chụp màn hình minh chứng (Full-screen)
├── mariadb/
│   └── init.sql                # Script khởi tạo cơ sở dữ liệu mẫu btl_web_thinh
├── nginx/
│   ├── nginx.conf              # Cấu hình tổng thể Nginx
│   └── conf.d/
│       ├── site1.conf          # Virtual Host Website 1
│       └── site2.conf          # Virtual Host Website 2 + Reverse Proxy /api/ -> Node-RED
├── nodered/
│   └── flows.json              # Flow Node-RED định nghĩa RESTful API (/api/quylop)
└── websites/
    ├── site1/                  # Mã nguồn Website 1 (Hồ sơ sinh viên & Kiến trúc hạ tầng)
    │   ├── index.html
    │   └── style.css
    └── site2/                  # Mã nguồn Website 2 (Quản lý Quỹ lớp & Tích hợp Fetch API)
        ├── index.html
        ├── style.css
        └── app.js
```

---

# BÀI TẬP 1: XÂY DỰNG HẠ TẦNG MÁY CHỦ VÀ TRIỂN KHAI ĐA TÊN MIỀN (MULTI-DOMAIN HOSTING)

## 1.1. Thiết lập môi trường hệ điều hành Linux OS

Sử dụng máy ảo **Ubuntu LTS trên nền tảng ảo hóa VMware Workstation** (cấu hình mạng NAT/Bridged đảm bảo kết nối Internet ổn định).

Sau khi khởi tạo và đăng nhập vào máy ảo Ubuntu trên VMware, kiểm tra thông tin hệ điều hành:

```bash
lsb_release -a
uname -a
```

> **Minh chứng bước 1.1 (chụp ảnh full-screen lưu vào `images/01-linux-env.png`):**
> ![Thiết lập môi trường Linux OS](images/01-linux-env.png)

---

## 1.2. Cài đặt Docker và Docker Compose

Thực hiện cài đặt Docker Engine và plugin Docker Compose trên Ubuntu:

```bash
# Cập nhật gói và cài đặt các công cụ cần thiết
sudo apt update && sudo apt install -y ca-certificates curl gnupg

# Thêm khóa GPG chính thức của Docker
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

# Thêm kho lưu trữ Docker
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# Cài đặt Docker Engine & Docker Compose plugin
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Cho phép người dùng hiện tại chạy docker không cần sudo
sudo usermod -aG docker $USER
newgrp docker

# Kiểm tra phiên bản
docker --version
docker compose version
```

> **Minh chứng bước 1.2 (chụp ảnh full-screen lưu vào `images/02-docker-install.png`):**
> ![Cài đặt Docker và Docker Compose](images/02-docker-install.png)

---

## 1.3. Triển khai hệ thống dịch vụ Microservices với `docker-compose.yml`

Hệ thống gồm **05 dịch vụ** chạy đồng thời trong cùng mạng nội bộ `btl_network`:

1. **`nginx`**: Web Server & Reverse Proxy phục vụ 02 website và định tuyến `/api/`.
2. **`nodered`**: Môi trường lập trình hướng luồng xây dựng Backend RESTful API (cổng `1880`).
3. **`mariadb`**: Hệ quản trị cơ sở dữ liệu MariaDB 11.4, tự động nạp bảng dữ liệu mẫu từ `mariadb/init.sql`.
4. **`phpmyadmin`**: Giao diện web quản trị MariaDB (cổng `8088`).
5. **`cloudflared`**: Tạo Cloudflare Tunnel kết nối an toàn dịch vụ nội bộ ra tên miền thực tế trên Internet.

### Tệp cấu hình `docker-compose.yml` tiêu biểu

```yaml
services:
  nginx:
    image: nginx:1.27-alpine
    container_name: btl_thinh_nginx
    restart: unless-stopped
    ports:
      - "8090:80"
      - "8081:8081"
      - "8082:8082"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/conf.d:/etc/nginx/conf.d:ro
      - ./websites/site1:/usr/share/nginx/html/site1:ro
      - ./websites/site2:/usr/share/nginx/html/site2:ro
    depends_on:
      - nodered
    networks:
      - btl_network

  nodered:
    image: nodered/node-red:latest
    container_name: btl_thinh_nodered
    restart: unless-stopped
    environment:
      - TZ=Asia/Ho_Chi_Minh
    ports:
      - "1881:1880"
    volumes:
      - nodered_data:/data
      - ./nodered/flows.json:/data/flows.json
    networks:
      - btl_network

  mariadb:
    image: mariadb:11.4
    container_name: btl_thinh_mariadb
    restart: unless-stopped
    environment:
      MARIADB_ROOT_PASSWORD: ${MARIADB_ROOT_PASSWORD:-RootPass@2026}
      MARIADB_DATABASE: ${MARIADB_DATABASE:-btl_web_thinh}
      MARIADB_USER: ${MARIADB_USER:-thinhnd}
      MARIADB_PASSWORD: ${MARIADB_PASSWORD:-ThinhPass@2026}
    ports:
      - "3306:3306"
    volumes:
      - mariadb_data:/var/lib/mysql
      - ./mariadb/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    networks:
      - btl_network

  phpmyadmin:
    image: phpmyadmin:5.2
    container_name: btl_thinh_phpmyadmin
    restart: unless-stopped
    environment:
      PMA_HOST: mariadb
      PMA_PORT: 3306
    ports:
      - "8088:80"
    depends_on:
      - mariadb
    networks:
      - btl_network

  cloudflared:
    image: cloudflare/cloudflared:latest
    container_name: btl_thinh_cloudflared
    restart: unless-stopped
    command: tunnel --no-autoupdate run
    environment:
      - TUNNEL_TOKEN=${CLOUDFLARE_TUNNEL_TOKEN}
    depends_on:
      - nginx
    networks:
      - btl_network
```

### Khởi chạy hệ thống

```bash
cp .env.example .env
# Mở file .env và dán CLOUDFLARE_TUNNEL_TOKEN thật của bạn vào
nano .env

# Khởi chạy toàn bộ 5 container
docker compose up -d

# Kiểm tra trạng thái các container đang hoạt động
docker compose ps
```

> **Minh chứng trạng thái 5 container (lưu vào `images/03-docker-compose-ps.png`):**
> ![Trạng thái các container Docker Compose](images/03-docker-compose-ps.png)

> **Minh chứng phpMyAdmin kết nối MariaDB (lưu vào `images/04-phpmyadmin.png`):**
> ![Giao diện quản trị cơ sở dữ liệu phpMyAdmin](images/04-phpmyadmin.png)

---

## 1.4. Cấu hình Web Server Nginx (Multi-domain Virtual Host) & Cloudflare Tunnel

### Cấu hình Virtual Host 1 (`nginx/conf.d/site1.conf`)

```nginx
server {
    listen 80;
    listen 8081;
    server_name site1.thinhk59.dpdns.org;

    root /usr/share/nginx/html/site1;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

### Cấu hình Virtual Host 2 (`nginx/conf.d/site2.conf`)

```nginx
server {
    listen 80;
    listen 8082;
    server_name site2.thinhk59.dpdns.org;

    root /usr/share/nginx/html/site2;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    location /api/ {
        proxy_pass http://nodered:1880/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Cấu hình Public Hostname trên Cloudflare Zero Trust Dashboard

Trong **Cloudflare Zero Trust → Networks → Tunnels → Chọn Tunnel → Public Hostname**, thêm 02 bản ghi trỏ vào container `nginx`:

| Subdomain | Domain | Type | URL (Service nội bộ Docker) |
| :--- | :--- | :--- | :--- |
| `site1` | `thinhk59.dpdns.org` | `HTTP` | `nginx:80` |
| `site2` | `thinhk59.dpdns.org` | `HTTP` | `nginx:80` |

> **Minh chứng cấu hình Cloudflare Tunnel (lưu vào `images/05-cloudflare-tunnel.png`):**
> ![Cấu hình Cloudflare Tunnel Public Hostname](images/05-cloudflare-tunnel.png)

> **Minh chứng Website 1 chạy trên tên miền phụ 1 (lưu vào `images/06-website1-domain.png`):**
> ![Website 1 hoạt động trên tên miền thật](images/06-website1-domain.png)

> **Minh chứng Website 2 chạy trên tên miền phụ 2 (lưu vào `images/07-website2-domain.png`):**
> ![Website 2 hoạt động trên tên miền thật](images/07-website2-domain.png)

---

## 1.5. Tổng kết và bài học kinh nghiệm (Bài tập 1)

### Các lỗi kỹ thuật đã gặp và cách khắc phục
1. **Lỗi Cloudflare Tunnel báo `502 Bad Gateway`**:
   - *Nguyên nhân*: Cấu hình URL đích trên Cloudflare Zero Trust là `localhost:80` thay vì `nginx:80`. Do `cloudflared` chạy trong container độc lập, `localhost` bên trong container không trỏ tới container `nginx`.
   - *Khắc phục*: Đặt tất cả container chung mạng Docker `btl_network` và cấu hình Service URL trên Cloudflare là `http://nginx:80`.
2. **Lỗi Nginx trả về sai website (cả 2 tên miền đều ra Website 1)**:
   - *Nguyên nhân*: Khai báo `server_name` trong `site1.conf` và `site2.conf` không khớp chính xác với tên miền phụ đã tạo trên Cloudflare, khiến Nginx rơi về block mặc định đầu tiên.
   - *Khắc phục*: Kiểm tra lại `server_name` khớp tuyệt đối với subdomain trên Cloudflare và chạy `docker exec btl_thinh_nginx nginx -t` để kiểm tra cú pháp trước khi reload.
3. **Lỗi quyền ghi volume của container `nodered`**:
   - *Nguyên nhân*: Khi mount trực tiếp toàn bộ thư mục host vào `/data`, user `node-red` (UID `1000`) không có quyền ghi file cấu hình nội bộ.
   - *Khắc phục*: Sử dụng named volume `nodered_data:/data` cho dữ liệu hệ thống của Node-RED và chỉ mount riêng tệp `./nodered/flows.json:/data/flows.json`.

### Kiến thức rút ra
- Hiểu rõ cơ chế cô lập dịch vụ, mạng nội bộ (Bridge Network) và quản lý vòng đời container bằng Docker Compose.
- Nắm vững cách hoạt động của Name-based Virtual Hosting trong Nginx khi định tuyến nhiều tên miền trên cùng một cổng `80`.
- Biết cách triển khai dịch vụ nội bộ ra Internet an toàn với HTTPS tự động thông qua Cloudflare Tunnel mà không cần IP tĩnh hay mở port router.

---

# BÀI TẬP 2: XÂY DỰNG VÀ TÍCH HỢP DỊCH VỤ API (KẾ THỪA HẠ TẦNG BÀI TẬP 1)

## 2.1. Phát triển Backend RESTful API bằng Node-RED

Hệ thống Backend API được xây dựng trên **Node-RED** (`nodered/flows.json`), kết hợp các node `http in` → `function` → `http response`, cung cấp 03 endpoint cho bài toán **Quản lý Quỹ lớp & Xếp hạng Đóng góp Sinh viên**:

- **`GET /api/quylop`**: Hỗ trợ tham số truy vấn `?search=...&min_money=...&sort=desc|asc`.
  - **Thuật toán trong node `function`**:
    1. Lọc danh sách sinh viên theo từ khóa (họ tên hoặc mã sinh viên) và mức tiền tối thiểu.
    2. Sắp xếp tăng dần hoặc giảm dần theo số tiền đóng góp.
    3. Tính tổng quỹ (`total_money`), mức đóng trung bình (`avg_money`), tìm người đóng góp cao nhất (`max_contributor`).
    4. Tính tỷ trọng đóng góp phần trăm (`percent`) của từng sinh viên so với tổng quỹ và phân loại hạng (`Kim cương` ≥ 450.000đ, `Vàng` ≥ 350.000đ, `Bạc` ≥ 250.000đ, còn lại `Cơ bản`).
- **`POST /api/quylop/add`**: Kiểm tra dữ liệu đầu vào (`name`, `msv`, `money > 0`); nếu trùng mã sinh viên sẽ cộng dồn số tiền đóng góp, nếu mới sẽ thêm vào danh sách lưu trên `flow` context.
- **`POST /api/quylop/reset`**: Khôi phục danh sách dữ liệu mẫu ban đầu.

### Định dạng JSON phản hồi mẫu từ `GET /api/quylop`

```json
{
  "ok": 1,
  "msg": "thành công",
  "author": {
    "name": "Nguyễn Đăng Thịnh",
    "msv": "K235480106069",
    "class": "K59KMT",
    "course": "Lập trình Web"
  },
  "summary": {
    "total_students": 6,
    "total_money": 2200000,
    "avg_money": 366667,
    "max_contributor": "Nguyễn Đăng Thịnh (500.000 đ)"
  },
  "dssv": [
    {
      "stt": 1,
      "name": "Nguyễn Đăng Thịnh",
      "msv": "K235480106069",
      "money": 500000,
      "note": "Đóng đủ học kỳ 1 & 2",
      "rank": "Kim cương",
      "percent": 22.73
    }
  ]
}
```

> **Minh chứng luồng Flow Node-RED (lưu vào `images/08-nodered-flow.png`):**
> ![Luồng xử lý API trong Node-RED](images/08-nodered-flow.png)

> **Minh chứng truy cập trực tiếp Endpoint API qua tên miền thật (lưu vào `images/09-api-json-browser.png`):**
> ![Kết quả JSON phản hồi từ API qua tên miền thật](images/09-api-json-browser.png)

---

## 2.2. Định tuyến API qua Nginx Reverse Proxy

Để trang web chạy trên HTTPS (`https://site2.thinhk59.dpdns.org`) gọi được API mà **không gặp lỗi CORS (Cross-Origin Resource Sharing)** và **không gặp lỗi Mixed Content** (gọi `http://...:1880` từ trang `https://`), Nginx được cấu hình Reverse Proxy cho đường dẫn `/api/` trong `nginx/conf.d/site2.conf`:

```nginx
location /api/ {
    proxy_pass http://nodered:1880/api/;
    proxy_http_version 1.1;

    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    add_header 'Access-Control-Allow-Origin' '*' always;
    add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS' always;
    add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;
}
```

Khi đó, mọi yêu cầu từ trình duyệt tới `https://site2.thinhk59.dpdns.org/api/quylop` sẽ đi qua Cloudflare (HTTPS) → Nginx → Node-RED (`http://nodered:1880/api/quylop`) hoàn toàn trong suốt với người dùng.

---

## 2.3. Tích hợp Frontend bằng JavaScript (`fetch` API)

Đoạn mã tiêu biểu trong `websites/site2/app.js` gửi yêu cầu bất đồng bộ bằng `fetch()`, nhận JSON và hiển thị trực quan lên bảng thống kê, thẻ KPI và khung JSON:

```javascript
const API_BASE = "/api/quylop";

async function fetchQuyLop() {
  const params = new URLSearchParams();
  if (searchInput.value.trim()) params.set("search", searchInput.value.trim());
  if (minMoneyInput.value.trim()) params.set("min_money", minMoneyInput.value.trim());
  params.set("sort", sortSelect.value);

  const response = await fetch(`${API_BASE}?${params.toString()}`, {
    method: "GET",
    headers: { Accept: "application/json" }
  });
  const data = await response.json();

  if (data.ok === 1) {
    // Hiển thị thống kê KPI và danh sách sinh viên (data.dssv) lên DOM
    renderDashboard(data);
  }
}
```

> **Minh chứng giao diện Website 2 hiển thị dữ liệu từ API (lưu vào `images/10-frontend-api-result.png`):**
> ![Website 2 tích hợp và hiển thị kết quả API từ Node-RED](images/10-frontend-api-result.png)

---

## 2.4. Tổng kết và bài học kinh nghiệm (Bài tập 2)

### Các lỗi kỹ thuật đã gặp và cách khắc phục
1. **Lỗi Mixed Content & CORS khi gọi trực tiếp cổng `1880`**:
   - *Nguyên nhân*: Khi mở Website 2 qua giao thức `https://` của Cloudflare nhưng JavaScript lại gọi trực tiếp `http://<ip>:1880/api/quylop`, trình duyệt chặn request vì vi phạm chính sách bảo mật Mixed Content và khác nguồn gốc (Cross-Origin).
   - *Khắc phục*: Sử dụng Nginx Reverse Proxy với `location /api/` trỏ về `http://nodered:1880/api/`, đồng thời trong `app.js` chỉ dùng đường dẫn tương đối `const API_BASE = "/api/quylop"` để đảm bảo luôn cùng giao thức và cùng tên miền (Same-Origin).
2. **Lỗi mất đường dẫn `/api/` khi cấu hình `proxy_pass`**:
   - *Nguyên nhân*: Viết `proxy_pass http://nodered:1880/;` (có dấu `/` ở cuối nhưng thiếu `/api/`) khiến Nginx cắt mất tiền tố `/api/` trước khi chuyển sang Node-RED, dẫn tới lỗi `404 Not Found`.
   - *Khắc phục*: Ghi rõ `proxy_pass http://nodered:1880/api/;` tương ứng với `location /api/`.
3. **Lỗi hiển thị tiếng Việt có dấu bị lỗi font trong JSON**:
   - *Nguyên nhân*: Thiếu tham số `charset=utf-8` trong header phản hồi của Node-RED.
   - *Khắc phục*: Thiết lập rõ `msg.headers = { "Content-Type": "application/json; charset=utf-8" }` trong node `function` và bật `charset utf-8;` trong `nginx.conf`.

### Kiến thức rút ra
- Thành thạo quy trình xây dựng RESTful API chuẩn JSON trên Node-RED và thiết kế thuật toán xử lý dữ liệu phía máy chủ.
- Hiểu rõ vai trò quan trọng của Reverse Proxy trong kiến trúc Web hiện đại giúp hợp nhất Frontend và Backend dưới một tên miền HTTPS duy nhất, loại bỏ lỗi CORS/Mixed Content.
- Biết cách sử dụng `fetch()` API bất đồng bộ (`async/await`) để kết nối Frontend với Backend và kiểm thử request/response bằng Chrome DevTools (tab Network).
