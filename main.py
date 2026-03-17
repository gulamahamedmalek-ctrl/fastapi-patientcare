from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.routers import auth, patients, medical, face_api, ai, inventory, queue, export, billing, lab_requests, pharmacy_orders, admin, analytics
import traceback

app = FastAPI(title="MedCore - Hospital Management System API")

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")

# Configure CORS — restricted to local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Global Exception Handler ─────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."}
    )

from app.core.database import start_index_creation

# ── Include All Routers ──────────────────────────────────────────
app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(medical.router)
app.include_router(face_api.router)
app.include_router(ai.router)
app.include_router(inventory.router)
app.include_router(queue.router)
app.include_router(export.router)
app.include_router(billing.router)
app.include_router(lab_requests.router)
app.include_router(pharmacy_orders.router)
app.include_router(admin.router)
app.include_router(analytics.router)

@app.on_event("startup")
async def startup_event():
    start_index_creation()

@app.get("/")
def home():
    return {"message": "MedCore Hospital Management System API is running"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)