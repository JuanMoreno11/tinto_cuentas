import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import models
from database import engine, Base, SessionLocal
from routers import accounts, snapshots, categories, transactions, budget

from sqlalchemy import inspect, text

# Create all DB tables on startup (safe to run multiple times — no-op if tables exist)
Base.metadata.create_all(bind=engine)

# ── Column migration ───────────────────────────────────────────────────────────
# create_all won't ALTER existing tables, so we manually add new columns if missing.
with engine.connect() as _conn:
    _existing = [c["name"] for c in inspect(engine).get_columns("transactions")]
    if "batch_id" not in _existing:
        _conn.execute(text(
            "ALTER TABLE transactions ADD COLUMN batch_id INTEGER REFERENCES csv_upload_batches(id)"
        ))
        _conn.commit()

app = FastAPI(title="Tinto y Cuentas API", version="3.0.0")

# ALLOWED_ORIGINS controls which frontend origins can call this API.
# Defaults to localhost:5173 for local dev. Set it in production to your real domain.
# Multiple origins: comma-separated, e.g. "https://example.com,https://www.example.com"
origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(accounts.router)
app.include_router(snapshots.router)
app.include_router(categories.router)
app.include_router(transactions.router)
app.include_router(budget.router)


# ── Category seeder ────────────────────────────────────────────────────────────

PREDEFINED_CATEGORIES = [
    "Credit Card Payment",  # Inter-account transfer — excluded from spending charts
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
