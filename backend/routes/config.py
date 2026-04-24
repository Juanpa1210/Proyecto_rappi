from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from pydantic import BaseModel
import models, schemas, auth, jira_client
from database import get_db

router = APIRouter(prefix="/api/config", tags=["config"])


class JiraConfigUpdate(BaseModel):
    base_url: str
    email: str
    api_token: Optional[str] = ""   # empty = keep existing token
    itsupport_project: str = "ITSUPPORT"
    itonb_project: str = "ITONB"
    active_countries: str = ""


@router.get("/jira", response_model=schemas.JiraConfigOut)
async def get_jira_config(
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    config = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    if not config:
        raise HTTPException(status_code=404, detail="No hay configuración de Jira guardada")
    return config


@router.post("/jira", response_model=schemas.JiraConfigOut)
async def save_jira_config(
    config_data: JiraConfigUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    # If token is empty, reuse the existing stored token
    existing = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    token = config_data.api_token.strip() if config_data.api_token else ""

    if not token:
        if not existing:
            raise HTTPException(status_code=400, detail="No hay token guardado. Ingresá el API Token.")
        token = existing.api_token

    # Only test connection if a new token was provided, or no existing config
    if config_data.api_token and config_data.api_token.strip():
        ok = await jira_client.test_jira_connection(config_data.base_url, config_data.email, token)
        if not ok:
            raise HTTPException(status_code=400, detail="No se pudo conectar a Jira. Verificá las credenciales.")

    # Deactivate old configs
    db.query(models.JiraConfig).update({"is_active": False})
    db.commit()

    db_config = models.JiraConfig(
        base_url=config_data.base_url,
        email=config_data.email,
        api_token=token,
        itsupport_project=config_data.itsupport_project,
        itonb_project=config_data.itonb_project,
        active_countries=config_data.active_countries,
        is_active=True,
    )
    db.add(db_config)
    db.commit()
    db.refresh(db_config)
    return db_config


@router.post("/jira/test")
async def test_jira(
    config_data: JiraConfigUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    existing = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    token = config_data.api_token.strip() if config_data.api_token else ""
    if not token and existing:
        token = existing.api_token
    if not token:
        return {"success": False, "message": "No hay token configurado"}

    ok = await jira_client.test_jira_connection(config_data.base_url, config_data.email, token)
    return {"success": ok, "message": "Conexión exitosa" if ok else "No se pudo conectar"}
