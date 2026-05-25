/**
 * app.js — DermAI frontend logic
 * Handles: upload, drag-drop, prediction, history, download report
 */

/* ═══════════════════════════════════════════════════════
   CONFIG
   ═══════════════════════════════════════════════════════ */
const API_BASE = "http://127.0.0.1:8000";
/* ═══════════════════════════════════════════════════════
   STATE
   ═══════════════════════════════════════════════════════ */
let selectedFile = null;
let lastResult = null;   // last prediction response
let originalDataURL = null; // data URL of uploaded image for download
let cameraStream = null; // webcam video stream

/* ═══════════════════════════════════════════════════════
   PAGE NAVIGATION
   ═══════════════════════════════════════════════════════ */
function showPage(name) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));

  const page = document.getElementById(`page-${name}`);
  const link = document.getElementById(`nav-${name}`);
  if (page) page.classList.add("active");
  if (link) link.classList.add("active");

  window.scrollTo({ top: 0, behavior: "smooth" });

  if (name === "home") loadHistory();
}

function scrollToUpload() {
  showPage("home");
  setTimeout(() => {
    const el = document.getElementById("upload-section");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 80);
}

/* ═══════════════════════════════════════════════════════
   UPLOAD & DRAG-DROP
   ═══════════════════════════════════════════════════════ */
function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) setFile(file);
}

function handleDragOver(event) {
  event.preventDefault();
  document.getElementById("dropzone").classList.add("drag-over");
}

function handleDragLeave(event) {
  document.getElementById("dropzone").classList.remove("drag-over");
}

function handleDrop(event) {
  event.preventDefault();
  document.getElementById("dropzone").classList.remove("drag-over");
  const file = event.dataTransfer.files[0];
  if (file && file.type.startsWith("image/")) {
    setFile(file);
  } else {
    showError("Please drop a valid image file (JPEG or PNG).");
  }
}

function setFile(file) {
  selectedFile = file;

  const reader = new FileReader();
  reader.onload = (e) => {
    originalDataURL = e.target.result;

    // Show preview
    document.getElementById("preview-img").src = originalDataURL;
    document.getElementById("preview-filename").textContent = file.name;
    document.getElementById("dropzone").style.display = "none";
    document.getElementById("preview-box").style.display = "block";
    document.getElementById("predict-btn").disabled = false;

    // Reset results
    resetResults();
  };
  reader.readAsDataURL(file);
}

function clearImage() {
  selectedFile = null;
  originalDataURL = null;
  lastResult = null;

  document.getElementById("file-input").value = "";
  document.getElementById("dropzone").style.display = "block";
  document.getElementById("preview-box").style.display = "none";
  document.getElementById("predict-btn").disabled = true;

  stopCamera();
  resetResults();
}

/* ═══════════════════════════════════════════════════════
   CAMERA LOGIC
   ═══════════════════════════════════════════════════════ */
async function startCamera() {
  const video = document.getElementById("camera");
  const actions = document.getElementById("camera-actions");
  const dropzone = document.getElementById("dropzone");
  
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = cameraStream;
    video.style.display = "block";
    actions.style.display = "flex";
    dropzone.style.display = "none";
    document.getElementById("preview-box").style.display = "none";
  } catch (err) {
    showError("Could not access camera: " + err.message);
  }
}

function capturePhoto() {
  const video = document.getElementById("camera");
  if (!cameraStream) return;

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  
  canvas.toBlob((blob) => {
    const file = new File([blob], "camera_capture.jpg", { type: "image/jpeg" });
    setFile(file);
    stopCamera();
  }, "image/jpeg", 0.95);
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
  const video = document.getElementById("camera");
  const actions = document.getElementById("camera-actions");
  if (video) video.style.display = "none";
  if (actions) actions.style.display = "none";
}

/* ═══════════════════════════════════════════════════════
   PREDICTION
   ═══════════════════════════════════════════════════════ */
async function runPrediction() {
  if (!selectedFile) return;

  showLoading(true);

  const formData = new FormData();
  formData.append("file", selectedFile);

  try {
    const response = await fetch(`${API_BASE}/predict`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ detail: "Server error" }));
      throw new Error(err.detail || `HTTP ${response.status}`);
    }

    const data = await response.json();
    lastResult = data;

    showLoading(false);
    renderResults(data);
    loadHistory(); // refresh history panel

  } catch (err) {
    showLoading(false);
    resetResults();
    showError(`Prediction failed: ${err.message}`);
  }
}

/* ═══════════════════════════════════════════════════════
   RENDER RESULTS
   ═══════════════════════════════════════════════════════ */
