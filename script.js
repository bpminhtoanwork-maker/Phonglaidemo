let isRegisterMode = false;
let myChart = null;
let bookings = JSON.parse(localStorage.getItem('homestayData')) || [];

// 1. XỬ LÝ AUTH (Giữ nguyên)
function switchAuth(isReg) {
    isRegisterMode = isReg;
    document.getElementById('auth-title').innerText = isReg ? "ĐĂNG KÝ TÀI KHOẢN" : "ĐĂNG NHẬP HỆ THỐNG";
    document.getElementById('auth-btn').innerText = isReg ? "Tạo Tài Khoản" : "Vào Hệ Thống";
    document.getElementById('auth-switch').innerHTML = isReg ? 
        `Đã có tài khoản? <a href="#" onclick="switchAuth(false)">Đăng nhập</a>` : 
        `Chưa có tài khoản? <a href="#" onclick="switchAuth(true)">Đăng ký ngay</a>`;
}

function handleAuth() {
    const phone = document.getElementById('auth-phone').value;
    const pass = document.getElementById('auth-pass').value;
    const msg = document.getElementById('auth-msg');
    let accounts = JSON.parse(localStorage.getItem('homestayAccounts')) || {};
    if (!phone || !pass) { msg.innerText = "Vui lòng nhập đủ thông tin!"; return; }
    if (isRegisterMode) {
        if (accounts[phone]) msg.innerText = "Số điện thoại đã tồn tại!";
        else { accounts[phone] = pass; localStorage.setItem('homestayAccounts', JSON.stringify(accounts)); alert("Thành công!"); switchAuth(false); }
    } else {
        if (accounts[phone] && accounts[phone] === pass) { sessionStorage.setItem('isLoggedIn', 'true'); showApp(); }
        else msg.innerText = "Sai thông tin!";
    }
}

// 2. LOGIC TÍNH TIỀN (QUAN TRỌNG)
function calculateStayPrice(checkIn, checkOut, manualPrice) {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const nights = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    
    if (nights <= 0) return { total: 0, nights: 0 };

    let total = 0;
    if (manualPrice && manualPrice > 0) {
        // Nếu có giá thủ công, lấy giá đó nhân số đêm
        total = manualPrice * nights;
    } else {
        // Nếu tự động: Duyệt qua từng đêm để tính giá
        let tempDate = new Date(start);
        for (let i = 0; i < nights; i++) {
            const dayOfWeek = tempDate.getDay(); // 0: Chủ Nhật, 6: Thứ Bảy
            if (dayOfWeek === 6) {
                total += 1500000; // Thứ 7 giá 1.5tr
            } else {
                total += 1200000; // T2-T6 và CN giá 1.2tr
            }
            tempDate.setDate(tempDate.getDate() + 1);
        }
    }
    return { total, nights };
}

// 3. LƯU BOOKING
document.getElementById('bookingForm').onsubmit = function(e) {
    e.preventDefault();
    const index = parseInt(document.getElementById('editIndex').value);
    const checkIn = document.getElementById('checkIn').value;
    const checkOut = document.getElementById('checkOut').value;
    const mPrice = parseFloat(document.getElementById('manualPrice').value);

    const calc = calculateStayPrice(checkIn, checkOut, mPrice);
    
    if (calc.nights <= 0) { alert("Ngày Check-out phải sau ngày Check-in!"); return; }

    const data = {
        name: document.getElementById('guestName').value,
        phone: document.getElementById('guestPhone').value,
        room: document.getElementById('roomNumber').value,
        in: checkIn,
        out: checkOut,
        manualPrice: mPrice || null,
        nights: calc.nights,
        totalPrice: calc.total
    };

    if (index === -1) bookings.push(data);
    else bookings[index] = data;

    localStorage.setItem('homestayData', JSON.stringify(bookings));
    this.reset();
    document.getElementById('editIndex').value = "-1";
    document.getElementById('submitBtn').innerText = "Lưu Đặt Phòng";
    alert(`Đã lưu! Tổng: ${calc.nights} đêm - ${calc.total.toLocaleString()}đ`);
    updateUI();
};

// 4. CẬP NHẬT GIAO DIỆN & FILTER
function updateUI() {
    const filter = document.getElementById('filterDate').value;
    const tbody = document.querySelector('#bookingTable tbody');
    tbody.innerHTML = '';
    const today = new Date().toISOString().split('T')[0];

    let revenue = 0;
    let occupancyCount = 0;

    bookings.forEach((b, index) => {
        const isOccupying = today >= b.in && today < b.out;
        if (filter === 'today' && !isOccupying) return;

        revenue += b.totalPrice;
        if (isOccupying) occupancyCount++;

        tbody.innerHTML += `<tr>
            <td><b>${b.room}</b></td>
            <td>${b.name}<br><small>${b.phone}</small></td>
            <td>${b.in} ➜ ${b.out}</td>
            <td>${b.nights} đêm</td>
            <td>${b.totalPrice.toLocaleString()}đ</td>
            <td>
                <button class="btn-edit" onclick="editBooking(${index})">Sửa</button>
                <button class="btn-del" onclick="deleteBooking(${index})">Xoá</button>
            </td>
        </tr>`;
    });

    document.getElementById('totalB').innerText = bookings.length;
    document.getElementById('totalR').innerText = revenue.toLocaleString() + 'đ';
    document.getElementById('totalO').innerText = Math.round((occupancyCount / 10) * 100) + "%";
    initChart();
}

// 5. CHỨC NĂNG PHỤ
function deleteBooking(index) {
    if(confirm("Xoá booking này?")) { bookings.splice(index, 1); localStorage.setItem('homestayData', JSON.stringify(bookings)); updateUI(); }
}

function editBooking(index) {
    const b = bookings[index];
    document.getElementById('guestName').value = b.name;
    document.getElementById('guestPhone').value = b.phone;
    document.getElementById('roomNumber').value = b.room;
    document.getElementById('checkIn').value = b.in;
    document.getElementById('checkOut').value = b.out;
    document.getElementById('manualPrice').value = b.manualPrice || "";
    document.getElementById('editIndex').value = index;
    document.getElementById('submitBtn').innerText = "Cập Nhật Booking";
    openTab('input-tab');
}

function initChart() {
    const ctx = document.getElementById('myChart').getContext('2d');
    if(myChart) myChart.destroy();
    const chartData = {};
    bookings.forEach(b => { chartData[b.in] = (chartData[b.in] || 0) + b.totalPrice; });
    myChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: Object.keys(chartData).sort(),
            datasets: [{ label: 'Doanh thu (VNĐ)', data: Object.values(chartData), borderColor: '#1a73e8', tension: 0.3, fill: true, backgroundColor: 'rgba(26, 115, 232, 0.1)' }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
}

function openTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    event.currentTarget.classList.add('active');
    if(tabId === 'report-tab') updateUI();
}

function showApp() { document.getElementById('auth-overlay').style.display = 'none'; document.getElementById('main-content').style.display = 'block'; updateUI(); }
function logout() { sessionStorage.clear(); location.reload(); }
window.onload = () => { if(sessionStorage.getItem('isLoggedIn') === 'true') showApp(); };