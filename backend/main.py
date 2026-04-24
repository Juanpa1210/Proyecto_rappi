from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, SessionLocal
import models
import auth

# Create tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Rappi IT Provider App", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
from routes import auth as auth_router
from routes import users, tickets, inventory, config

app.include_router(auth_router.router)
app.include_router(users.router)
app.include_router(tickets.router)
app.include_router(inventory.router)
app.include_router(config.router)


@app.get("/")
async def root():
    return {"message": "Rappi IT Provider App API", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "ok"}


# ── Seed admin user on startup ────────────────────────────────────────────────
@app.on_event("startup")
async def seed_admin():
    db = SessionLocal()
    try:
        if not db.query(models.User).filter(models.User.username == "admin").first():
            admin = models.User(
                username="admin",
                email="admin@rappi.com",
                full_name="Administrador",
                hashed_password=auth.get_password_hash("admin123"),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            db.commit()
            print("✅ Usuario admin creado: admin / admin123")
    finally:
        db.close()
