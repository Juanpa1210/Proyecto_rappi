from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import models, schemas, auth, jira_client
from database import get_db

router = APIRouter(prefix="/api/users", tags=["users"])


# ── Self-service endpoints (any authenticated user) ───────────────────────────

@router.get("/me", response_model=schemas.UserOut)
async def get_me(current_user=Depends(auth.get_current_active_user)):
    """Return the currently authenticated user's profile."""
    return current_user


@router.put("/me/jira-credentials", response_model=schemas.UserOut)
async def update_my_jira_credentials(
    creds: schemas.JiraCredentialsUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    """Save personal Jira credentials. Only allowed for it_personal role."""
    if current_user.role != "it_personal":
        raise HTTPException(status_code=403, detail="Solo el rol 'Personal IT' puede configurar credenciales Jira personales")

    current_user.jira_email     = creds.jira_email
    current_user.jira_api_token = creds.jira_api_token
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/jira-credentials/test")
async def test_my_jira_credentials(
    creds: schemas.JiraCredentialsUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.get_current_active_user),
):
    """Test personal Jira credentials without saving them."""
    if current_user.role != "it_personal":
        raise HTTPException(status_code=403, detail="Solo el rol 'Personal IT' puede probar credenciales Jira personales")

    config = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    if not config:
        raise HTTPException(status_code=400, detail="No hay configuración Jira activa. Contactá al administrador.")

    ok = await jira_client.test_jira_connection(config.base_url, creds.jira_email, creds.jira_api_token)
    if ok:
        return {"success": True, "message": "Conexión exitosa con Jira"}
    raise HTTPException(status_code=400, detail="No se pudo conectar a Jira. Verificá el email y el token API.")


@router.get("/", response_model=List[schemas.UserOut])
async def list_users(
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    return db.query(models.User).all()


@router.post("/", response_model=schemas.UserOut)
async def create_user(
    user_data: schemas.UserCreate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    if db.query(models.User).filter(models.User.username == user_data.username).first():
        raise HTTPException(status_code=400, detail="El username ya existe")
    if db.query(models.User).filter(models.User.email == user_data.email).first():
        raise HTTPException(status_code=400, detail="El email ya está registrado")

    db_user = models.User(
        username=user_data.username,
        email=user_data.email,
        full_name=user_data.full_name,
        hashed_password=auth.get_password_hash(user_data.password),
        role=user_data.role,
        country=user_data.country,
        is_active=user_data.is_active,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


@router.put("/{user_id}", response_model=schemas.UserOut)
async def update_user(
    user_id: int,
    user_data: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    db_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    update_data = user_data.model_dump(exclude_unset=True)
    if "password" in update_data:
        update_data["hashed_password"] = auth.get_password_hash(update_data.pop("password"))

    for key, value in update_data.items():
        setattr(db_user, key, value)

    db.commit()
    db.refresh(db_user)
    return db_user


@router.delete("/{user_id}")
async def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(auth.require_admin),
):
    db_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    if db_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="No podés eliminar tu propio usuario")
    db.delete(db_user)
    db.commit()
    return {"message": "Usuario eliminado"}
