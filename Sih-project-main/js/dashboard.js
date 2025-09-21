// =======================
// Global Variables
// =======================
let powerChart = null;
let adminAlertCount = 0;
let userAlertCount = 0;

const API_URL = "https://ecomlancers.com/Sih_Api/fetch_data";
const ABNORMAL_API_URL = "https://ecomlancers.com/Sih_Api/abnormal_activity";
const ALERTS_API_URL = "https://ecomlancers.com/Sih_Api/alerts";

// =======================
// Load Chart.js dynamically
// =======================
let chartJsLoadPromise = null;
function loadChartJs() {
  if (typeof Chart !== "undefined") return Promise.resolve();
  if (chartJsLoadPromise) return chartJsLoadPromise;
  chartJsLoadPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/chart.js";
    s.onload = resolve;
    s.onerror = () => reject("Chart.js failed to load");
    document.head.appendChild(s);
  });
  return chartJsLoadPromise;
}

// =======================
// Fetch Power Readings
// =======================
async function fetchPowerReadings() {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: 1 })
    });
    const data = await res.json();
    if (!data || data.code !== 200 || !data.data) return [];
    return Array.isArray(data.data) ? data.data : JSON.parse(data.data);
  } catch (err) {
    console.error("Fetch error:", err);
    return [];
  }
}

// =======================
// Fetch Abnormal Activity
// =======================
async function fetchAbnormalActivity() {
  try {
    const res = await fetch(ABNORMAL_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: 1 })
    });
    const data = await res.json();
    if (!data || data.code !== 200 || !data.data) return [];
    return Array.isArray(data.data) ? data.data : JSON.parse(data.data);
  } catch (err) {
    console.error("Abnormal activity fetch error:", err);
    return [];
  }
}

// =======================
// Fetch Alerts
// =======================
async function fetchAlerts() {
  try {
    const res = await fetch(ALERTS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: 1 })
    });
    const data = await res.json();
    if (!data || data.code !== 200 || !data.data) return [];
    return Array.isArray(data.data) ? data.data : JSON.parse(data.data);
  } catch (err) {
    console.error("Alerts fetch error:", err);
    return [];
  }
}

// =======================
// Update Chart & Numeric Readings
// =======================
async function updateLiveData() {
  await loadChartJs();
  const readings = await fetchPowerReadings();
  if (!readings.length) return;

  const last10 = readings.slice(-10);
  const labels = last10.map(r => r.created_at.split(" ")[1] || r.created_at);
  const voltage = last10.map(r => +r.voltage || 0);
  const current = last10.map(r => +r.current || 0);
  const power   = last10.map(r => +r.power || 0);

  const ctx = document.getElementById("powerChart").getContext("2d");
  if (powerChart) powerChart.destroy();
  powerChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        { label:"Voltage (V)", data: voltage, borderColor:"#f59e0b", backgroundColor:"rgba(245,158,11,0.2)", fill:true, tension:0.3 },
        { label:"Current (A)", data: current, borderColor:"#10b981", backgroundColor:"rgba(16,185,129,0.2)", fill:true, tension:0.3 },
        { label:"Power (W)",   data: power,   borderColor:"#06b6d4", backgroundColor:"rgba(6,182,212,0.2)", fill:true, tension:0.3 }
      ]
    },
    options: {
      responsive:true,
      animation:false,
      plugins:{ legend:{ labels:{ color:"#eaf4ff" } } },
      scales:{ x:{ ticks:{ color:"#aab6c4" } }, y:{ ticks:{ color:"#aab6c4" }, beginAtZero:true } }
    }
  });

  const latest = last10[last10.length - 1];
  document.getElementById("voltageReading").textContent = (latest.voltage || "--") + " V";
  document.getElementById("currentReading").textContent = (latest.current || "--") + " A";
  document.getElementById("powerReading").textContent   = (latest.power   || "--") + " W";
}

// =======================
// Update Admin Violation Logs
// =======================
async function updateViolationLogs() {
  const violations = await fetchAbnormalActivity();
  const tableBody = document.querySelector("#violationsTable tbody");
  if (!tableBody) return;

  tableBody.innerHTML = "";

  violations.slice(-10).reverse().forEach(v => {
    const time = new Date(v.created_at).toLocaleString();
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${v.id}</td>
      <td>${v.device_id}</td>
      <td>${v.violation_type || "Unknown"}</td>
      <td>${time}</td>
    `;
    tableBody.appendChild(row);
  });

  if (violations.length > adminAlertCount) {
    const newCount = violations.length - adminAlertCount;
    adminAlertCount = violations.length;
    updateBadge("admin", adminAlertCount);
    showNotification(`New Admin Violations: ${newCount}`);
    playAdminBeep();
  }
}

// =======================
// Update User Violation Logs
// =======================
async function updateUserViolationLogs() {
  const violations = await fetchAbnormalActivity();
  const tableBody = document.querySelector("#userViolationsTable tbody");
  if (!tableBody) return;

  tableBody.innerHTML = "";

  violations.slice(-10).reverse().forEach(v => {
    const time = new Date(v.created_at).toLocaleString();
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${v.id}</td>
     
      <td>${time}</td>
    `;
     // <td>${v.violation_type || "Unknown"}</td>
    tableBody.appendChild(row);
  });

  if (violations.length > userAlertCount) {
    const newCount = violations.length - userAlertCount;
    userAlertCount = violations.length;
    updateBadge("user", userAlertCount);
    showNotification(`New User Violations: ${newCount}`);
    playUserBeep();
  }
}

