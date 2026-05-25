# 🩺 DermAI — Skin Cancer Detection System

> **Final Year Project** · EfficientNet-B0 · HAM10000 · Grad-CAM · FastAPI

AI-powered web application for skin lesion classification using deep learning. Upload a dermoscopic image to receive:
- **Melanoma / Non-Melanoma** classification
- **Confidence score** with animated ring
- **Grad-CAM heatmap** showing the regions the model focused on
- **Prediction history** across sessions
- **Downloadable report** (PNG with original + heatmap)

---

## 📁 Project Structure

```
ai project/
├── SETUP.bat                ← Run once to install dependencies
├── START_SERVER.bat         ← Run to launch the app
├── final_skin_model.pth     ← Trained EfficientNet-B0 weights (16 MB)
│
├── backend/
│   ├── main.py              ← FastAPI app entry point
│   ├── model.py             ← Model loading + inference + Grad-CAM
│   ├── requirements.txt     ← Python dependencies
│   ├── routes/
│   │   └── predict.py       ← POST /predict, GET /history, DELETE /history
│   ├── utils/
│   │   ├── preprocessing.py ← Image resize + normalize pipeline
│   │   └── gradcam.py       ← Grad-CAM heatmap generator
│   └── outputs/             ← Auto-created; stores heatmap PNG files
│
└── frontend/
    ├── index.html           ← Multi-page SPA (Home, About, Contact)
    ├── styles.css           ← Dark glassmorphism design system
    └── app.js               ← Upload, predict, history, download logic
```

---

## 🚀 Quick Start (Local)

### Prerequisites
- **Python 3.10+** — [Download here](https://www.python.org/downloads/)
  - ✅ Check **"Add Python to PATH"** during installation

### Steps

**1. Run setup (one time only):**
```
Double-click: SETUP.bat
```
This creates a virtual environment and installs all Python dependencies.

**2. Start the server:**
```
Double-click: START_SERVER.bat
```

**3. Open the app:**
```
http://localhost:8000
```

### Manual setup (if .bat files don't work):
```bash
cd "ai project"
python -m venv backend/venv
backend\venv\Scripts\activate
pip install -r backend/requirements.txt
mkdir backend/outputs
cd backend
python main.py
```

---

## 🌐 API Reference

### `POST /predict`
Upload an image for classification.

**Request:** `multipart/form-data` with `file` field

**Response:**
```json
{
  "id": "uuid-string",
  "prediction": "Melanoma",
  "confidence": 91.5,
  "heatmap_base64": "data:image/png;base64,...",
  "heatmap_url": "/outputs/abc123.png",
  "filename": "lesion.jpg",
  "timestamp": "2024-01-01T12:00:00Z"
}
```

### `GET /history`
Returns last 20 predictions (without base64 payload).

### `DELETE /history`
Clears prediction history.

---

## 🧠 Model Architecture

| Component | Details |
|-----------|---------|
| Architecture | EfficientNet-B0 |
| Input size | 224 × 224 RGB |
| Output | Binary: Melanoma / Non-Melanoma |
| Normalization | ImageNet mean/std |
| Explainability | Grad-CAM (last conv block) |
| Framework | PyTorch |

---

## 🌍 Deployment

### Backend → Render
1. Push `backend/` to GitHub
2. Create a new **Web Service** on [render.com](https://render.com)
3. Set **Build Command:** `pip install -r requirements.txt`
4. Set **Start Command:** `python main.py`
5. Add environment variable: `MODEL_PATH=../final_skin_model.pth`
6. Upload your `.pth` file or use a direct download URL

### Frontend → Vercel
1. Update `API_BASE` in `frontend/app.js` to your Render URL:
   ```js
   const API_BASE = "https://your-app.onrender.com";
   ```
2. Push `frontend/` to GitHub
3. Import the repo on [vercel.com](https://vercel.com)
4. Deploy — Vercel automatically detects static HTML

---

## ⚕️ Disclaimer

This application is for **educational and research purposes only**. It is not intended to be used as a medical device and does not replace professional clinical diagnosis. Always consult a qualified dermatologist.

---

## 📦 Tech Stack

| Layer | Technology |
|-------|-----------|
| ML Model | PyTorch · EfficientNet-B0 |
| Explainability | pytorch-grad-cam |
| Backend | Python · FastAPI · Uvicorn |
| Image Processing | PIL · OpenCV · NumPy |
| Frontend | HTML5 · Vanilla CSS · JavaScript |
| Fonts | Inter (Google Fonts) |
