"""
Run this once to add new columns / tables to an existing database.
Usage: python migrate.py
"""
import sqlite3
import os

db_path = "rappi_it.db"

if not os.path.exists(db_path):
    print("No existe la base de datos. Se creará automáticamente al iniciar el servidor.")
else:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # ── jira_config: active_countries column ──────────────────────────────────
    cursor.execute("PRAGMA table_info(jira_config)")
    columns = [row[1] for row in cursor.fetchall()]
    if "active_countries" not in columns:
        cursor.execute("ALTER TABLE jira_config ADD COLUMN active_countries TEXT DEFAULT ''")
        conn.commit()
        print("✅ Columna 'active_countries' agregada a jira_config")
    else:
        print("ℹ️  La columna 'active_countries' ya existe")

    # ── ticket_provider_status table ──────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ticket_provider_status (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_key      TEXT    UNIQUE NOT NULL,
            ticket_category TEXT    NOT NULL,
            provider_status TEXT    NOT NULL DEFAULT 'pendiente',
            notes           TEXT,
            country         TEXT,
            updated_by_name TEXT,
            created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS ix_ticket_provider_status_ticket_key ON ticket_provider_status (ticket_key)")
    conn.commit()
    print("✅ Tabla 'ticket_provider_status' verificada/creada")

    # ── users: jira_email and jira_api_token columns ──────────────────────────
    cursor.execute("PRAGMA table_info(users)")
    user_columns = [row[1] for row in cursor.fetchall()]
    if "jira_email" not in user_columns:
        cursor.execute("ALTER TABLE users ADD COLUMN jira_email TEXT")
        conn.commit()
        print("✅ Columna 'jira_email' agregada a users")
    else:
        print("ℹ️  La columna 'jira_email' ya existe en users")

    if "jira_api_token" not in user_columns:
        cursor.execute("ALTER TABLE users ADD COLUMN jira_api_token TEXT")
        conn.commit()
        print("✅ Columna 'jira_api_token' agregada a users")
    else:
        print("ℹ️  La columna 'jira_api_token' ya existe en users")

    # ── ticket_notes table ────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ticket_notes (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_key      TEXT    NOT NULL,
            content         TEXT    NOT NULL,
            created_by_name TEXT,
            created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS ix_ticket_notes_ticket_key ON ticket_notes (ticket_key)")
    conn.commit()
    print("✅ Tabla 'ticket_notes' verificada/creada")

    conn.close()
    print("Migración completada.")
