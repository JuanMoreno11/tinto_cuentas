from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import models
from database import engine, Base, SessionLocal
from routers import accounts, snapshots, categories, transactions

# Create all DB tables on startup (safe to run multiple times — no-op if tables exist)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Tinto y Cuentas API", version="2.0.0")

# Allow the Vite dev server (port 5173) to call this API.
# In production this will be tightened to the real domain.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(accounts.router)
app.include_router(snapshots.router)
app.include_router(categories.router)
app.include_router(transactions.router)


# ── Category seeder ────────────────────────────────────────────────────────────

PREDEFINED_CATEGORIES = [
    "Dining",
    "Entertainment",
    "Groceries",
    "Healthcare",
    "Housing",
    "Income",
    "Investment",
    "Other",
    "Savings Transfer",
    "Shopping",
    "Subscriptions",
    "Transport",
    "Travel",
]


def seed_categories() -> None:
    """Insert predefined categories if they don't already exist. Safe to call on every startup."""
    db = SessionLocal()
    try:
        for name in PREDEFINED_CATEGORIES:
            exists = db.query(models.Category).filter(models.Category.name == name).first()
            if not exists:
                db.add(models.Category(name=name, is_custom=False))
        db.commit()
    finally:
        db.close()


seed_categories()
