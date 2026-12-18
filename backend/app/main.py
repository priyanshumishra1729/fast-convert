
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.pdf_routes import router as pdf_router
from app.api.image_routes import router as image_router


app = FastAPI(
    title="Fast Convert API",
    description="PDF and Image Conversion API",
    version="1.0.0",
)

# Read allowed frontend origins from the environment.
# Multiple origins can be separated by commas.
frontend_urls = os.getenv(
    "FRONTEND_URL",
    "http://localhost:5173",
)

allowed_origins = [
    origin.strip()
    for origin in frontend_urls.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routes
app.include_router(pdf_router)
app.include_router(image_router)


@app.get("/")
async def root():
    return {
        "success": True,
        "message": "Fast Convert API is running!",
    }


@app.get("/api/health")
async def health_check():
    return {
        "success": True,
        "status": "healthy",
    }
