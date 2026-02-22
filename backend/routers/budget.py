from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/v1")

# Categories excluded from spending summaries (not real expenses)
EXCLUDED_CATEGORIES = {"Income", "Savings Transfer", "Investment"}


# ── Budget CRUD ────────────────────────────────────────────────────────────────

@router.get("/budgets", response_model=list[schemas.BudgetTarget])
def get_budgets(month: str, db: Session = Depends(get_db)):
    """List all budget targets for a given month (YYYY-MM)."""
    rows = (
        db.query(models.BudgetTarget, models.Category.name)
        .join(models.Category, models.BudgetTarget.category_id == models.Category.id)
        .filter(models.BudgetTarget.month == month)
        .all()
    )
    return [
        schemas.BudgetTarget(
            id=bt.id,
            category_id=bt.category_id,
            category_name=name,
            monthly_target=bt.monthly_target,
            month=bt.month,
        )
        for bt, name in rows
    ]


@router.post("/budgets", response_model=schemas.BudgetTarget, status_code=201)
def set_budget(data: schemas.BudgetTargetCreate, db: Session = Depends(get_db)):
    """Create or update (upsert) a budget target for a category + month."""
    cat = db.query(models.Category).filter(models.Category.id == data.category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    # Upsert: update if exists, create if not
    existing = (
        db.query(models.BudgetTarget)
        .filter(
            models.BudgetTarget.category_id == data.category_id,
            models.BudgetTarget.month == data.month,
        )
        .first()
    )
    if existing:
        existing.monthly_target = data.monthly_target
        db.commit()
        db.refresh(existing)
        bt = existing
    else:
        bt = models.BudgetTarget(**data.model_dump())
        db.add(bt)
        db.commit()
        db.refresh(bt)

    return schemas.BudgetTarget(
        id=bt.id,
        category_id=bt.category_id,
        category_name=cat.name,
        monthly_target=bt.monthly_target,
        month=bt.month,
    )


@router.delete("/budgets/{budget_id}", status_code=204)
def delete_budget(budget_id: int, db: Session = Depends(get_db)):
    """Remove a budget target."""
    bt = db.query(models.BudgetTarget).filter(models.BudgetTarget.id == budget_id).first()
    if not bt:
        raise HTTPException(status_code=404, detail="Budget not found")
    db.delete(bt)
    db.commit()


# ── Spending Endpoints ─────────────────────────────────────────────────────────

@router.get("/spending/summary", response_model=list[schemas.SpendingSummaryItem])
def get_spending_summary(month: str, db: Session = Depends(get_db)):
    """
    Spending by category for a given month (YYYY-MM).
    Includes categories with transactions OR an active budget.
    Excludes Income / Savings Transfer / Investment.
    """
    year, mon = month.split("-")

    # Sum expenses (negative amounts) grouped by category for this month
    rows = (
        db.query(
            models.Transaction.category_id,
            models.Category.name,
            func.sum(models.Transaction.amount).label("total"),
        )
        .outerjoin(models.Category, models.Transaction.category_id == models.Category.id)
        .filter(
            func.strftime("%Y", models.Transaction.date) == year,
            func.strftime("%m", models.Transaction.date) == mon,
            models.Transaction.amount < 0,
        )
        .group_by(models.Transaction.category_id, models.Category.name)
        .all()
    )

    # Build spending map, skipping excluded categories
    spending: dict[int | None, dict] = {}
    for category_id, name, total in rows:
        cat_name = name or "Uncategorized"
        if cat_name in EXCLUDED_CATEGORIES:
            continue
        spending[category_id] = {
            "category_id": category_id,
            "category_name": cat_name,
            "total_spent": abs(total),
        }

    # Load budgets for the month to overlay targets + budget_ids
    budgets = (
        db.query(models.BudgetTarget, models.Category.name)
        .join(models.Category, models.BudgetTarget.category_id == models.Category.id)
        .filter(models.BudgetTarget.month == month)
        .all()
    )
    budget_map = {bt.category_id: (bt.id, bt.monthly_target, name) for bt, name in budgets}

    result = []

    # Categories that have spending this month
    for cat_id, item in spending.items():
        budget_info = budget_map.get(cat_id)
        budget_id = budget_info[0] if budget_info else None
        budget_target = budget_info[1] if budget_info else None
        result.append(
            schemas.SpendingSummaryItem(
                budget_id=budget_id,
                category_id=item["category_id"],
                category_name=item["category_name"],
                total_spent=item["total_spent"],
                budget_target=budget_target,
            )
        )

    # Categories with a budget but no transactions this month
    for cat_id, (budget_id, target, name) in budget_map.items():
        if cat_id not in spending:
            result.append(
                schemas.SpendingSummaryItem(
                    budget_id=budget_id,
                    category_id=cat_id,
                    category_name=name,
                    total_spent=0.0,
                    budget_target=target,
                )
            )

    result.sort(key=lambda x: x.total_spent, reverse=True)
    return result


@router.get("/spending/monthly", response_model=list[schemas.MonthlyTotal])
def get_monthly_spending(months: int = 6, db: Session = Depends(get_db)):
    """
    Total expense spending per month for the last N months.
    Sorted ascending (oldest → newest) so charts render left-to-right.
    """
    rows = (
        db.query(
            func.strftime("%Y-%m", models.Transaction.date).label("month"),
            func.sum(models.Transaction.amount).label("total"),
        )
        .filter(models.Transaction.amount < 0)
        .group_by(func.strftime("%Y-%m", models.Transaction.date))
        .order_by(func.strftime("%Y-%m", models.Transaction.date).desc())
        .limit(months)
        .all()
    )
    # Reverse so the chart goes oldest → newest
    return [
        schemas.MonthlyTotal(month=r.month, total_spent=abs(r.total))
        for r in reversed(rows)
    ]
