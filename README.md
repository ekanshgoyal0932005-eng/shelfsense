# ShelfSense — AI-Powered Smart Pantry & Medicine Tracker

**Live Demo:** https://shelfsense-hqwl.onrender.com  
**API Docs (FastAPI Swagger):** https://shelfsense-hqwl.onrender.com/docs

ShelfSense is a full-stack, receipt-first household pantry, grocery, and medicine expiry management platform built with **React 19 + TypeScript + Tailwind CSS + Framer Motion** and **Python FastAPI + MongoDB Atlas**.

---

## Key Features

- **Receipt Scanner & Modular OCR**: Upload `JPG`, `PNG`, `WEBP`, or `PDF` receipts with drag-and-drop or mobile camera capture. Uses `pypdf` for text PDFs, local `tesseract.js` OCR for images, and optional cloud Vision/OCR providers (`OCR_SPACE_API_KEY`, `OPENAI_API_KEY`), clearly distinguishing **Detected** receipt fields from **Estimated** shelf-life dates.
- **Smart Pantry & Barcode Lookup**: Full CRUD across 8 grocery categories with freshness tiers, inline quantity steppers, slide-over item drawers, and live **OpenFoodFacts barcode lookup**.
- **Safety-First Medicine Cabinet**: Tracks manufacturer-printed expiry dates, low-stock thresholds, and disposal history. Never fabricates medicine expiry dates (`Unknown` until confirmed) and blocks consuming expired medications.
- **Smart Recipe Engine**: Matches safe, non-expired pantry items approaching expiry (`15-minute`, `Vegetarian`, `High protein`, `Breakfast`, `Lunch`, `Dinner`), calculates estimated money saved in `₹`, and marks ingredients as used with checkable steps.
- **Smart Shopping List & Auto-Restock**: Auto-syncs low-stock and depleted items into a checkable grocery queue and converts purchased items directly back into pantry inventory.
- **Expiry Calendar & Savings Analytics**: Interactive monthly expiry calendar plus weekly/monthly savings vs. waste analytics powered by Recharts and real consumption logs.
- **Household Sharing & Installable PWA**: Invite code sharing for household members, live theme switcher (`Sage Ivory`, `Soft Lavender`, `Warm Peach`), live currency switching (`INR`, `USD`, `EUR`, `GBP`, `CAD`), and PWA offline app-shell support.

---

## System Architecture

```mermaid
flowchart LR
  User["Browser / Installable PWA (React 19 + Framer Motion + Tesseract.js)"]
  API["FastAPI Backend (Python 3.12 + Pydantic v2)"]
  DB["MongoDB Atlas (with JSON Fallback)"]
  EXT["Modular External Services (OpenFoodFacts / OCR.space / OpenAI Vision)"]

  User -->|REST JSON + JWT| API
  API -->|PyMongo| DB
  API -->|Async httpx| EXT
```

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, Zustand, Recharts, Lucide React, Tesseract.js
- **Backend:** Python 3.12, FastAPI, Pydantic v2, PyMongo, PyPDF, Pillow, HTTPX, JWT (`python-jose` + `bcrypt`)
- **Database:** MongoDB Atlas (`MONGODB_URL`) with automatic thread-safe JSON fallback (`local_store.json`)
- **Testing & CI:** Pytest, Playwright End-to-End (Desktop + Mobile viewport checks), GitHub Actions CI

---

## Running Locally

### 1. Start MongoDB (Optional — automatic JSON fallback is built in)
```powershell
mkdir -Force "d:\Shelf Sense\backend\.mongodb-data"
& "C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe" --dbpath "d:\Shelf Sense\backend\.mongodb-data" --port 27017
```

### 2. Start the FastAPI Backend
```powershell
cd "d:\Shelf Sense\backend"
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Start the Frontend Dev Server
```powershell
cd "d:\Shelf Sense\frontend"
npm run dev
```
Open `http://127.0.0.1:5173`.

---

## Optional Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:
- `MONGODB_URL` and `MONGODB_DB` for MongoDB Atlas or local MongoDB.
- `OCR_SPACE_API_KEY` or `OPENAI_API_KEY` (`OCR_PROVIDER=openai`) for cloud Vision/OCR.
- `SECRET_KEY` for production JWT signing.
