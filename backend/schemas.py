from pydantic import BaseModel, EmailStr
from typing import Optional, List, Any
from datetime import datetime


# ── Auth ──────────────────────────────────────────────────────────────────────
class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    username: Optional[str] = None


# ── Users ─────────────────────────────────────────────────────────────────────
class UserBase(BaseModel):
    username: str
    email: str
    full_name: Optional[str] = None
    role: str = "provider"
    country: Optional[str] = None
    is_active: bool = True


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    email: Optional[str] = None
    full_name: Optional[str] = None
    role: Optional[str] = None
    country: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None


class UserOut(UserBase):
    id: int
    created_at: Optional[datetime] = None
    jira_email: Optional[str] = None   # exposed, but never the token

    class Config:
        from_attributes = True


# ── Jira Config ───────────────────────────────────────────────────────────────
class JiraConfigBase(BaseModel):
    base_url: str
    email: str
    api_token: str
    itsupport_project: str = "ITSUPPORT"
    itonb_project: str = "ITONB"
    # Comma-separated list of active country codes, e.g. "AR,CO,CL"
    # Empty string means all countries
    active_countries: str = ""


class JiraConfigCreate(JiraConfigBase):
    pass


class JiraConfigOut(BaseModel):
    id: int
    base_url: str
    email: str
    itsupport_project: str
    itonb_project: str
    active_countries: str = ""
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ── Inventory ─────────────────────────────────────────────────────────────────
class InventoryBase(BaseModel):
    serial_number: str
    hostname: Optional[str] = None
    brand: Optional[str] = None
    model: Optional[str] = None
    device_type: Optional[str] = None
    status: str = "stock"
    country: Optional[str] = None
    assigned_to_name: Optional[str] = None
    assigned_to_email: Optional[str] = None
    assigned_to_team: Optional[str] = None
    assigned_date: Optional[str] = None
    jira_ticket_key: Optional[str] = None
    processor: Optional[str] = None
    ram_gb: Optional[int] = None
    storage_gb: Optional[int] = None
    os: Optional[str] = None
    purchase_date: Optional[str] = None
    warranty_date: Optional[str] = None
    notes: Optional[str] = None


class InventoryCreate(InventoryBase):
    pass


class InventoryUpdate(BaseModel):
    hostname: Optional[str] = None
    brand: Optional[str] = None
    model: Optional[str] = None
    device_type: Optional[str] = None
    status: Optional[str] = None
    country: Optional[str] = None
    assigned_to_name: Optional[str] = None
    assigned_to_email: Optional[str] = None
    assigned_to_team: Optional[str] = None
    assigned_date: Optional[str] = None
    jira_ticket_key: Optional[str] = None
    processor: Optional[str] = None
    ram_gb: Optional[int] = None
    storage_gb: Optional[int] = None
    os: Optional[str] = None
    purchase_date: Optional[str] = None
    warranty_date: Optional[str] = None
    notes: Optional[str] = None


class InventoryOut(InventoryBase):
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ── Jira Tickets ──────────────────────────────────────────────────────────────
class JiraTicket(BaseModel):
    key: str
    summary: str
    status: str
    issue_type: str
    ticket_category: str  # alta, baja, cambio
    priority: str
    reporter: str
    assignee: Optional[str] = None
    created: str
    updated: str
    project: str
    country: Optional[str] = None
    employee_firstname: Optional[str] = None
    employee_lastname: Optional[str] = None
    employee_email: Optional[str] = None
    employee_position: Optional[str] = None
    employee_team: Optional[str] = None
    employee_department: Optional[str] = None
    employee_company: Optional[str] = None
    employee_address: Optional[str] = None
    employee_city: Optional[str] = None
    personal_email: Optional[str] = None
    # Alta
    delivery_date: Optional[str] = None
    # Baja
    termination_date: Optional[str] = None
    termination_type: Optional[str] = None
    asset_status: Optional[str] = None
    # Cambio
    serial_number: Optional[str] = None
    hostname: Optional[str] = None
    approval_status: Optional[str] = None
    change_type: Optional[str] = None


class DashboardStats(BaseModel):
    total_tickets: int
    altas: int
    bajas: int
    cambios: int
    by_country: dict
    by_status: dict
    by_month: list


# ── Personal Jira credentials ─────────────────────────────────────────────────
class JiraCredentialsUpdate(BaseModel):
    jira_email: str
    jira_api_token: str


# ── Ticket notes log ──────────────────────────────────────────────────────────
class TicketNoteCreate(BaseModel):
    content: str


class TicketNoteUpdate(BaseModel):
    content: str


class TicketNoteOut(BaseModel):
    id: int
    ticket_key: str
    content: str
    created_by_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Provider ticket status ─────────────────────────────────────────────────────
class ProviderStatusUpdate(BaseModel):
    ticket_category: str       # alta | baja | cambio (needed to validate status options)
    provider_status: str
    notes: Optional[str] = None


class ProviderStatusOut(BaseModel):
    ticket_key: str
    ticket_category: str
    provider_status: str
    notes: Optional[str] = None
    updated_by_name: Optional[str] = None
    country: Optional[str] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
