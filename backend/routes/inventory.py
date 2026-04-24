from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
import models, schemas, auth
from database import get_db

router = APIRouter(prefix="/api/inventory", tags=["inventory"])


@router.get("/", response_model=List[schemas.InventoryOut])
async def list_inventory(
    status: Optional[str] = Query(None),
    country: Optional[str] = Query(None),
    device_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    query = db.query(models.InventoryItem)

    # Providers are strictly locked to their assigned country
    if current_user.role == "provider":
        if not current_user.country:
            return []  # No country configured → no data
        query = query.filter(models.InventoryItem.country == current_user.country)
    elif country:
        query = query.filter(models.InventoryItem.country == country)

    if status:
        query = query.filter(models.InventoryItem.status == status)
    if device_type:
        query = query.filter(models.InventoryItem.device_type == device_type)
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            models.InventoryItem.serial_number.ilike(search_term) |
            models.InventoryItem.hostname.ilike(search_term) |
            models.InventoryItem.assigned_to_name.ilike(search_term) |
            models.InventoryItem.assigned_to_email.ilike(search_term) |
            models.InventoryItem.brand.ilike(search_term) |
            models.InventoryItem.model.ilike(search_term)
        )

    return query.order_by(models.InventoryItem.created_at.desc()).all()


@router.get("/stats")
async def inventory_stats(
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    query = db.query(models.InventoryItem)
    if current_user.role == "provider":
        if not current_user.country:
            return {"total": 0, "by_status": {}, "by_country": {}, "by_type": {}}
        query = query.filter(models.InventoryItem.country == current_user.country)

    items = query.all()
    by_status = {"stock": 0, "assigned": 0, "review": 0, "no_usar": 0}
    by_country: dict = {}
    by_type: dict = {}

    for item in items:
        s = item.status or "stock"
        if s in by_status:
            by_status[s] += 1
        co = item.country or "Sin país"
        by_country[co] = by_country.get(co, 0) + 1
        dt = item.device_type or "Sin tipo"
        by_type[dt] = by_type.get(dt, 0) + 1

    return {
        "total": len(items),
        "by_status": by_status,
        "by_country": by_country,
        "by_type": by_type,
    }


@router.get("/{item_id}", response_model=schemas.InventoryOut)
async def get_inventory_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    return item


@router.post("/", response_model=schemas.InventoryOut)
async def create_inventory_item(
    item_data: schemas.InventoryCreate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    if db.query(models.InventoryItem).filter(models.InventoryItem.serial_number == item_data.serial_number).first():
        raise HTTPException(status_code=400, detail="Ya existe un equipo con ese número de serie")

    db_item = models.InventoryItem(**item_data.model_dump())
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    return db_item


@router.put("/{item_id}", response_model=schemas.InventoryOut)
async def update_inventory_item(
    item_id: int,
    item_data: schemas.InventoryUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    db_item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")

    for key, value in item_data.model_dump(exclude_unset=True).items():
        setattr(db_item, key, value)

    db.commit()
    db.refresh(db_item)
    return db_item


@router.delete("/{item_id}")
async def delete_inventory_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    db_item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    db.delete(db_item)
    db.commit()
    return {"message": "Equipo eliminado"}
