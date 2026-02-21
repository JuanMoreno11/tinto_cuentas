from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/v1/accounts", tags=["accounts"])


@router.get("", response_model=list[schemas.Account])
def list_accounts(db: Session = Depends(get_db)):
    return db.query(models.Account).all()


@router.post("", response_model=schemas.Account, status_code=201)
def create_account(body: schemas.AccountCreate, db: Session = Depends(get_db)):
    account = models.Account(**body.model_dump())
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


@router.put("/{account_id}", response_model=schemas.Account)
def update_account(
    account_id: int, body: schemas.AccountUpdate, db: Session = Depends(get_db)
):
    account = db.query(models.Account).filter(models.Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")

    # Only update fields that were actually sent
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(account, field, value)

    db.commit()
    db.refresh(account)
    return account


@router.delete("/{account_id}", status_code=204)
def delete_account(account_id: int, db: Session = Depends(get_db)):
    account = db.query(models.Account).filter(models.Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")

    # Delete related snapshots and transactions before removing the account
    db.query(models.BalanceSnapshot).filter(
        models.BalanceSnapshot.account_id == account_id
    ).delete()
    db.query(models.Transaction).filter(
        models.Transaction.account_id == account_id
    ).delete()

    db.delete(account)
    db.commit()
