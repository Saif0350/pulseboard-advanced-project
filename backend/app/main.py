"""
ENTRYPOINT — app/main.py
─────────────────────────
LESSON: The FastAPI app factory pattern.

Keeping app creation in a factory function (create_app) rather than
module-level means tests can create isolated app instances without
the simulator running — critical for clean unit tests.

The lifespan context manager (asynccontextmanager) replaces the old
@app.on_event("startup") pattern. It's more explicit and testable.
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.core.config import settings
from app.core.dependencies import get_connection_manager, get_detect_anomalies_use_case
from app.infrastructure.simulator.metric_simulator import MetricSimulator
from app.presentation.api.routes import anomalies, health, metrics, websocket

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger(__name__)

# Applied to every HTTP response. The API only ever returns JSON, so the
# CSP can be maximally strict; /docs is exempt because Swagger UI needs CDN
# scripts and inline styles to render.
_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
}
_API_CSP = "default-src 'none'; frame-ancestors 'none'"
_DOCS_PATHS = ("/docs", "/redoc", "/openapi.json")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """
    Lifespan: code before 'yield' runs on startup, after 'yield' on shutdown.
    This is where we start the background simulator and heartbeat tasks.
    """
    logger.info("Starting PulseBoard API...")

    manager = get_connection_manager()
    simulator = MetricSimulator(
        detect_use_case=get_detect_anomalies_use_case(),
        broadcast_fn=manager.broadcast,
        interval_seconds=settings.simulator_interval_seconds,
    )

    async def heartbeat_loop() -> None:
        while True:
            await asyncio.sleep(settings.heartbeat_interval_seconds)
            try:
                await manager.send_heartbeat()
            except Exception:  # noqa: BLE001
                logger.exception("Heartbeat broadcast failed")

    # Launch background tasks
    tasks = [
        asyncio.create_task(simulator.start(), name="metric-simulator"),
        asyncio.create_task(heartbeat_loop(), name="heartbeat"),
    ]

    logger.info("Simulator and heartbeat tasks started.")
    try:
        yield  # App is running — handle requests here
    finally:
        # Graceful shutdown: stop, cancel, and WAIT so nothing is left dangling
        simulator.stop()
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        logger.info("PulseBoard API shut down cleanly.")


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version=settings.version,
        description="AI-powered real-time operations intelligence API",
        docs_url="/docs" if settings.enable_docs else None,
        redoc_url="/redoc" if settings.enable_docs else None,
        openapi_url="/openapi.json" if settings.enable_docs else None,
        lifespan=lifespan,
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next) -> Response:  # type: ignore[no-untyped-def]
        response: Response = await call_next(request)
        for key, value in _SECURITY_HEADERS.items():
            response.headers.setdefault(key, value)
        if not request.url.path.startswith(_DOCS_PATHS):
            response.headers.setdefault("Content-Security-Policy", _API_CSP)
        return response

    # Compress larger JSON payloads (the full metrics snapshot is ~40 KB)
    app.add_middleware(GZipMiddleware, minimum_size=1024)

    # CORS — allow the Next.js frontend to call this API.
    # Only the verbs and headers the frontend actually uses are permitted.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "PATCH", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
        max_age=600,
    )

    # Register routers
    app.include_router(metrics.router)
    app.include_router(anomalies.router)
    app.include_router(health.router)
    app.include_router(websocket.router)

    return app


# Module-level app instance — used by uvicorn
app = create_app()
