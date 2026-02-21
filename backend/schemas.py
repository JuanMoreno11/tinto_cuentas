from pydantic import BaseModel
from datetime import date
from typing import Optional, Any


# ── Accounts ──────────────────────────────────────────────────────────────────

class AccountBase(BaseModel):
    name: str
    type: str   # checking | savings | hysa | brokerage | credit_card
    owner: str  # juan | eme | joint
    currency: str = "USD"


class AccountCreate(AccountBase):
    pass


class AccountUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    owner: Optional[str] = None
    currency: Optional[str] = None


class Account(AccountBase):
    id: int

    model_config = {"from_attributes": True}


# ── Balance Snapshots ──────────────────────────────────────────────────────────

class SnapshotBase(BaseModel):
    account_id: int
    date: date
    balance: float
    note: Optional[str] = None


class SnapshotCreate(SnapshotBase):
    pass


class Snapshot(SnapshotBase):
    id: int

    model_config = {"from_attributes": True}


# ── Net Worth ──────────────────────────────────────────────────────────────────

class NetWorthPoint(BaseModel):
    date: str
    net_worth: float


# ── Categories ─────────────────────────────────────────────────────────────────

class CategoryCreate(BaseModel):
    name: str


class CategoryUpdate(BaseModel):
    name: str


class Category(BaseModel):
    id: int
    name: str
    is_custom: bool

    model_config = {"from_attributes": True}


# ── Transactions ───────────────────────────────────────────────────────────────

class TransactionCreate(BaseModel):
    date: date
    amount: float
    description: str
    category_id: Optional[int] = None
    account_id: int
    source: str = "manual"


class Transaction(BaseModel):
    id: int
    date: date
    amount: float
    description: str
    category_id: Optional[int] = None
    account_id: int
    source: str

    model_config = {"from_attributes": True}


# ── CSV Upload ─────────────────────────────────────────────────────────────────

class CsvParseResponse(BaseModel):
    # Column names found in the CSV file
    headers: list[str]
    # First 5 rows as raw dicts, for the UI preview table
    preview: list[dict[str, Any]]
    # All rows (sent back in the import request so the server stays stateless)
    all_rows: list[dict[str, Any]]
    # "chase" | "bofa" | "unknown" — used by the UI to pre-populate column dropdowns
    detected_format: str


class CsvImportRequest(BaseModel):
    account_id: int
    # Maps our field names to CSV column names, e.g. {"date": "Transaction Date", ...}
    column_map: dict[str, str]
    all_rows: list[dict[str, Any]]


class CsvImportResult(BaseModel):
    imported: int
    skipped_duplicates: int
    errors: list[str]