// =======================
// Update Admin & User Alerts
// =======================
async function updateAlerts() {
  const alerts = await fetchAlerts();

  // Admin Alerts
  const adminTable = document.querySelector("#adminAlertsTable tbody");
  if (adminTable) {
    adminTable.innerHTML = "";
    alerts.slice(-10).reverse().forEach(a => {
      const time = new Date(a.created_at).toLocaleString();
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${a.id}</td>
        <td>${a.alert_type || "Unknown"}</td>
        <td>${a.device_id}</td>
        <td>${time}</td>
      `;
      adminTable.appendChild(row);
    });
  }

  // User Alerts
  const userTable = document.querySelector("#userAlertsTable tbody");
  if (userTable) {
    userTable.innerHTML = "";
    alerts.slice(-10).reverse().forEach(a => {
      const time = new Date(a.created_at).toLocaleString();
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${a.id}</td>
        <td>${a.alert_type || "Unknown"}</td>
        <td>${a.device_id}</td>
        <td>${time}</td>
      `;
      userTable.appendChild(row);
    });
  }
}

// =======================
// Notifications & Badges
// =======================
function showNotification(msg) {
  const container = document.getElementById("notificationContainer");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

function updateBadge(panel, count) {
  const navLink = document.querySelector(`.topnav a[data-page="${panel}"]`);
  if (!navLink) return;
  let badge = navLink.querySelector(".badge");
  if (!badge) {
    badge = document.createElement("span");
    badge.className = "badge";
    navLink.appendChild(badge);
  }
  badge.textContent = count;
}

// =======================
// Beep Sounds
// =======================
function playUserBeep() { const s=document.getElementById("userBeep"); if(s){s.currentTime=0;s.play();} }
function playAdminBeep(){ const s=document.getElementById("adminBeep"); if(s){s.currentTime=0;s.play();} }

// =======================
// Login / Logout
// =======================
document.getElementById("adminLoginForm")?.addEventListener("submit", e=>{
  e.preventDefault();
  const user = document.getElementById("adminUser").value;
  const pass = document.getElementById("adminPass").value;
  if(user==="admin" && pass==="1234"){
    alert("Admin logged in!");
    document.getElementById("adminLogin").style.display="none";
    document.getElementById("adminContent").style.display="block";
    updateViolationLogs();
    updateAlerts();
    setInterval(updateViolationLogs, 5000);
    setInterval(updateAlerts, 5000);
  } else alert("Invalid credentials (admin/1234)");
});

document.getElementById("userLoginForm")?.addEventListener("submit", e=>{
  e.preventDefault();
  const user = document.getElementById("userNameLogin").value;
  const pass = document.getElementById("userPassLogin").value;
  if(user==="user" && pass==="1234"){
    alert("User logged in!");
    document.getElementById("userLogin").style.display="none";
    document.getElementById("userContent").style.display="block";
    updateUserViolationLogs();
    updateAlerts();
    setInterval(updateUserViolationLogs, 5000);
    setInterval(updateAlerts, 5000);
  } else alert("Invalid credentials (user/1234)");
});

document.getElementById("adminLogoutBtn")?.addEventListener("click", ()=>{
  alert("Admin logged out!");
  window.location.reload();
});
document.getElementById("userLogoutBtn")?.addEventListener("click", ()=>{
  alert("User logged out!");
  window.location.reload();
});

// =======================
// Add Users (Admin)
// =======================
document.getElementById("addUserForm")?.addEventListener("submit", e=>{
  e.preventDefault();
  const name = document.getElementById("userName").value;
  const email = document.getElementById("userEmail").value;
  const role = document.getElementById("userRole").value;
  const row = document.createElement("tr");
  row.innerHTML = `<td>${name}</td><td>${email}</td><td>${role}</td>`;
  document.querySelector("#usersTable tbody").appendChild(row);
  e.target.reset();
});

// =======================
// Navbar Navigation
// =======================
document.addEventListener("DOMContentLoaded", ()=>{
  document.querySelectorAll(".topnav a[data-page]").forEach(link=>{
    link.addEventListener("click", e=>{
      e.preventDefault();
      document.querySelectorAll(".topnav a").forEach(a=>a.classList.remove("active"));
      link.classList.add("active");
      document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
      document.getElementById(link.dataset.page)?.classList.add("active");
    });
  });
  updateLiveData();
  setInterval(updateLiveData,5000);
});
