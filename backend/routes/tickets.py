from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime, timezone
import auth, jira_client
import models, schemas
from models import PROVIDER_STATUSES, PROVIDER_VISIBLE_STATUSES, ADMIN_STATUSES, PROVIDER_ACTION_STATUSES, PENDING_APPROVAL_STATUS
from database import get_db

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

# ── SLA config ────────────────────────────────────────────────────────────────
SLA_DAYS = {"alta": 5, "baja": 7, "cambio": 3}

CLOSED_STATUSES = {
    "closed", "resuelto", "finalizada", "cancelado", "recuperado",
    "entregado en termino", "entregado en término",
    "nunca tuvo equipo",
}


def _parse_dt(s: Optional[str]) -> Optional[datetime]:
    if not s:
        return None
    s = s.replace("+0000", "+00:00").replace("-0000", "+00:00")
    try:
        return datetime.fromisoformat(s)
    except Exception:
        return None


def _compute_sla(tickets: list) -> dict:
    now = datetime.now(timezone.utc)
    resolution_days: list[float] = []
    active_ages: list[float] = []
    within_sla = 0
    breached = 0

    for t in tickets:
        cat = t.get("ticket_category", "")
        sla_target = SLA_DAYS.get(cat, 5)
        status_lower = t.get("status", "").lower()
        created = _parse_dt(t.get("created"))
        updated = _parse_dt(t.get("updated"))

        if not created:
            continue

        is_closed = status_lower in CLOSED_STATUSES
        if is_closed and updated:
            days = (updated - created).total_seconds() / 86400
            resolution_days.append(days)
            if days <= sla_target:
                within_sla += 1
            else:
                breached += 1
        else:
            age = (now - created).total_seconds() / 86400
            active_ages.append(age)

    total_resolved = len(resolution_days)
    total_active = len(active_ages)

    return {
        "avg_resolution_days": round(sum(resolution_days) / total_resolved, 1) if total_resolved else None,
        "avg_active_age_days": round(sum(active_ages) / total_active, 1) if total_active else None,
        "within_sla": within_sla,
        "breached_sla": breached,
        "sla_compliance_pct": round(within_sla / total_resolved * 100, 1) if total_resolved else None,
        "total_resolved": total_resolved,
        "total_active": total_active,
    }


def _enrich_provider_statuses(tickets: list, db: Session) -> list:
    """Attach local provider status fields to each ticket dict (single DB query)."""
    if not tickets:
        return tickets
    keys = [t["key"] for t in tickets]
    rows = db.query(models.TicketProviderStatus).filter(
        models.TicketProviderStatus.ticket_key.in_(keys)
    ).all()
    status_map = {r.ticket_key: r for r in rows}

    for ticket in tickets:
        row = status_map.get(ticket["key"])
        ticket["provider_status"]     = row.provider_status if row else "pendiente"
        ticket["provider_notes"]      = row.notes if row else None
        ticket["provider_updated_by"] = row.updated_by_name if row else None
        ticket["provider_updated_at"] = row.updated_at.isoformat() if (row and row.updated_at) else None

    return tickets


# ── Routes ────────────────────────────────────────────────────────────────────