function renderResults(data) {
  const { prediction, confidence, heatmap_base64 } = data;
  const isMelanoma = prediction === "Melanoma";

  // Hide placeholder / loading
  document.getElementById("results-placeholder").style.display = "none";
  document.getElementById("results-loading").style.display = "none";
  document.getElementById("results-content").style.display = "block";

  // Banners
  document.getElementById("warning-banner").style.display = isMelanoma ? "flex" : "none";
  document.getElementById("safe-banner").style.display = !isMelanoma ? "flex" : "none";

  const displayLabel = isMelanoma ? "Melanoma (Malignant)" : "Non-Melanoma (Benign)";

  // Badge
  const badge = document.getElementById("result-badge");
  badge.textContent = displayLabel;
  badge.className = `result-badge ${isMelanoma ? "melanoma" : "non-melanoma"}`;

  // Label & description
  document.getElementById("result-label").textContent = displayLabel;
  document.getElementById("result-description").textContent = isMelanoma
    ? "Possible melanoma detected — please seek medical advice."
    : "Lesion appears benign — continue regular skin check-ups.";

  // Confidence ring animation
  const conf = parseFloat(confidence);
  animateConfidenceRing(conf, isMelanoma);

  // Side-by-side comparison
  if (heatmap_base64) {
    renderComparison(originalDataURL, heatmap_base64);
  }
}

function animateConfidenceRing(confidence, isMelanoma) {
  const arc = document.getElementById("confidence-arc");
  const label = document.getElementById("confidence-value");
  const circumference = 314; // 2π×50

  const color = isMelanoma ? "#ef4444" : "#22c55e";
  arc.setAttribute("stroke", color);

  // Animate number
  let current = 0;
  const target = confidence;
  const step = target / 40;
  const timer = setInterval(() => {
    current = Math.min(current + step, target);
    label.textContent = `${Math.round(current)}%`;
    const offset = circumference - (circumference * current) / 100;
    arc.setAttribute("stroke-dashoffset", offset.toString());
    if (current >= target) clearInterval(timer);
  }, 20);
}

function renderComparison(originalSrc, heatmapSrc) {
  const section = document.getElementById("comparison-section");
  section.style.display = "block";

  document.getElementById("original-img-compare").src = originalSrc;
  document.getElementById("heatmap-img-compare").src = heatmapSrc;
}

/* ═══════════════════════════════════════════════════════
   UI STATE HELPERS
   ═══════════════════════════════════════════════════════ */
function showLoading(on) {
  const placeholder = document.getElementById("results-placeholder");
  const loading = document.getElementById("results-loading");
  const content = document.getElementById("results-content");
  const btn = document.getElementById("predict-btn");

  if (on) {
    placeholder.style.display = "none";
    loading.style.display = "block";
    content.style.display = "none";
    btn.disabled = true;
    btn.textContent = "Analyzing…";
  } else {
    loading.style.display = "none";
    btn.disabled = false;
    // Restore button inner HTML
    btn.innerHTML = `
      <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round"
          d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>
      </svg>
      Run AI Analysis`;
  }
}

function resetResults() {
  document.getElementById("results-placeholder").style.display = "block";
  document.getElementById("results-loading").style.display = "none";
  document.getElementById("results-content").style.display = "none";
  document.getElementById("comparison-section").style.display = "none";

  // Reset ring
  const arc = document.getElementById("confidence-arc");
  arc.setAttribute("stroke-dashoffset", "314");
  document.getElementById("confidence-value").textContent = "0%";
}

/* ═══════════════════════════════════════════════════════
   HISTORY
   ═══════════════════════════════════════════════════════ */
async function loadHistory() {
  try {
    const res = await fetch(`${API_BASE}/history`);
    if (!res.ok) return;
    const history = await res.json();
    renderHistory(history);
  } catch (_) {
    // silently skip if backend is not running
  }
}

function renderHistory(historyItems) {
  const container = document.getElementById("history-grid");
  if (!container) return;

  if (!historyItems || historyItems.length === 0) {
    container.innerHTML = `<div class="history-empty">No predictions yet. Upload an image to get started.</div>`;
    return;
  }

  container.innerHTML = historyItems.map(item => {
    const isMelanoma = item.prediction === "Melanoma";
    const dotClass = isMelanoma ? "melanoma" : "non-melanoma";
    const thumbSrc = item.heatmap_url ? `${API_BASE}${item.heatmap_url}` : null;
    const time = item.timestamp
      ? new Date(item.timestamp).toLocaleString()
      : "—";

    const thumbHtml = thumbSrc
      ? `<img class="history-thumb" src="${thumbSrc}" alt="heatmap" onerror="this.style.display='none'">`
      : `<div class="history-thumb-placeholder">🩺</div>`;

    return `
      <div class="history-card">
        ${thumbHtml}
        <div class="history-info">
          <div class="history-label">
            <span class="dot ${dotClass}"></span>
            ${isMelanoma ? "Melanoma (Malignant)" : "Non-Melanoma (Benign)"}
          </div>
          <div class="history-conf">Confidence: <strong>${item.confidence}%</strong></div>
          <div class="history-file">${item.filename || "—"}</div>
          <div class="history-time">${time}</div>
        </div>
      </div>`;
  }).join("");
}

