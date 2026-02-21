from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/v1/categories", tags=["categories"])


@router.get("", response_model=list[schemas.Category])
def list_categories(db: Session = Depends(get_db)):
    # Predefined first (is_custom=False → 0), then alphabetical within each group
    return (
        db.query(models.Category)
        .order_by(models.Category.is_custom.asc(), models.Category.name.asc())
        .all()
    )


@router.post("", response_model=schemas.Category, status_code=201)
def create_category(body: schemas.CategoryCreate, db: Session = Depends(get_db)):
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Category name cannot be empty")

    existing = db.query(models.Category).filter(models.Category.name == name).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Category '{name}' already exists")

    category = models.Category(name=name, is_custom=True)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.put("/{category_id}", response_model=schemas.Category)
def update_category(
    category_id: int, body: schemas.CategoryUpdate, db: Session = Depends(get_db)
):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    if not category.is_custom:
        raise HTTPException(status_code=403, detail="Built-in categories cannot be renamed")

    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Category name cannot be empty")

    # Check name collision with other categories
    conflict = (
        db.query(models.Category)
        .filter(models.Category.name == name, models.Category.id != category_id)
        .first()
    )
    if conflict:
        raise HTTPException(status_code=409, detail=f"Category '{name}' already exists")

    category.name = name
    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}", status_code=204)
def delete_category(category_id: int, db: Session = Depends(get_db)):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    if not category.is_custom:
        raise HTTPException(status_code=403, detail="Built-in categories cannot be deleted")

    # Null out category_id on any transactions that reference this category
    db.query(models.Transaction).filter(
        models.Transaction.category_id == category_id
    ).update({"category_id": None})

    db.delete(category)
    db.commit()
