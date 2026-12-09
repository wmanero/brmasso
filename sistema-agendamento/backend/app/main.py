import asyncio
import os
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import router
from app.core.config import get_settings
from app.db.schema_patches import ensure_optional_columns
from app.db.session import Base, SessionLocal, engine
from app.services import auto_complete_past_appointments, ensure_seed_services, ensure_seed_users

AUTO_COMPLETE_INTERVAL_SECONDS = 30 * 60

settings = get_settings()


async def _appointment_auto_complete_loop() -> None:
    while True:
        await asyncio.sleep(AUTO_COMPLETE_INTERVAL_SECONDS)
        with SessionLocal() as db:
            try:
                auto_complete_past_appointments(db)
            except Exception:
                db.rollback()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_optional_columns(engine)
    with SessionLocal() as db:
        ensure_seed_users(db)
        ensure_seed_services(db)
        auto_complete_past_appointments(db)
    task = None
    if os.getenv("DISABLE_AUTO_COMPLETE_LOOP") != "1":
        task = asyncio.create_task(_appointment_auto_complete_loop())
    try:
        yield
    finally:
        if task is not None:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task


app = FastAPI(title=settings.project_name, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:4173", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router, prefix=settings.api_v1_prefix)
