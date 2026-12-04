from contextlib import asynccontextmanager
import socketio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.auth import router as auth_router
from backend.api.rooms import router as rooms_router
from backend.core.config import FRONTEND_ORIGIN
from backend.core.database import Base, engine
from backend.models import chat as _models
from backend.sockets.chat import sio

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()

fastapi_app = FastAPI(title='Chat API', lifespan=lifespan)


fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN, "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

fastapi_app.include_router(auth_router)
fastapi_app.include_router(rooms_router)

@fastapi_app.get('/api/health')
async def health():
    return {'status': 'ok'}

app = socketio.ASGIApp(sio, other_asgi_app=fastapi_app)