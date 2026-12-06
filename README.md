# ShelfSense — AI-Powered Smart Pantry & Medicine Tracker

ShelfSense is a receipt-first household pantry, grocery, and medicine expiry management platform built with **React 19 + TypeScript + Tailwind CSS + Framer Motion** and **FastAPI + Python + MongoDB**.

## Architecture

- `frontend/` — React 19, Vite, TypeScript, Tailwind CSS, Framer Motion, TanStack Query, Zustand, Recharts, Lucide React, Tesseract.js (local OCR).
- `backend/` — Python 3.12, FastAPI, Pydantic v2, PyMongo (with graceful local JSON fallback if `mongod` is offline), PyPDF, Pillow, JWT auth.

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

## Optional External Credentials (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` to connect external services:
- `OCR_SPACE_API_KEY` or `OPENAI_API_KEY` (with `OCR_PROVIDER=openai`) for cloud Vision/OCR instead of local Tesseract.js.
- `MONGODB_URL` and `MONGODB_DB` for hosted MongoDB Atlas or custom MongoDB instance.
- `SECRET_KEY` for production JWT signing.
- Web Push VAPID keys / cron trigger calling `POST /api/notifications/check` for unattended background notifications.
