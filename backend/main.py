from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.routes import meta, stream

app = FastAPI(title="StreamWatch")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(stream.router)
app.include_router(meta.router)


class SPAStaticFiles(StaticFiles):
    """Serves index.html for any path that isn't a real static asset, so
    client-side routes like /<channel> keep working on a hard refresh."""

    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code == 404:
                return await super().get_response("200.html", scope)
            raise


FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend" / "build"
if FRONTEND_DIR.exists():
    app.mount("/", SPAStaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
