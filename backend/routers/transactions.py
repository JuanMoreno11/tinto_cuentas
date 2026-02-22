import io
from datetime import date as date_type, datetime
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import func as sqlfunc
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/v1/transactions", tags=["transactions"])


# ── CRUD ───────────────────────────────────────────────────────────────────────

@router.get("", response_model=list[schemas.Transaction])
def list_transactions(
    account_id: Optional[int] = None,
    category_id: Optional[int] = None,
    date_from: Optional[date_type] = None,
    date_to: Optional[date_type] = None,
    # Absolute-value amount filters (apply to both income and expenses)
    amount_min: Optional[float] = None,
    amount_max: Optional[float] = None,
    # "income" → only positive amounts; "expenses" → only negative amounts
    transaction_type: Optional[str] = None,
    # When True, return only transactions with no category assigned
    uncategorized: Optional[bool] = None,
    db: Session = Depends(get_db),
):
    query = db.query(models.Transaction)
    if account_id is not None:
        query = query.filter(models.Transaction.account_id == account_id)
    if uncategorized:
        query = query.filter(models.Transaction.category_id.is_(None))
    elif category_id is not None:
        query = query.filter(models.Transaction.category_id == category_id)
    if date_from is not None:
        query = query.filter(models.Transaction.date >= date_from)
    if date_to is not None:
        query = query.filter(models.Transaction.date <= date_to)
    if transaction_type == "income":
        query = query.filter(models.Transaction.amount > 0)
    elif transaction_type == "expenses":
        query = query.filter(models.Transaction.amount < 0)
    if amount_min is not None:
        query = query.filter(sqlfunc.abs(models.Transaction.amount) >= amount_min)
    if amount_max is not None:
        query = query.filter(sqlfunc.abs(models.Transaction.amount) <= amount_max)
    return query.order_by(models.Transaction.date.desc()).all()


@router.post("", response_model=schemas.Transaction, status_code=201)
def create_transaction(body: schemas.TransactionCreate, db: Session = Depends(get_db)):
    if not db.query(models.Account).filter(models.Account.id == body.account_id).first():
        raise HTTPException(status_code=404, detail="Account not found")
    if body.category_id is not None:
        if not db.query(models.Category).filter(models.Category.id == body.category_id).first():
            raise HTTPException(status_code=404, detail="Category not found")

    tx = models.Transaction(**body.model_dump())
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


