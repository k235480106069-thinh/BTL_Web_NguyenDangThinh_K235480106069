// Gọi API bằng đường dẫn tương đối để đi qua Nginx Reverse Proxy (Same-Origin, không lỗi CORS / Mixed Content)
const API_BASE = "/api/quylop";

const tbody = document.getElementById("student-tbody");
const jsonPreview = document.getElementById("json-preview");
const statusPill = document.getElementById("status-pill");
const searchInput = document.getElementById("search-input");
const minMoneyInput = document.getElementById("min-money-input");
const sortSelect = document.getElementById("sort-select");
const addForm = document.getElementById("add-form");
const formMessage = document.getElementById("form-message");

document.getElementById("api-url-display").textContent = `${window.location.origin}${API_BASE}`;

function formatCurrency(amount) {
  return `${Number(amount || 0).toLocaleString("vi-VN")} đ`;
}

function getRankClass(rank) {
  switch (rank) {
    case "Kim cương": return "rank-diamond";
    case "Vàng": return "rank-gold";
    case "Bạc": return "rank-silver";
    default: return "rank-basic";
  }
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function fetchQuyLop() {
  const params = new URLSearchParams();
  if (searchInput.value.trim()) params.set("search", searchInput.value.trim());
  if (minMoneyInput.value.trim()) params.set("min_money", minMoneyInput.value.trim());
  params.set("sort", sortSelect.value);

  const url = `${API_BASE}?${params.toString()}`;
  statusPill.className = "status-pill";
  statusPill.textContent = "Đang gọi API...";

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    jsonPreview.textContent = JSON.stringify(data, null, 2);

    if (data.ok !== 1) {
      throw new Error(data.msg || "API trả về lỗi");
    }

    // Cập nhật các thẻ thống kê KPI
    document.getElementById("kpi-count").textContent = data.summary.total_students;
    document.getElementById("kpi-total").textContent = formatCurrency(data.summary.total_money);
    document.getElementById("kpi-avg").textContent = formatCurrency(data.summary.avg_money);
    document.getElementById("kpi-top").textContent = data.summary.max_contributor;

    // Hiển thị bảng danh sách sinh viên (dssv)
    if (!data.dssv || data.dssv.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty">Không tìm thấy sinh viên phù hợp với bộ lọc.</td></tr>`;
    } else {
      tbody.innerHTML = data.dssv.map((sv) => `
        <tr>
          <td>${sv.stt}</td>
          <td><strong>${escapeHtml(sv.name)}</strong></td>
          <td><code>${escapeHtml(sv.msv)}</code></td>
          <td><strong>${formatCurrency(sv.money)}</strong></td>
          <td>
            <div class="progress-wrap">
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${Math.min(sv.percent, 100)}%"></div>
              </div>
              <span>${sv.percent}%</span>
            </div>
          </td>
          <td><span class="rank-badge ${getRankClass(sv.rank)}">${escapeHtml(sv.rank)}</span></td>
          <td>${escapeHtml(sv.note)}</td>
        </tr>
      `).join("");
    }

    statusPill.className = "status-pill ok";
    statusPill.textContent = `Kết nối thành công • ${data.summary.updated_at}`;
  } catch (err) {
    statusPill.className = "status-pill error";
    statusPill.textContent = `Lỗi kết nối API: ${err.message}`;
    tbody.innerHTML = `<tr><td colspan="7" class="empty">Không thể tải dữ liệu từ Node-RED API (${escapeHtml(err.message)}).</td></tr>`;
  }
}

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  formMessage.textContent = "Đang gửi dữ liệu...";
  formMessage.style.color = "#0369a1";

  const payload = {
    name: document.getElementById("input-name").value.trim(),
    msv: document.getElementById("input-msv").value.trim(),
    money: Number(document.getElementById("input-money").value),
    note: document.getElementById("input-note").value.trim()
  };

  try {
    const res = await fetch(`${API_BASE}/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok || data.ok !== 1) {
      throw new Error(data.msg || `HTTP ${res.status}`);
    }

    formMessage.textContent = data.msg;
    formMessage.style.color = "#15803d";
    addForm.reset();
    await fetchQuyLop();
  } catch (err) {
    formMessage.textContent = `Lỗi: ${err.message}`;
    formMessage.style.color = "#b91c1c";
  }
});

document.getElementById("btn-fetch").addEventListener("click", fetchQuyLop);
sortSelect.addEventListener("change", fetchQuyLop);
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") fetchQuyLop();
});

document.getElementById("btn-reset").addEventListener("click", async () => {
  try {
    await fetch(`${API_BASE}/reset`, { method: "POST" });
    searchInput.value = "";
    minMoneyInput.value = "";
    sortSelect.value = "desc";
    formMessage.textContent = "Đã khôi phục dữ liệu mẫu ban đầu.";
    formMessage.style.color = "#0369a1";
    await fetchQuyLop();
  } catch (err) {
    formMessage.textContent = `Không thể khôi phục: ${err.message}`;
    formMessage.style.color = "#b91c1c";
  }
});

// Tự động gọi API khi tải trang
fetchQuyLop();
