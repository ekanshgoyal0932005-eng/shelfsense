from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import db
from app.routers import analytics, auth, inventory, notifications, receipts, recipes, settings as settings_router, shopping
from app.seed import seed_household_data


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.connect()
    seed_household_data("demo-user")
    yield


app_settings = get_settings()
app = FastAPI(title=app_settings.app_name, version="1.0.0", lifespan=lifespan)

origins = [o.strip() for o in app_settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(inventory.router)
app.include_router(receipts.router)
app.include_router(recipes.router)
app.include_router(analytics.router)
app.include_router(notifications.router)
app.include_router(settings_router.router)
app.include_router(shopping.router)


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "ShelfSense API",
        "storage": db.backend_type,
        "ocr_provider": app_settings.ocr_provider,
        "external_ocr_configured": bool(
            app_settings.ocr_space_api_key or app_settings.openai_api_key or app_settings.gemini_api_key
        ),
    }


# Serve built frontend SPA when deployed as a unified service
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
