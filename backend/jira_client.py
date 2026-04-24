import httpx
import base64
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session
import models

# ── Jira field mapping (confirmed from ticket analysis) ───────────────────────
FIELD_MAP = {
    "country":              "customfield_13145",
    "country_alt":          "customfield_11516",
    "country_cambio":       "customfield_12712",
    "employee_firstname":   "customfield_12676",
    "employee_lastname":    "customfield_12677",
    "employee_email":       "customfield_12673",
    "employee_position":    "customfield_12679",
    "employee_team":        "customfield_12788",
    "employee_department":  "customfield_14343",
    "employee_company":     "customfield_12917",
    "employee_address":     "customfield_12675",
    "employee_city":        "customfield_12671",
    "personal_email":       "customfield_12589",
    # Alta
    "delivery_date":        "customfield_12833",
    # Baja
    "termination_date":     "customfield_12681",
    "termination_type":     "customfield_14531",
    "asset_status":         "customfield_12941",
    # Cambio
    "asset_info":           "customfield_12941",
    "approval_status":      "customfield_13589",
    "change_type":          "customfield_12943",
}

COUNTRY_MAP = {
    "Argentina": "AR",
    "Colombia": "CO",
    "Chile": "CL",
    "Peru": "PE",
    "Ecuador": "EC",
    "Mexico": "MX",
    "Brasil": "BR",
    "Uruguay": "UY",
    "AR": "AR", "CO": "CO", "CL": "CL", "PE": "PE",
    "EC": "EC", "MX": "MX", "BR": "BR", "UY": "UY",
}

ISSUE_TYPE_CATEGORY = {
    "Entrega equipo":     "alta",
    "Recupero de activos":"baja",
    "Cambio de equipo":   "cambio",
    "Alta":               "alta",
    "Baja":               "baja",
    "Cambio":             "cambio",
}


