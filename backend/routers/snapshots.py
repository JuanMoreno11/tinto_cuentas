from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/v1", tags=["snapshots"])


@router.get("/snapshots", response_model=list[schemas.Snapshot])
def list_snapshots(account_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(models.BalanceSnapshot)
    if account_id is not None:
        query = query.filter(models.BalanceSnapshot.account_id == account_id)
    return query.order_by(models.BalanceSnapshot.date.desc()).all()


@router.post("/snapshots", response_model=schemas.Snapshot, status_code=201)
def create_snapshot(body: schemas.SnapshotCreate, db: Session = Depends(get_db)):
    # Verify the account exists
    if not db.query(models.Account).filter(models.Account.id == body.account_id).first():
        raise HTTPException(status_code=404, detail="Account not found")

    snapshot = models.BalanceSnapshot(**body.model_dump())
    db.add(snapshot)
    db.commit()
    db.refresh(snapshot)
    return snapshot


@router.delete("/snapshots/{snapshot_id}", status_code=204)
def delete_snapshot(snapshot_id: int, db: Session = Depends(get_db)):
    snapshot = (
        db.query(models.BalanceSnapshot)
        .filter(models.BalanceSnapshot.id == snapshot_id)
        .first()
    )
    if not snapshot:
        raise HTTPException(status_code=404, detail="Snapshot not found")

    db.delete(snapshot)
    db.commit()


@router.get("/networth", response_model=list[schemas.NetWorthPoint])
def get_networth(db: Session = Depends(get_db)):
    """
    Returns one data point per day where at least one snapshot exists.
    Uses the most recent known balance for each account up to that date,
    so accounts without a snapshot on a given day are still counted.
    Credit card balances are subtracted (they're liabilities).
    """
    accounts = db.query(models.Account).all()
    account_type = {a.id: a.type for a in accounts}

    # All snapshots in ascending date order
    snapshots = (
        db.query(models.BalanceSnapshot)
        .order_by(models.BalanceSnapshot.date.asc())
        .all()
    )

    if not snapshots:
        return []

    last_balance: dict[int, float] = {}  # account_id → most recent balance
    result = []
    i = 0

    while i < len(snapshots):
        current_date = snapshots[i].date

        # Absorb all snapshots on the same date
        while i < len(snapshots) and snapshots[i].date == current_date:
            last_balance[snapshots[i].account_id] = snapshots[i].balance
            i += 1

        # Compute net worth: assets - liabilities
        net_worth = 0.0
        for account_id, balance in last_balance.items():
            if account_type.get(account_id) == "credit_card":
                net_worth -= balance
            else:
                net_worth += balance

        result.append(
            schemas.NetWorthPoint(
                date=current_date.isoformat(),
                net_worth=round(net_worth, 2),
            )
        )

    return result
