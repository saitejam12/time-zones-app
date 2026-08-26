"""Application entrypoint.

Generated from the approved architecture: one router per component that owns
endpoints, one route per endpoint the API spec declares. Every generated route
is a stub that returns a typed placeholder, so the service starts, serves its
OpenAPI document and passes its tests before a single handler is implemented.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401 -- imported so the tables register before create_all
from app.database import Base, engine
from app.routers import timezones

APP_DESCRIPTION = (
    "Time zones app. An app where there will be a front end UI which will "
    "display the current time in all time zones, with names pf prominent "
    "cities in each timezone. the backend will generate the current time "
    "for all time zones and send it over to the frontend to display. "
    "No storage, no logins, free for all"
)

app = FastAPI(
    title="Time zones app",
    description=APP_DESCRIPTION,
    version="0.1.0",
)

# The generated SPA is served by Vite on a different origin, so the browser
# refuses every call from it unless that origin is allowed here.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# The scaffold ships no migrations, so the tables are created from the models on
# startup. Replace this with Alembic before anything holds data worth keeping.
Base.metadata.create_all(bind=engine)

app.include_router(timezones.router)


@app.get("/health")
async def health() -> dict[str, str]:
    """Liveness probe, and the only route here that is not a stub."""
    return {"status": "ok"}