async function clearHistory() {
  try {
    await fetch(`${API_BASE}/history`, { method: "DELETE" });
    renderHistory([]);
  } catch (err) {
    showError("Could not clear history.");
  }
}

/* ═══════════════════════════════════════════════════════
   DOWNLOAD REPORT
   ═══════════════════════════════════════════════════════ */
function downloadReport() {
  if (!lastResult || !originalDataURL) {
    showError("No result to download yet.");
    return;
  }

  const { prediction, confidence, timestamp } = lastResult;
  const isMelanoma = prediction === "Melanoma";
  const heatmapSrc = lastResult.heatmap_base64 || null;
  const date = timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString();

  const canvas = document.createElement("canvas");
  const W = 900, H = heatmapSrc ? 640 : 360;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = "#050d1f";
  ctx.fillRect(0, 0, W, H);

  // Header bar
  const grad = ctx.createLinearGradient(0, 0, W, 60);
  grad.addColorStop(0, "#1e3a8a");
  grad.addColorStop(1, "#312e81");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 60);

  // Title
  ctx.fillStyle = "#f0f4ff";
  ctx.font = "bold 22px Inter, sans-serif";
  ctx.fillText("DermAI — Skin Cancer Analysis Report", 24, 38);

  // Prediction text
  ctx.fillStyle = isMelanoma ? "#ef4444" : "#22c55e";
  ctx.font = "bold 28px Inter, sans-serif";
  const displayLabel = isMelanoma ? "Melanoma (Malignant)" : "Non-Melanoma (Benign)";
  ctx.fillText(displayLabel, 24, 110);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "16px Inter, sans-serif";
  ctx.fillText(`Confidence: ${confidence}%`, 24, 140);
  ctx.fillText(`Date: ${date}`, 24, 164);

  ctx.fillStyle = "#4a5568";
  ctx.font = "13px Inter, sans-serif";
  ctx.fillText("For educational use only. Not a substitute for clinical diagnosis.", 24, 200);

  // Draw images side by side if heatmap available
  const drawImages = (origImg, heatImg) => {
    const imgY = 220, imgH = 360, imgW = 420;
    if (origImg) {
      ctx.save();
      ctx.strokeStyle = "#1e3a8a";
      ctx.lineWidth = 2;
      ctx.roundRect(20, imgY, imgW, imgH, 8);
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(origImg, 20, imgY, imgW, imgH);
      ctx.restore();
      ctx.fillStyle = "#94a3b8";
      ctx.font = "13px Inter, sans-serif";
      ctx.fillText("Original Image", 20, imgY + imgH + 20);
    }
    if (heatImg) {
      ctx.save();
      ctx.strokeStyle = "#312e81";
      ctx.lineWidth = 2;
      ctx.roundRect(460, imgY, imgW, imgH, 8);
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(heatImg, 460, imgY, imgW, imgH);
      ctx.restore();
      ctx.fillStyle = "#94a3b8";
      ctx.font = "13px Inter, sans-serif";
      ctx.fillText("Grad-CAM Heatmap — Red areas = model focus regions", 460, imgY + imgH + 20);
    }

    // Download
    const link = document.createElement("a");
    link.download = `DermAI_Report_${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const origImg = new Image();
  origImg.src = originalDataURL;
  origImg.onload = () => {
    if (heatmapSrc) {
      const heatImg = new Image();
      heatImg.src = heatmapSrc;
      heatImg.onload = () => drawImages(origImg, heatImg);
      heatImg.onerror = () => drawImages(origImg, null);
    } else {
      drawImages(origImg, null);
    }
  };
  origImg.onerror = () => drawImages(null, null);
}

/* ═══════════════════════════════════════════════════════
   ERROR TOAST
   ═══════════════════════════════════════════════════════ */
function showError(message) {
  // Remove any existing toast
  document.querySelectorAll(".error-toast").forEach(t => t.remove());

  const toast = document.createElement("div");
  toast.className = "error-toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = "0"; toast.style.transition = "opacity 0.4s"; }, 3000);
  setTimeout(() => toast.remove(), 3400);
}

/* ═══════════════════════════════════════════════════════
   INIT
   ═══════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  showPage("home");
});
