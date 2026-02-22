from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Boolean, UniqueConstraint
from database import Base


class Account(Base):
    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    # type: checking | savings | hysa | brokerage | credit_card
    type = Column(String, nullable=False)
    # owner: juan | eme | joint
    owner = Column(String, nullable=False)
    currency = Column(String, default="USD", nullable=False)


class BalanceSnapshot(Base):
    __tablename__ = "balance_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    date = Column(Date, nullable=False)
    # Positive value = balance for assets; balance owed for credit cards
    balance = Column(Float, nullable=False)
    note = Column(String, nullable=True)


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    # is_custom=False means predefined — cannot be edited or deleted by the user
    is_custom = Column(Boolean, default=True, nullable=False)


class CsvUploadBatch(Base):
    """Tracks each individual CSV file import so transactions can be traced back to a specific upload."""
    __tablename__ = "csv_upload_batches"

    id = Column(Integer, primary_key=True, index=True)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    filename = Column(String, nullable=False)
    uploaded_at = Column(DateTime, nullable=False)
    transaction_count = Column(Integer, nullable=False)


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False)
    # Negative = expense, Positive = income/credit
    amount = Column(Float, nullable=False)
    description = Column(String, nullable=False)
    # Nullable: a transaction can be uncategorized
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    # source: "manual" | "csv_upload"
    source = Column(String, nullable=False, default="manual")
    # Links to the CSV upload batch; NULL for manual transactions or pre-batch imports
    batch_id = Column(Integer, ForeignKey("csv_upload_batches.id"), nullable=True)


class BudgetTarget(Base):
    __tablename__ = "budget_targets"

    id = Column(Integer, primary_key=True, index=True)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)
    monthly_target = Column(Float, nullable=False)
    # Format: "YYYY-MM", e.g. "2025-01"
    month = Column(String, nullable=False)

    # One budget per category per month
    __table_args__ = (
        UniqueConstraint("category_id", "month", name="uq_budget_category_month"),
    )
