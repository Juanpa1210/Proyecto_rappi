# Rappi IT App

Aplicación local para gestión de proveedores IT, conectada a Jira (ITSUPPORT e ITONB).

## Requisitos

- **Python 3.10+** — https://python.org/downloads
- **Node.js 18+** — https://nodejs.org
- Windows 10/11

## Instalación

1. Descomprimí la carpeta en tu PC
2. Hacé doble clic en **`install.bat`**
3. Esperá que instale todas las dependencias (~2-3 minutos)

## Iniciar la app

Hacé doble clic en **`start.bat`**

Se abrirá automáticamente en: **http://localhost:5173**

### Credenciales iniciales

| Usuario | Contraseña | Rol |
|---------|-----------|-----|
| `admin` | `admin123` | Administrador |

> ⚠️ Cambiá la contraseña del admin desde la sección Usuarios después del primer login.

## Configuración de Jira

1. Ingresá como admin
2. Andá a **Configuración** en el menú
3. Completá:
   - **URL de Jira**: `https://rappidev.atlassian.net`
   - **Email**: tu email de Jira
   - **API Token**: generalo en https://id.atlassian.com/manage-api-tokens
4. Hacé click en **Probar conexión** y luego **Guardar**

## Estructura del proyecto

```
rappi-it-app/
├── backend/              # FastAPI + SQLite
│   ├── main.py           # Punto de entrada
│   ├── models.py         # Modelos de base de datos
│   ├── jira_client.py    # Integración con Jira API
│   └── routes/           # Endpoints REST
│       ├── auth.py
│       ├── users.py
│       ├── tickets.py
│       ├── inventory.py
│       └── config.py
└── frontend/             # React + Vite + Tailwind
    └── src/
        ├── pages/        # Dashboard, Tickets, Inventario, Usuarios, Config
        ├── components/   # Layout, Sidebar, Header
        ├── api/          # Cliente HTTP
        └── context/      # Autenticación
```

## Roles de usuario

| Rol | Acceso |
|-----|--------|
| **Admin** | Todo: tickets de todos los países, inventario completo, gestión de usuarios, configuración |
| **Proveedor** | Solo ve tickets e inventario de su país asignado |

## Tipos de tickets Jira

| Categoría | Proyecto Jira | Tipo de Issue |
|-----------|--------------|---------------|
| Alta | ITONB | Entrega equipo |
| Baja | ITONB | Recupero de activos |
| Cambio | ITSUPPORT | Cambio de equipo |

## Campos Jira mapeados

Los tickets traen automáticamente:
- País, nombre y apellido del empleado
- Email, posición, equipo, área/departamento
- Para **Altas**: fecha de entrega
- Para **Bajas**: fecha de baja, tipo de desvinculación, estado del activo
- Para **Cambios**: serial number, hostname, estado de aprobación

## API Backend

Documentación interactiva disponible en: **http://localhost:8000/docs**
