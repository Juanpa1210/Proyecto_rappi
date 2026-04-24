from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

# ── Provider status options per ticket category ───────────────────────────────
PROVIDER_STATUSES = {
    "alta":   ["pendiente", "revisado", "preparado", "asignado", "entregado", "no_entregado", "finalizado"],
    "baja":   ["pendiente", "revisado", "asignado", "contactado", "devuelto", "no_devuelto", "finalizado"],
    "cambio": ["pendiente", "revisado", "preparado", "asignado", "enviado", "devuelto", "no_devuelto", "finalizado"],
}

# Statuses that make a ticket visible to providers
PROVIDER_VISIBLE_STATUSES = {
    "asignado",
    "entregado", "no_entregado",
    "contactado", "devuelto", "no_devuelto",
    "enviado",
    "finalizado",
    "aprobado", "rechazado",   # providers see the outcome after IT reviews
}

# States admin / IT can set (pre-provider workflow + approval outcomes)
ADMIN_STATUSES = {
    "alta":   ["pendiente", "revisado", "preparado", "asignado", "aprobado", "rechazado"],
    "baja":   ["pendiente", "revisado", "asignado", "aprobado", "rechazado"],
    "cambio": ["pendiente", "revisado", "preparado", "asignado", "aprobado", "rechazado"],
}

# States providers can set (post-assignment, including final close)
PROVIDER_ACTION_STATUSES = {
    "alta":   ["entregado", "no_entregado", "finalizado"],
    "baja":   ["contactado", "devuelto", "no_devuelto", "finalizado"],
    "cambio": ["enviado", "devuelto", "no_devuelto", "finalizado"],
}

# Statuses that appear in the approval queue (waiting for IT/admin review)
PENDING_APPROVAL_STATUS = "finalizado"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="provider")  # "admin", "provider", or "it_personal"
    country = Column(String, nullable=True)  # for providers: AR, EC, CL, PE, CO, etc.
    is_active = Column(Boolean, default=True)
    # Personal Jira credentials (only for it_personal role)
    jira_email     = Column(String, nullable=True)
    jira_api_token = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class JiraConfig(Base):
    __tablename__ = "jira_config"

    id = Column(Integer, primary_key=True, index=True)
    base_url = Column(String, nullable=False)
    email = Column(String, nullable=False)
    api_token = Column(String, nullable=False)
    itsupport_project = Column(String, default="ITSUPPORT")
    itonb_project = Column(String, default="ITONB")
    # Comma-separated country codes, empty = all countries
    active_countries = Column(String, default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class InventoryItem(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    # Device identification
    serial_number = Column(String, unique=True, index=True, nullable=False)
    hostname = Column(String, index=True)
    brand = Column(String)
    model = Column(String)
    device_type = Column(String)  # laptop, desktop, monitor, peripheral, etc.
    # Status: stock, assigned, review, no_usar
    status = Column(String, default="stock")
    country = Column(String, index=True)
    # Assignment info
    assigned_to_name = Column(String, nullable=True)
    assigned_to_email = Column(String, nullable=True)
    assigned_to_team = Column(String, nullable=True)
    assigned_date = Column(String, nullable=True)
    jira_ticket_key = Column(String, nullable=True)
    # Device specs
    processor = Column(String, nullable=True)
    ram_gb = Column(Integer, nullable=True)
    storage_gb = Column(Integer, nullable=True)
    os = Column(String, nullable=True)
    # Other
    purchase_date = Column(String, nullable=True)
    warranty_date = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class TicketNote(Base):
    """
    Audit log of notes/observations per ticket.
    Notes are editable within 60 seconds of creation, then locked.
    """
    __tablename__ = "ticket_notes"

    id              = Column(Integer, primary_key=True, index=True)
    ticket_key      = Column(String, index=True, nullable=False)
    content         = Column(Text, nullable=False)
    created_by_name = Column(String, nullable=True)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    updated_at      = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TicketProviderStatus(Base):
    """
    Local (non-Jira) status tracking for provider workflow per ticket.
    Allows admins and providers to communicate progress without touching Jira.
    """
    __tablename__ = "ticket_provider_status"

    id              = Column(Integer, primary_key=True, index=True)
    ticket_key      = Column(String, unique=True, index=True, nullable=False)
    ticket_category = Column(String, nullable=False)           # alta | baja | cambio
    provider_status = Column(String, nullable=False, default="pendiente")
    notes           = Column(Text, nullable=True)
    country         = Column(String, nullable=True)            # country of the provider who updated
    updated_by_name = Column(String, nullable=True)            # display name for audit
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    updated_at      = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