@router.get("/")
async def get_tickets(
    category: Optional[str] = Query(None, description="alta, baja, cambio"),
    country: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None, description="YYYY-MM-DD"),
    active_only: bool = Query(False, description="Solo tickets en estado activo/pendiente"),
    max_results: int = Query(1000, le=5000),
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    if current_user.role == "provider":
        if not current_user.country:
            return {"tickets": [], "total": 0}
        filter_country = current_user.country
    else:
        filter_country = country

    # Use personal Jira credentials if the user is it_personal
    override_email = override_token = None
    if current_user.role == "it_personal" and current_user.jira_email and current_user.jira_api_token:
        override_email = current_user.jira_email
        override_token = current_user.jira_api_token

    try:
        tickets = await jira_client.fetch_tickets(
            db=db,
            country=filter_country,
            category=category,
            status_filter=status,
            date_from=date_from,
            active_only=active_only,
            max_results=max_results,
            override_email=override_email,
            override_token=override_token,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    tickets = _enrich_provider_statuses(tickets, db)

    # Providers only see tickets that have been explicitly assigned to them
    if current_user.role == "provider":
        tickets = [t for t in tickets if t.get("provider_status") in PROVIDER_VISIBLE_STATUSES]

    return {"tickets": tickets, "total": len(tickets)}


@router.get("/stats/dashboard")
async def get_dashboard_stats(
    country: Optional[str] = Query(None),
    category: Optional[str] = Query(None, description="alta, baja, cambio — filtra estados y SLA"),
    date_from: Optional[str] = Query(None, description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    if current_user.role == "provider":
        if not current_user.country:
            return {
                "total_tickets": 0, "altas": 0, "bajas": 0, "cambios": 0,
                "by_country": {}, "by_status": {}, "by_month": [],
                "sla": {"avg_resolution_days": None, "avg_active_age_days": None,
                        "within_sla": 0, "breached_sla": 0,
                        "sla_compliance_pct": None, "total_resolved": 0, "total_active": 0},
            }
        filter_country = current_user.country
    else:
        filter_country = country

    override_email = override_token = None
    if current_user.role == "it_personal" and current_user.jira_email and current_user.jira_api_token:
        override_email = current_user.jira_email
        override_token = current_user.jira_api_token

    try:
        tickets = await jira_client.fetch_tickets(
            db=db,
            country=filter_country,
            date_from=date_from,
            max_results=2000,
            override_email=override_email,
            override_token=override_token,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    tickets = _enrich_provider_statuses(tickets, db)

    # Providers only see tickets that have been explicitly assigned to them
    if current_user.role == "provider":
        tickets = [t for t in tickets if t.get("provider_status") in PROVIDER_VISIBLE_STATUSES]

    by_category_total = {"alta": 0, "baja": 0, "cambio": 0}
    for t in tickets:
        cat = t.get("ticket_category", "")
        if cat in by_category_total:
            by_category_total[cat] += 1

    detail_tickets = (
        [t for t in tickets if t.get("ticket_category") == category]
        if category else tickets
    )

    by_status: dict = {}
    by_country: dict = {}
    by_month: dict = {}

    for t in detail_tickets:
        st = t.get("status", "Sin estado")
        by_status[st] = by_status.get(st, 0) + 1
        co = t.get("country", "Sin país")
        by_country[co] = by_country.get(co, 0) + 1
        created = t.get("created", "")
        if created and len(created) >= 7:
            month = created[:7]
            by_month[month] = by_month.get(month, 0) + 1

    by_month_list = [{"month": k, "count": v} for k, v in sorted(by_month.items())]
    sla = _compute_sla(detail_tickets)
    if category:
        sla["sla_target_days"] = SLA_DAYS.get(category, 5)

    return {
        "total_tickets": len(detail_tickets),
        "altas": by_category_total["alta"],
        "bajas": by_category_total["baja"],
        "cambios": by_category_total["cambio"],
        "by_country": by_country,
        "by_status": by_status,
        "by_month": by_month_list,
        "sla": sla,
    }


@router.put("/{ticket_key}/provider-status", response_model=schemas.ProviderStatusOut)
async def update_provider_status(
    ticket_key: str,
    status_data: schemas.ProviderStatusUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    """Update local provider workflow status for a ticket (does NOT touch Jira)."""
    # Validate provider access
    if current_user.role == "provider" and not current_user.country:
        raise HTTPException(status_code=403, detail="Sin país asignado")

    # Role-based status restriction
    if current_user.role == "provider":
        allowed = PROVIDER_ACTION_STATUSES.get(status_data.ticket_category, [])
        if status_data.provider_status not in allowed:
            raise HTTPException(
                status_code=403,
                detail=f"Los proveedores solo pueden establecer: {allowed}",
            )
    elif current_user.role in ("admin", "it_personal"):
        allowed = ADMIN_STATUSES.get(status_data.ticket_category, [])
        if status_data.provider_status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"Admins/IT solo pueden establecer: {allowed}",
            )
    else:
        # Fallback: validate against full list
        valid = PROVIDER_STATUSES.get(status_data.ticket_category, [])
        if status_data.provider_status not in valid:
            raise HTTPException(
                status_code=400,
                detail=f"Estado '{status_data.provider_status}' inválido. Opciones: {valid}",
            )

    updater_name = current_user.full_name or current_user.username

    existing = db.query(models.TicketProviderStatus).filter(
        models.TicketProviderStatus.ticket_key == ticket_key
    ).first()

    if existing:
        existing.ticket_category = status_data.ticket_category
        existing.provider_status = status_data.provider_status
        existing.notes           = status_data.notes
        existing.updated_by_name = updater_name
        existing.country         = current_user.country
        db.commit()
        db.refresh(existing)
    else:
        new_row = models.TicketProviderStatus(
            ticket_key      = ticket_key,
            ticket_category = status_data.ticket_category,
            provider_status = status_data.provider_status,
            notes           = status_data.notes,
            updated_by_name = updater_name,
            country         = current_user.country,
        )
        db.add(new_row)
        db.commit()
        db.refresh(new_row)
        existing = new_row

    # Auto-create a note log entry when a note is provided with the status change
    if status_data.notes and status_data.notes.strip():
        note_entry = models.TicketNote(
            ticket_key      = ticket_key,
            content         = status_data.notes.strip(),
            created_by_name = updater_name,
        )
        db.add(note_entry)
        db.commit()

    return existing


# ── Note log endpoints ────────────────────────────────────────────────────────

NOTE_EDIT_WINDOW_SECONDS = 180


@router.get("/{ticket_key}/notes", response_model=list[schemas.TicketNoteOut])
async def get_notes(
    ticket_key: str,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    notes = db.query(models.TicketNote).filter(
        models.TicketNote.ticket_key == ticket_key
    ).order_by(models.TicketNote.created_at.desc()).all()
    return notes


@router.post("/{ticket_key}/notes", response_model=schemas.TicketNoteOut, status_code=201)
async def create_note(
    ticket_key: str,
    note_data: schemas.TicketNoteCreate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    if not note_data.content.strip():
        raise HTTPException(status_code=400, detail="El contenido no puede estar vacío")
    note = models.TicketNote(
        ticket_key      = ticket_key,
        content         = note_data.content.strip(),
        created_by_name = current_user.full_name or current_user.username,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.put("/{ticket_key}/notes/{note_id}", response_model=schemas.TicketNoteOut)
async def update_note(
    ticket_key: str,
    note_id: int,
    note_data: schemas.TicketNoteUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    note = db.query(models.TicketNote).filter(
        models.TicketNote.id == note_id,
        models.TicketNote.ticket_key == ticket_key,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="Nota no encontrada")

    # Enforce 60-second edit window
    age = (datetime.now(timezone.utc) - note.created_at.replace(tzinfo=timezone.utc)).total_seconds()
    if age > NOTE_EDIT_WINDOW_SECONDS:
        raise HTTPException(status_code=403, detail="El tiempo de edición expiró (60 segundos)")

    if not note_data.content.strip():
        raise HTTPException(status_code=400, detail="El contenido no puede estar vacío")

    note.content = note_data.content.strip()
    db.commit()
    db.refresh(note)
    return note


@router.delete("/{ticket_key}/notes/{note_id}", status_code=204)
async def delete_note(
    ticket_key: str,
    note_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    note = db.query(models.TicketNote).filter(
        models.TicketNote.id == note_id,
        models.TicketNote.ticket_key == ticket_key,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="Nota no encontrada")

    age = (datetime.now(timezone.utc) - note.created_at.replace(tzinfo=timezone.utc)).total_seconds()
    if age > NOTE_EDIT_WINDOW_SECONDS:
        raise HTTPException(status_code=403, detail="El tiempo de edición expiró (60 segundos)")

    db.delete(note)
    db.commit()


# ── Approval queue ────────────────────────────────────────────────────────────

@router.get("/approval-queue")
async def get_approval_queue(
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    """Returns all tickets with provider_status='finalizado' for admin/IT review."""
    if current_user.role not in ("admin", "it_personal"):
        raise HTTPException(status_code=403, detail="Solo admins e IT pueden acceder a la cola de aprobación")

    # Load all finalized records from local DB
    finalized_rows = db.query(models.TicketProviderStatus).filter(
        models.TicketProviderStatus.provider_status == PENDING_APPROVAL_STATUS
    ).order_by(models.TicketProviderStatus.updated_at.desc()).all()

    if not finalized_rows:
        return {"tickets": [], "total": 0}

    # Build status map for enrichment
    status_map = {r.ticket_key: r for r in finalized_rows}
    ticket_keys = list(status_map.keys())

    # Fetch Jira data for all finalized tickets in one JQL query
    override_email = override_token = None
    if current_user.role == "it_personal" and current_user.jira_email and current_user.jira_api_token:
        override_email = current_user.jira_email
        override_token = current_user.jira_api_token

    try:
        tickets = await jira_client.fetch_tickets_by_keys(
            db=db,
            ticket_keys=ticket_keys,
            override_email=override_email,
            override_token=override_token,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    # Enrich with local status data
    for ticket in tickets:
        row = status_map.get(ticket["key"])
        if row:
            ticket["provider_status"]     = row.provider_status
            ticket["provider_notes"]      = row.notes
            ticket["provider_updated_by"] = row.updated_by_name
            ticket["provider_updated_at"] = row.updated_at.isoformat() if row.updated_at else None

    return {"tickets": tickets, "total": len(tickets)}


@router.get("/{ticket_key}")
async def get_ticket(
    ticket_key: str,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    override_email = override_token = None
    if current_user.role == "it_personal" and current_user.jira_email and current_user.jira_api_token:
        override_email = current_user.jira_email
        override_token = current_user.jira_api_token

    ticket = await jira_client.fetch_single_ticket(db, ticket_key, override_email, override_token)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket no encontrado")

    if current_user.role == "provider" and current_user.country:
        from jira_client import COUNTRY_MAP
        provider_country = COUNTRY_MAP.get(current_user.country, current_user.country)
        ticket_country = ticket.get("country", "")
        if ticket_country and ticket_country != provider_country:
            raise HTTPException(status_code=403, detail="Sin acceso a este ticket")

    # Enrich with provider status
    _enrich_provider_statuses([ticket], db)

    # Providers only see tickets explicitly assigned to them
    if current_user.role == "provider":
        if ticket.get("provider_status") not in PROVIDER_VISIBLE_STATUSES:
            raise HTTPException(status_code=403, detail="Este ticket aún no fue asignado a proveedores")

    return ticket