@router.delete("", status_code=200)
def bulk_delete_transactions(
    account_id: Optional[int] = None,
    category_id: Optional[int] = None,
    date_from: Optional[date_type] = None,
    date_to: Optional[date_type] = None,
    source: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """
    Bulk delete transactions. Accepts the same optional filters as GET.
    Returns the number of rows deleted.
    With no filters: deletes ALL transactions.
    """
    query = db.query(models.Transaction)
    if account_id is not None:
        query = query.filter(models.Transaction.account_id == account_id)
    if category_id is not None:
        query = query.filter(models.Transaction.category_id == category_id)
    if date_from is not None:
        query = query.filter(models.Transaction.date >= date_from)
    if date_to is not None:
        query = query.filter(models.Transaction.date <= date_to)
    if source is not None:
        query = query.filter(models.Transaction.source == source)
    count = query.count()
    query.delete(synchronize_session=False)
    db.commit()
    return {"deleted": count}


@router.delete("/{transaction_id}", status_code=204)
def delete_transaction(transaction_id: int, db: Session = Depends(get_db)):
    tx = db.query(models.Transaction).filter(models.Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    db.delete(tx)
    db.commit()


# ── CSV helpers ────────────────────────────────────────────────────────────────

def _detect_bofa_header_row(content: str) -> int:
    """
    BofA CSVs have several metadata rows before the actual column headers.
    We scan line-by-line until we find a row that contains both 'Date' and
    'Description' as comma-separated values — that's the real header row.
    Returns the 0-indexed row number.
    """
    for i, line in enumerate(content.splitlines()):
        cols = [c.strip().strip('"') for c in line.split(",")]
        if "Date" in cols and "Description" in cols:
            return i
    raise ValueError("Could not locate the header row in the BofA CSV file")


def _detect_format(headers: list[str]) -> str:
    # Chase credit card export: "Transaction Date", "Post Date", "Category", "Memo"
    if "Transaction Date" in headers:
        return "chase"
    # Chase checking/savings export: "Posting Date", "Details", "Balance"
    if "Posting Date" in headers and "Details" in headers:
        return "chase"
    if "Date" in headers and "Running Bal." in headers:
        return "bofa"
    return "unknown"


def _parse_csv_content(content: str) -> tuple[list[str], list[dict], str]:
    """
    Parse raw CSV text. Returns (headers, all_rows_as_dicts, detected_format).
    Handles Chase (clean) and BofA (has metadata rows at the top).
    """
    # index_col=False prevents pandas from using the first data column as a row
    # index when data rows have more fields than the header (e.g. Chase exports
    # with trailing commas), which would otherwise shift all columns left by one.
    df = pd.read_csv(io.StringIO(content), dtype=str, index_col=False)
    headers = list(df.columns)
    fmt = _detect_format(headers)

    if fmt == "unknown":
        # Could be BofA — try to find the real header row
        try:
            skip = _detect_bofa_header_row(content)
            df = pd.read_csv(io.StringIO(content), skiprows=skip, dtype=str, index_col=False)
            headers = list(df.columns)
            fmt = _detect_format(headers)
        except ValueError:
            pass  # Leave fmt as "unknown"; user will map manually

    # Drop rows that are entirely NaN (common at end of BofA files)
    df = df.dropna(how="all")

    # Convert to list of plain dicts (values are strings or None)
    all_rows = df.where(df.notna(), None).to_dict(orient="records")
    return headers, all_rows, fmt


# ── CSV endpoints ──────────────────────────────────────────────────────────────

@router.post("/csv/parse", response_model=schemas.CsvParseResponse)
async def parse_csv(
    file: UploadFile = File(...),
    account_id: int = Form(...),
):
    """
    Step 1 of the CSV upload flow. Reads the uploaded file, detects whether it
    is a Chase or BofA export, and returns the column headers, a 5-row preview,
    and ALL rows (so the client can send them back in the import step without
    re-uploading the file — keeps the server stateless).
    """
    if not db_account_exists(account_id):
        # We don't have a db session here; validation happens in import step.
        pass

    content = (await file.read()).decode("utf-8", errors="replace")
    try:
        headers, all_rows, fmt = _parse_csv_content(content)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Could not parse CSV: {e}")

    return schemas.CsvParseResponse(
        headers=headers,
        preview=all_rows[:5],
        all_rows=all_rows,
        detected_format=fmt,
    )


def db_account_exists(account_id: int) -> bool:
    """Placeholder — actual check is done in the import endpoint with a real db session."""
    return True


def _auto_category_name(description: str) -> Optional[str]:
    """
    Return a predefined category name if the description matches a known pattern.
    This catches inter-account transfers that should never count as spending.
    Add more patterns here as needed.
    """
    desc_lower = description.lower()
    # Chase checking: "Payment To Chase Card Ending In XXXX"
    # More broadly: any "payment to ... card ending in" phrasing
    if "card ending in" in desc_lower and "payment" in desc_lower:
        return "Credit Card Payment"
    return None


@router.post("/csv/import", response_model=schemas.CsvImportResult)
def import_csv(body: schemas.CsvImportRequest, db: Session = Depends(get_db)):
    """
    Step 2 of the CSV upload flow. Applies the user's column mapping to the rows
    returned by /csv/parse, inserts new transactions, and skips duplicates.

    Required keys in column_map: "date", "amount", "description"
    Optional key: "category" (set to empty string or omit to skip)

    Deduplication: a row is a duplicate if the same (date, amount, description,
    account_id) already exists in the DB.
    """
    if not db.query(models.Account).filter(models.Account.id == body.account_id).first():
        raise HTTPException(status_code=404, detail="Account not found")

    required = ("date", "amount", "description")
    for key in required:
        if key not in body.column_map:
            raise HTTPException(
                status_code=422, detail=f"column_map is missing required key: '{key}'"
            )

    date_col = body.column_map["date"]
    amount_col = body.column_map["amount"]
    desc_col = body.column_map["description"]
    cat_col = body.column_map.get("category", "")  # empty string means "skip"

    imported = 0
    skipped_duplicates = 0
    errors: list[str] = []

    for i, row in enumerate(body.all_rows, start=1):
        try:
            # ── Parse date ──────────────────────────────────────────────────
            raw_date = str(row.get(date_col) or "").strip()
            if not raw_date:
                errors.append(f"Row {i}: empty date, skipped")
                continue
            parsed_date = pd.to_datetime(raw_date).date()

            # ── Parse amount ────────────────────────────────────────────────
            raw_amount = str(row.get(amount_col) or "").strip().replace(",", "")
            if not raw_amount:
                errors.append(f"Row {i}: empty amount, skipped")
                continue
            parsed_amount = float(raw_amount)

            # ── Parse description ───────────────────────────────────────────
            parsed_desc = str(row.get(desc_col) or "").strip()
            if not parsed_desc:
                errors.append(f"Row {i}: empty description, skipped")
                continue

            # ── Deduplication ───────────────────────────────────────────────
            exists = db.query(models.Transaction).filter(
                models.Transaction.date == parsed_date,
                models.Transaction.amount == parsed_amount,
                models.Transaction.description == parsed_desc,
                models.Transaction.account_id == body.account_id,
            ).first()
            if exists:
                skipped_duplicates += 1
                continue

            # ── Category ─────────────────────────────────────────────────────
            category_id: Optional[int] = None

            # Step 1: use the CSV column mapping if one was provided
            if cat_col:
                raw_cat = str(row.get(cat_col) or "").strip()
                if raw_cat:
                    cat = db.query(models.Category).filter(
                        models.Category.name == raw_cat
                    ).first()
                    if not cat:
                        cat = models.Category(name=raw_cat, is_custom=True)
                        db.add(cat)
                        db.flush()  # get the id without a full commit
                    category_id = cat.id

            # Step 2: if no category yet, check description patterns.
            # This auto-tags credit card payments and similar transfers.
            if category_id is None:
                auto_name = _auto_category_name(parsed_desc)
                if auto_name:
                    auto_cat = db.query(models.Category).filter(
                        models.Category.name == auto_name
                    ).first()
                    if auto_cat:
                        category_id = auto_cat.id

            # ── Insert ──────────────────────────────────────────────────────
            tx = models.Transaction(
                date=parsed_date,
                amount=parsed_amount,
                description=parsed_desc,
                category_id=category_id,
                account_id=body.account_id,
                source="csv_upload",
                # batch_id assigned below after the batch record is created
            )
            db.add(tx)
            imported += 1

        except Exception as e:
            errors.append(f"Row {i}: {e}")

    # ── Create batch record and link transactions ────────────────────────────
    if imported > 0:
        batch = models.CsvUploadBatch(
            account_id=body.account_id,
            filename=body.filename or "unknown.csv",
            uploaded_at=datetime.utcnow(),
            transaction_count=imported,
        )
        db.add(batch)
        db.flush()  # get batch.id before the full commit

        # Link newly inserted transactions (no batch_id yet) to this batch
        db.query(models.Transaction).filter(
            models.Transaction.account_id == body.account_id,
            models.Transaction.source == "csv_upload",
            models.Transaction.batch_id.is_(None),
        ).update({"batch_id": batch.id}, synchronize_session=False)

    db.commit()
    return schemas.CsvImportResult(
        imported=imported,
        skipped_duplicates=skipped_duplicates,
        errors=errors,
    )


# ── CSV Batch endpoints ─────────────────────────────────────────────────────────

@router.get("/csv/batches", response_model=list[schemas.CsvUploadBatchInfo])
def list_csv_batches(db: Session = Depends(get_db)):
    """List all CSV upload batches, newest first."""
    rows = (
        db.query(models.CsvUploadBatch, models.Account.name)
        .join(models.Account, models.CsvUploadBatch.account_id == models.Account.id)
        .order_by(models.CsvUploadBatch.uploaded_at.desc())
        .all()
    )
    return [
        schemas.CsvUploadBatchInfo(
            id=batch.id,
            account_id=batch.account_id,
            account_name=acc_name,
            filename=batch.filename,
            uploaded_at=batch.uploaded_at,
            transaction_count=batch.transaction_count,
        )
        for batch, acc_name in rows
    ]


@router.delete("/csv/batches/{batch_id}", status_code=204)
def delete_csv_batch(batch_id: int, db: Session = Depends(get_db)):
    """Delete a CSV upload batch and all transactions linked to it."""
    batch = db.query(models.CsvUploadBatch).filter(models.CsvUploadBatch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")
    db.query(models.Transaction).filter(
        models.Transaction.batch_id == batch_id
    ).delete(synchronize_session=False)
    db.delete(batch)
    db.commit()