def _get_auth_header(email: str, token: str) -> dict:
    credentials = base64.b64encode(f"{email}:{token}".encode()).decode()
    return {
        "Authorization": f"Basic {credentials}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }


def _extract_str(value: Any) -> Optional[str]:
    """
    Safely extract a string from a Jira field value.
    Jira fields can return plain strings, dicts with 'value'/'name', lists, etc.
    """
    if value is None:
        return None
    if isinstance(value, str):
        return value.strip() or None
    if isinstance(value, dict):
        # Try common Jira dict patterns
        for key in ("value", "name", "displayName", "key", "accountName"):
            v = value.get(key)
            if v and isinstance(v, str):
                return v.strip()
        # Atlassian Document Format (rich text) — extract plain text
        if value.get("type") == "doc":
            return _extract_adf_text(value)
        return None
    if isinstance(value, list):
        # Take first item if it's a list
        if value:
            return _extract_str(value[0])
        return None
    return str(value).strip() or None


def _extract_adf_text(node: dict) -> Optional[str]:
    """Recursively extract plain text from Atlassian Document Format."""
    parts = []
    if node.get("type") == "text":
        parts.append(node.get("text", ""))
    for child in node.get("content", []):
        t = _extract_adf_text(child)
        if t:
            parts.append(t)
    return " ".join(parts).strip() or None


def _parse_asset_info(raw: Any) -> tuple:
    """Parse serial number and hostname from customfield_12941."""
    if not raw:
        return None, None
    text = _extract_str(raw) or ""
    serial = hostname = None
    for line in text.splitlines():
        line = line.strip()
        if "Serial_Number:" in line:
            serial = line.split("Serial_Number:")[-1].strip()
        if "Hostname:" in line:
            hostname = line.split("Hostname:")[-1].strip()
    return serial, hostname


def _map_ticket(issue: dict) -> dict:
    fields = issue.get("fields", {})

    def f(key):
        """Get field value as safe string."""
        raw = fields.get(FIELD_MAP.get(key, ""), None)
        return _extract_str(raw)

    def fraw(key):
        """Get raw field value (before string extraction)."""
        return fields.get(FIELD_MAP.get(key, ""), None)

    issue_type_name = (fields.get("issuetype") or {}).get("name", "")
    category = ISSUE_TYPE_CATEGORY.get(issue_type_name, "")

    # Determine country — safely extract string first
    country_raw = f("country") or f("country_alt") or f("country_cambio") or ""
    country = COUNTRY_MAP.get(country_raw, country_raw) if isinstance(country_raw, str) else ""

    # Parse asset info for cambio / baja
    asset_raw = fraw("asset_info")
    serial_number, hostname = _parse_asset_info(asset_raw)
    asset_raw_str = _extract_str(asset_raw) or ""
    # For baja, asset_status is the raw string (e.g. "No está")
    asset_status = asset_raw_str if asset_raw_str and not serial_number else None

    # Name
    firstname = (f("employee_firstname") or "").strip()
    lastname = (f("employee_lastname") or "").strip()
    # Reporter / assignee safe extraction
    reporter_obj = fields.get("reporter") or {}
    reporter = reporter_obj.get("displayName") or reporter_obj.get("name") or ""
    assignee_obj = fields.get("assignee") or {}
    assignee = assignee_obj.get("displayName") or assignee_obj.get("name") or None

    return {
        "key": issue.get("key", ""),
        "summary": fields.get("summary", ""),
        "status": (fields.get("status") or {}).get("name", ""),
        "issue_type": issue_type_name,
        "ticket_category": category,
        "priority": (fields.get("priority") or {}).get("name", ""),
        "reporter": reporter,
        "assignee": assignee,
        "created": fields.get("created", ""),
        "updated": fields.get("updated", ""),
        "project": (fields.get("project") or {}).get("name", ""),
        "country": country,
        "employee_firstname": firstname,
        "employee_lastname": lastname,
        "employee_email": f("employee_email"),
        "employee_position": f("employee_position"),
        "employee_team": f("employee_team"),
        "employee_department": f("employee_department"),
        "employee_company": f("employee_company"),
        "employee_address": f("employee_address"),
        "employee_city": f("employee_city"),
        "personal_email": f("personal_email"),
        # Alta
        "delivery_date": f("delivery_date"),
        # Baja
        "termination_date": f("termination_date"),
        "termination_type": f("termination_type"),
        "asset_status": asset_status,
        # Cambio
        "serial_number": serial_number,
        "hostname": hostname,
        "approval_status": f("approval_status"),
        "change_type": f("change_type"),
    }


PAGE_SIZE = 100  # Jira max per request


async def _search_jira(
    base_url: str,
    headers: dict,
    jql: str,
    fields_list: list,
    max_results: int,
) -> List[dict]:
    """
    Paginated Jira search.
    - Tries POST /rest/api/3/search (classic, uses startAt) first.
    - Falls back to POST /rest/api/3/search/jql (new, uses nextPageToken) if classic is gone.
    """
    all_issues: List[dict] = []

    async with httpx.AsyncClient(timeout=60) as client:
        # ── Detect which endpoint to use on first request ──────────────
        use_classic = True
        probe_payload = {"jql": jql, "maxResults": 1, "startAt": 0, "fields": ["id"]}
        probe = await client.post(f"{base_url}/rest/api/3/search", headers=headers, json=probe_payload)
        if probe.status_code in (404, 410):
            use_classic = False

        # ── Paginate ────────────────────────────────────────────────────
        start_at = 0
        next_page_token: Optional[str] = None

        while len(all_issues) < max_results:
            page_size = min(PAGE_SIZE, max_results - len(all_issues))

            if use_classic:
                url = f"{base_url}/rest/api/3/search"
                payload = {"jql": jql, "maxResults": page_size, "startAt": start_at, "fields": fields_list}
            else:
                url = f"{base_url}/rest/api/3/search/jql"
                payload = {"jql": jql, "maxResults": page_size, "fields": fields_list}
                if next_page_token:
                    payload["nextPageToken"] = next_page_token

            response = await client.post(url, headers=headers, json=payload)

            if response.status_code != 200:
                raise Exception(f"Jira API error ({response.status_code}): {response.text[:200]}")

            data = response.json()
            issues = data.get("issues", [])
            all_issues.extend(issues)

            if use_classic:
                total = data.get("total", 0)
                start_at += len(issues)
                if not issues or start_at >= total:
                    break
            else:
                next_page_token = data.get("nextPageToken")
                if not issues or not next_page_token:
                    break

    return all_issues


# Statuses considered "active / pending" for the Tickets view
ACTIVE_STATUSES = {
    "por hacer", "to do", "open", "abierto",
    "en curso", "in progress", "en progreso",
    "pending", "pending computer", "pendiente",
    "waiting", "esperando", "en distribucion",
    "en distribución", "new", "nuevo",
}


async def fetch_tickets(
    db: Session,
    country: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    date_from: Optional[str] = None,      # YYYY-MM-DD
    active_only: bool = False,             # True = only show open/pending tickets
    max_results: int = 1000,
    override_email: Optional[str] = None,  # Personal Jira email (it_personal role)
    override_token: Optional[str] = None,  # Personal Jira API token (it_personal role)
) -> List[dict]:
    """Fetch tickets from Jira using stored config (or personal credentials) with full pagination."""
    config = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    if not config:
        return []

    email = override_email or config.email
    token = override_token or config.api_token
    headers = _get_auth_header(email, token)

    # Issue types per category
    ISSUE_TYPES = {
        "alta":   '"Entrega equipo"',
        "baja":   '"Recupero de activos"',
        "cambio": '"Cambio de equipo"',
    }
    ALL_ISSUE_TYPES = ", ".join(ISSUE_TYPES.values())

    # Build JQL
    jql_parts = []

    if category == "cambio":
        jql_parts.append(f"project = {config.itsupport_project}")
        jql_parts.append(f"issuetype = {ISSUE_TYPES['cambio']}")
    elif category == "alta":
        jql_parts.append(f"project = {config.itonb_project}")
        jql_parts.append(f"issuetype = {ISSUE_TYPES['alta']}")
    elif category == "baja":
        jql_parts.append(f"project = {config.itonb_project}")
        jql_parts.append(f"issuetype = {ISSUE_TYPES['baja']}")
    else:
        jql_parts.append(f"project in ({config.itsupport_project}, {config.itonb_project})")
        jql_parts.append(f"issuetype in ({ALL_ISSUE_TYPES})")

    if status_filter:
        jql_parts.append(f'status = "{status_filter}"')

    # Date filter — "created >= YYYY-MM-DD"
    if date_from:
        jql_parts.append(f'created >= "{date_from}"')

    jql = " AND ".join(jql_parts) + " ORDER BY created DESC"

    fields_list = list(set([
        "summary", "status", "issuetype", "priority", "reporter",
        "assignee", "created", "updated", "project",
        *FIELD_MAP.values()
    ]))

    try:
        issues = await _search_jira(config.base_url, headers, jql, fields_list, max_results)
    except Exception as e:
        raise Exception(f"Error conectando a Jira: {str(e)}")


    tickets = [_map_ticket(issue) for issue in issues]

    # Always keep only recognized categories (alta, baja, cambio)
    tickets = [t for t in tickets if t.get("ticket_category") in ("alta", "baja", "cambio")]

    # Apply configured active_countries filter (global config)
    configured_countries = []
    if config.active_countries:
        configured_countries = [c.strip() for c in config.active_countries.split(",") if c.strip()]
    if configured_countries:
        tickets = [t for t in tickets if t.get("country") in configured_countries]

    # Filter by specific country requested (e.g. from provider or dashboard filter)
    if country:
        country_code = COUNTRY_MAP.get(country, country)
        tickets = [t for t in tickets if
                   t.get("country") == country_code or
                   t.get("country", "").lower() == country.lower()]

    # Filter by specific category
    if category:
        tickets = [t for t in tickets if t.get("ticket_category") == category]

    # Active only: keep tickets whose status is in the "open/pending" set
    if active_only:
        tickets = [t for t in tickets if t.get("status", "").lower() in ACTIVE_STATUSES]

    return tickets


async def fetch_tickets_by_keys(
    db: Session,
    ticket_keys: list,
    override_email: Optional[str] = None,
    override_token: Optional[str] = None,
) -> List[dict]:
    """Fetch specific tickets by key list using JQL 'key in (...)'. Used by approval queue."""
    if not ticket_keys:
        return []
    config = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    if not config:
        return []

    email   = override_email or config.email
    token   = override_token or config.api_token
    headers = _get_auth_header(email, token)

    keys_jql = ", ".join(ticket_keys)
    jql = f"key in ({keys_jql}) ORDER BY created DESC"

    fields_list = list(set([
        "summary", "status", "issuetype", "priority", "reporter",
        "assignee", "created", "updated", "project",
        *FIELD_MAP.values()
    ]))

    try:
        issues = await _search_jira(config.base_url, headers, jql, fields_list, max_results=len(ticket_keys) + 10)
    except Exception as e:
        raise Exception(f"Error conectando a Jira: {str(e)}")

    return [_map_ticket(issue) for issue in issues]


async def fetch_single_ticket(
    db: Session,
    ticket_key: str,
    override_email: Optional[str] = None,
    override_token: Optional[str] = None,
) -> Optional[dict]:
    config = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    if not config:
        return None
    email = override_email or config.email
    token = override_token or config.api_token
    headers = _get_auth_header(email, token)
    url = f"{config.base_url}/rest/api/3/issue/{ticket_key}"
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.get(url, headers=headers)
            response.raise_for_status()
            return _map_ticket(response.json())
    except Exception:
        return None


async def test_jira_connection(base_url: str, email: str, api_token: str) -> bool:
    headers = _get_auth_header(email, api_token)
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(f"{base_url}/rest/api/3/myself", headers=headers)
            return response.status_code == 200
    except Exception:
        return False


async def fetch_ticket_statuses(db: Session, project_key: str) -> List[str]:
    """Get available statuses for a project."""
    config = db.query(models.JiraConfig).filter(models.JiraConfig.is_active == True).first()
    if not config:
        return []
    headers = _get_auth_header(config.email, config.api_token)
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            url = f"{config.base_url}/rest/api/3/project/{project_key}/statuses"
            response = await client.get(url, headers=headers)
            response.raise_for_status()
            data = response.json()
            statuses = set()
            for issue_type in data:
                for s in issue_type.get("statuses", []):
                    statuses.add(s.get("name", ""))
            return sorted(statuses)
    except Exception:
        return []
