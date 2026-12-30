from __future__ import annotations

import hmac
import json
import os
import re
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from .schema import ensure_schema

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg://aicrm:change_this_local_password@localhost:5432/aicrm")
API_KEY = os.getenv("API_KEY", "")
N8N_SHARED_SECRET = os.getenv("N8N_SHARED_SECRET", "")
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    future=True,
    pool_size=1,
    max_overflow=0,
    connect_args={
        "prepare_threshold": None,
        "sslmode": "require",
    },
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

@asynccontextmanager
async def lifespan(_: FastAPI):
    # Applies idempotent DDL to both fresh databases and existing Docker volumes.
    with engine.begin() as connection:
        ensure_schema(connection)
    yield
    engine.dispose()

app = FastAPI(
    title="Northstar CRM API",
    version="0.2.0",
    description="Local CRM system of record with authenticated REST endpoints and an n8n-ready event outbox.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if x.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key", "X-Webhook-Secret", "Idempotency-Key"],
)

LEAD_STATUSES = ("new", "contacted", "qualified", "proposal", "negotiation", "won", "lost")
PRIORITIES = ("unscored", "low", "medium", "high")
TASK_STATUSES = ("pending", "in_progress", "completed", "cancelled")


# --------------------------- Request models ---------------------------
class LeadCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=50)
    company: Optional[str] = Field(default=None, max_length=180)
    company_id: Optional[int] = None
    contact_id: Optional[int] = None
    source: str = Field(default="manual", max_length=40)
    message: Optional[str] = None

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Full name must contain at least two characters")
        return value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None
        value = value.strip().lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
            raise ValueError("Invalid email address")
        return value


class LeadUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=50)
    company: Optional[str] = Field(default=None, max_length=180)
    company_id: Optional[int] = None
    contact_id: Optional[int] = None
    source: Optional[str] = Field(default=None, max_length=40)
    message: Optional[str] = None
    status: Optional[Literal["new", "contacted", "qualified", "proposal", "negotiation", "won", "lost"]] = None
    priority: Optional[Literal["unscored", "low", "medium", "high"]] = None
    assigned_to: Optional[str] = Field(default=None, max_length=160)
    customer_need: Optional[str] = None
    budget: Optional[Decimal] = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    purchase_timeline: Optional[str] = Field(default=None, max_length=120)
    lead_score: Optional[int] = Field(default=None, ge=0, le=100)
    ai_summary: Optional[str] = None
    recommended_action: Optional[str] = None


class LeadAnalysis(BaseModel):
    lead_score: int = Field(ge=0, le=100)
    priority: Literal["low", "medium", "high"]
    customer_need: Optional[str] = None
    budget: Optional[Decimal] = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    purchase_timeline: Optional[str] = Field(default=None, max_length=120)
    ai_summary: Optional[str] = None
    recommended_action: Optional[str] = None


class ActivityCreate(BaseModel):
    activity_type: Literal["note", "call", "email", "meeting", "message", "system"] = "note"
    description: str = Field(min_length=1, max_length=10000)


class CompanyCreate(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    website: Optional[str] = Field(default=None, max_length=255)
    industry: Optional[str] = Field(default=None, max_length=120)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=50)
    notes: Optional[str] = None


class CompanyUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    website: Optional[str] = Field(default=None, max_length=255)
    industry: Optional[str] = Field(default=None, max_length=120)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=50)
    notes: Optional[str] = None


class ContactCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=50)
    job_title: Optional[str] = Field(default=None, max_length=120)
    company_id: Optional[int] = None
    notes: Optional[str] = None


class ContactUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=50)
    job_title: Optional[str] = Field(default=None, max_length=120)
    company_id: Optional[int] = None
    notes: Optional[str] = None


class TaskCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: Optional[str] = None
    lead_id: Optional[int] = None
    due_at: Optional[datetime] = None
    priority: Literal["low", "medium", "high"] = "medium"
    status: Literal["pending", "in_progress", "completed", "cancelled"] = "pending"
    assigned_to: Optional[str] = Field(default=None, max_length=160)


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    description: Optional[str] = None
    lead_id: Optional[int] = None
    due_at: Optional[datetime] = None
    priority: Optional[Literal["low", "medium", "high"]] = None
    status: Optional[Literal["pending", "in_progress", "completed", "cancelled"]] = None
    assigned_to: Optional[str] = Field(default=None, max_length=160)


class EventIn(BaseModel):
    event_id: str = Field(default_factory=lambda: str(uuid.uuid4()), min_length=1, max_length=120)
    event_type: str = Field(min_length=3, max_length=80)
    payload: dict[str, Any]


# --------------------------- Shared utilities ---------------------------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def require_key(x_api_key: Optional[str] = Header(default=None)):
    if not API_KEY:
        raise HTTPException(status_code=503, detail="API_KEY is not configured on the CRM server")
    if not x_api_key or not hmac.compare_digest(x_api_key, API_KEY):
        raise HTTPException(status_code=401, detail="Invalid or missing API key")


def row_dict(row) -> dict[str, Any]:
    return dict(row._mapping) if row is not None else {}


def record_audit(db: Session, entity_type: str, entity_id: int, action: str, details: Optional[dict] = None):
    db.execute(text("""INSERT INTO audit_logs(entity_type, entity_id, action, actor, details)
        VALUES(:entity_type, :entity_id, :action, 'api', CAST(:details AS JSONB))"""), {
        "entity_type": entity_type, "entity_id": entity_id, "action": action,
        "details": json.dumps(details or {}, ensure_ascii=False, default=str),
    })


def enqueue_event(db: Session, event_type: str, payload: dict[str, Any]):
    event_id = str(uuid.uuid4())
    db.execute(text("""INSERT INTO outbox_events(event_id, event_type, payload)
        VALUES(:event_id, :event_type, CAST(:payload AS JSONB))"""), {
        "event_id": event_id, "event_type": event_type,
        "payload": json.dumps(payload, ensure_ascii=False, default=str),
    })
    return event_id


def get_active_lead(db: Session, lead_id: int):
    row = db.execute(text("SELECT * FROM leads WHERE id=:id AND deleted_at IS NULL"), {"id": lead_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Lead not found")
    return row


def validate_company_contact(db: Session, company_id: Optional[int], contact_id: Optional[int]):
    if company_id is not None:
        exists = db.execute(text("SELECT id FROM companies WHERE id=:id AND deleted_at IS NULL"), {"id": company_id}).first()
        if not exists:
            raise HTTPException(status_code=422, detail="Company does not exist")
    if contact_id is not None:
        exists = db.execute(text("SELECT id FROM contacts WHERE id=:id AND deleted_at IS NULL"), {"id": contact_id}).first()
        if not exists:
            raise HTTPException(status_code=422, detail="Contact does not exist")


# --------------------------- Health and dashboard ---------------------------
@app.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected", "version": app.version}


@app.get("/api/dashboard", dependencies=[Depends(require_key)])
def dashboard(db: Session = Depends(get_db)):
    row = db.execute(text("""SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status='new') AS new,
        COUNT(*) FILTER (WHERE priority='high') AS high_priority,
        COUNT(*) FILTER (WHERE status='won') AS won,
        COUNT(*) FILTER (WHERE status='lost') AS lost,
        COUNT(*) FILTER (WHERE status NOT IN ('won','lost')) AS open_deals
        FROM leads WHERE deleted_at IS NULL""")).mappings().one()
    result = dict(row)
    result["conversion_rate"] = round((result["won"] / result["total"] * 100), 1) if result["total"] else 0
    return result


# --------------------------- Leads ---------------------------
@app.get("/api/leads", dependencies=[Depends(require_key)])
def list_leads(
    q: Optional[str] = None,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    priority: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    if status_filter and status_filter not in LEAD_STATUSES:
        raise HTTPException(status_code=422, detail="Unsupported lead status")
    if priority and priority not in PRIORITIES:
        raise HTTPException(status_code=422, detail="Unsupported lead priority")
    sql = """SELECT l.*, co.name AS company_name, c.full_name AS contact_name
        FROM leads l LEFT JOIN companies co ON co.id=l.company_id
        LEFT JOIN contacts c ON c.id=l.contact_id
        WHERE l.deleted_at IS NULL
        AND (CAST(:status AS TEXT) IS NULL OR l.status=CAST(:status AS TEXT))
        AND (CAST(:priority AS TEXT) IS NULL OR l.priority=CAST(:priority AS TEXT))
        AND (CAST(:q AS TEXT) IS NULL OR l.full_name ILIKE '%' || CAST(:q AS TEXT) || '%'
             OR COALESCE(l.email,'') ILIKE '%' || CAST(:q AS TEXT) || '%'
             OR COALESCE(l.company,'') ILIKE '%' || CAST(:q AS TEXT) || '%'
             OR COALESCE(co.name,'') ILIKE '%' || CAST(:q AS TEXT) || '%')
        ORDER BY l.created_at DESC LIMIT :limit OFFSET :offset"""
    rows = db.execute(text(sql), {"q": q.strip() if q and q.strip() else None, "status": status_filter,
                                  "priority": priority, "limit": limit, "offset": offset}).mappings().all()
    return [dict(r) for r in rows]


@app.post("/api/leads", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_key)])
def create_lead(data: LeadCreate, idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"), db: Session = Depends(get_db)):
    if data.company_id or data.contact_id:
        validate_company_contact(db, data.company_id, data.contact_id)
    source_event_id = idempotency_key[:120] if idempotency_key else None
    if source_event_id:
        existing = db.execute(text("SELECT * FROM leads WHERE source_event_id=:key AND deleted_at IS NULL"), {"key": source_event_id}).mappings().first()
        if existing:
            return dict(existing)
    try:
        row = db.execute(text("""INSERT INTO leads(full_name,email,phone,company,company_id,contact_id,source,message,source_event_id)
            VALUES(:full_name,:email,:phone,:company,:company_id,:contact_id,:source,:message,:source_event_id) RETURNING *"""),
            {**data.model_dump(), "source_event_id": source_event_id}).mappings().one()
        db.execute(text("INSERT INTO activities(lead_id,activity_type,description) VALUES(:id,'system','Lead created')"), {"id": row["id"]})
        record_audit(db, "lead", row["id"], "created", {"source": data.source})
        enqueue_event(db, "lead.created", {"lead_id": row["id"], "source": data.source})
        db.commit()
        return dict(row)
    except IntegrityError:
        db.rollback()
        if source_event_id:
            existing = db.execute(text("SELECT * FROM leads WHERE source_event_id=:key AND deleted_at IS NULL"), {"key": source_event_id}).mappings().first()
            if existing:
                return dict(existing)
        raise HTTPException(status_code=409, detail="Lead could not be created because of a conflicting record")


@app.get("/api/leads/{lead_id}", dependencies=[Depends(require_key)])
def get_lead(lead_id: int, db: Session = Depends(get_db)):
    row = db.execute(text("""SELECT l.*, co.name AS company_name, c.full_name AS contact_name
        FROM leads l LEFT JOIN companies co ON co.id=l.company_id
        LEFT JOIN contacts c ON c.id=l.contact_id
        WHERE l.id=:id AND l.deleted_at IS NULL"""), {"id": lead_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Lead not found")
    activities = db.execute(text("SELECT * FROM activities WHERE lead_id=:id ORDER BY created_at DESC"), {"id": lead_id}).mappings().all()
    tasks = db.execute(text("SELECT * FROM tasks WHERE lead_id=:id AND deleted_at IS NULL ORDER BY due_at NULLS LAST"), {"id": lead_id}).mappings().all()
    return {"lead": dict(row), "activities": [dict(a) for a in activities], "tasks": [dict(t) for t in tasks]}


@app.patch("/api/leads/{lead_id}", dependencies=[Depends(require_key)])
def update_lead(lead_id: int, data: LeadUpdate, db: Session = Depends(get_db)):
    get_active_lead(db, lead_id)
    values = data.model_dump(exclude_unset=True)
    if "full_name" in values and values["full_name"] is not None:
        values["full_name"] = values["full_name"].strip()
    if "email" in values and values["email"]:
        email = values["email"].strip().lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise HTTPException(status_code=422, detail="Invalid email address")
        values["email"] = email
    if "status" in values and values["status"] is None:
        raise HTTPException(status_code=422, detail="Status cannot be null")
    if "priority" in values and values["priority"] is None:
        raise HTTPException(status_code=422, detail="Priority cannot be null")
    if values.get("company_id") or values.get("contact_id"):
        validate_company_contact(db, values.get("company_id"), values.get("contact_id"))
    allowed = set(LeadUpdate.model_fields.keys())
    values = {k: v for k, v in values.items() if k in allowed}
    if values:
        assignments = ", ".join(f"{column}=:{column}" for column in values)
        db.execute(text(f"UPDATE leads SET {assignments}, updated_at=NOW() WHERE id=:id"), {**values, "id": lead_id})
        record_audit(db, "lead", lead_id, "updated", {"fields": sorted(values.keys())})
        enqueue_event(db, "lead.updated", {"lead_id": lead_id, "fields": sorted(values.keys())})
        if values.get("priority") == "high":
            enqueue_event(db, "lead.high_priority", {"lead_id": lead_id})
    db.commit()
    return get_lead(lead_id, db)


@app.delete("/api/leads/{lead_id}", dependencies=[Depends(require_key)])
def delete_lead(lead_id: int, db: Session = Depends(get_db)):
    # Soft-delete the lead and its active follow-up tasks in one transaction.
    # Keep activities and audit history for traceability.
    get_active_lead(db, lead_id)

    db.execute(
        text("""UPDATE tasks
            SET deleted_at=NOW(), updated_at=NOW()
            WHERE lead_id=:id AND deleted_at IS NULL"""),
        {"id": lead_id},
    )

    # Supersede stale create/update events for this lead. Otherwise n8n may
    # fetch a lead that has already been deleted and stop before newer events.
    db.execute(
        text("""UPDATE outbox_events
            SET status='superseded'
            WHERE status='pending'
              AND event_type IN (
                  'lead.created', 'lead.updated',
                  'lead.qualified', 'lead.high_priority'
              )
              AND payload->>'lead_id' = :lead_id"""),
        {"lead_id": str(lead_id)},
    )

    db.execute(
        text("UPDATE leads SET deleted_at=NOW(), updated_at=NOW() WHERE id=:id"),
        {"id": lead_id},
    )
    record_audit(db, "lead", lead_id, "soft_deleted", {"related_tasks_soft_deleted": True})
    enqueue_event(db, "lead.deleted", {"lead_id": lead_id})
    db.commit()
    return {
        "deleted": True,
        "lead_id": lead_id,
        "related_tasks_deleted": True,
        "soft_delete": True,
    }


@app.post("/api/leads/{lead_id}/analysis", dependencies=[Depends(require_key)])
def save_analysis(lead_id: int, data: LeadAnalysis, db: Session = Depends(get_db)):
    get_active_lead(db, lead_id)
    db.execute(text("""UPDATE leads SET lead_score=:lead_score, priority=:priority, customer_need=:customer_need,
        budget=:budget, purchase_timeline=:purchase_timeline, ai_summary=:ai_summary,
        recommended_action=:recommended_action, updated_at=NOW() WHERE id=:id"""), {**data.model_dump(), "id": lead_id})
    record_audit(db, "lead", lead_id, "ai_analysis_saved", {"score": data.lead_score, "priority": data.priority})
    enqueue_event(db, "lead.qualified", {"lead_id": lead_id, "lead_score": data.lead_score, "priority": data.priority})
    if data.priority == "high":
        enqueue_event(db, "lead.high_priority", {"lead_id": lead_id, "lead_score": data.lead_score})
    db.commit()
    return {"status": "saved", "lead_id": lead_id}


# --------------------------- Companies and contacts ---------------------------
@app.get("/api/companies", dependencies=[Depends(require_key)])
def list_companies(q: Optional[str] = None, db: Session = Depends(get_db)):
    rows = db.execute(text("""SELECT * FROM companies WHERE deleted_at IS NULL AND
        (CAST(:q AS TEXT) IS NULL OR name ILIKE '%' || CAST(:q AS TEXT) || '%'
         OR COALESCE(industry,'') ILIKE '%' || CAST(:q AS TEXT) || '%')
        ORDER BY name LIMIT 300"""), {"q": q}).mappings().all()
    return [dict(r) for r in rows]


@app.post("/api/companies", status_code=201, dependencies=[Depends(require_key)])
def create_company(data: CompanyCreate, db: Session = Depends(get_db)):
    row = db.execute(text("""INSERT INTO companies(name,website,industry,email,phone,notes)
        VALUES(:name,:website,:industry,:email,:phone,:notes) RETURNING *"""), data.model_dump()).mappings().one()
    record_audit(db, "company", row["id"], "created")
    enqueue_event(db, "company.created", {"company_id": row["id"]})
    db.commit()
    return dict(row)


@app.patch("/api/companies/{company_id}", dependencies=[Depends(require_key)])
def update_company(company_id: int, data: CompanyUpdate, db: Session = Depends(get_db)):
    exists = db.execute(text("SELECT id FROM companies WHERE id=:id AND deleted_at IS NULL"), {"id": company_id}).first()
    if not exists: raise HTTPException(404, "Company not found")
    values = data.model_dump(exclude_unset=True)
    if values:
        sets = ", ".join(f"{k}=:{k}" for k in values)
        db.execute(text(f"UPDATE companies SET {sets}, updated_at=NOW() WHERE id=:id"), {**values, "id": company_id})
        record_audit(db, "company", company_id, "updated", {"fields": sorted(values)})
        enqueue_event(db, "company.updated", {"company_id": company_id, "fields": sorted(values)})
    db.commit()
    return dict(db.execute(text("SELECT * FROM companies WHERE id=:id"), {"id": company_id}).mappings().one())


@app.delete("/api/companies/{company_id}", dependencies=[Depends(require_key)])
def delete_company(company_id: int, db: Session = Depends(get_db)):
    exists = db.execute(text("SELECT id FROM companies WHERE id=:id AND deleted_at IS NULL"), {"id": company_id}).first()
    if not exists: raise HTTPException(404, "Company not found")
    db.execute(text("UPDATE companies SET deleted_at=NOW(), updated_at=NOW() WHERE id=:id"), {"id": company_id})
    record_audit(db, "company", company_id, "soft_deleted")
    enqueue_event(db, "company.deleted", {"company_id": company_id})
    db.commit()
    return {"deleted": True, "company_id": company_id, "soft_delete": True}


@app.get("/api/contacts", dependencies=[Depends(require_key)])
def list_contacts(q: Optional[str] = None, company_id: Optional[int] = None, db: Session = Depends(get_db)):
    rows = db.execute(text("""SELECT c.*, co.name AS company_name FROM contacts c
        LEFT JOIN companies co ON co.id=c.company_id WHERE c.deleted_at IS NULL
        AND (CAST(:company_id AS INTEGER) IS NULL OR c.company_id=CAST(:company_id AS INTEGER))
        AND (CAST(:q AS TEXT) IS NULL OR c.full_name ILIKE '%' || CAST(:q AS TEXT) || '%'
             OR COALESCE(c.email,'') ILIKE '%' || CAST(:q AS TEXT) || '%')
        ORDER BY c.created_at DESC LIMIT 300"""), {"q": q, "company_id": company_id}).mappings().all()
    return [dict(r) for r in rows]


@app.post("/api/contacts", status_code=201, dependencies=[Depends(require_key)])
def create_contact(data: ContactCreate, db: Session = Depends(get_db)):
    if data.company_id:
        validate_company_contact(db, data.company_id, None)
    row = db.execute(text("""INSERT INTO contacts(full_name,email,phone,job_title,company_id,notes)
        VALUES(:full_name,:email,:phone,:job_title,:company_id,:notes) RETURNING *"""), data.model_dump()).mappings().one()
    record_audit(db, "contact", row["id"], "created")
    enqueue_event(db, "contact.created", {"contact_id": row["id"], "company_id": data.company_id})
    db.commit()
    return dict(row)


@app.patch("/api/contacts/{contact_id}", dependencies=[Depends(require_key)])
def update_contact(contact_id: int, data: ContactUpdate, db: Session = Depends(get_db)):
    exists = db.execute(text("SELECT id FROM contacts WHERE id=:id AND deleted_at IS NULL"), {"id": contact_id}).first()
    if not exists: raise HTTPException(404, "Contact not found")
    values = data.model_dump(exclude_unset=True)
    if values.get("company_id"):
        validate_company_contact(db, values["company_id"], None)
    if values:
        sets = ", ".join(f"{k}=:{k}" for k in values)
        db.execute(text(f"UPDATE contacts SET {sets}, updated_at=NOW() WHERE id=:id"), {**values, "id": contact_id})
        record_audit(db, "contact", contact_id, "updated", {"fields": sorted(values)})
        enqueue_event(db, "contact.updated", {"contact_id": contact_id, "fields": sorted(values)})
    db.commit()
    return dict(db.execute(text("SELECT * FROM contacts WHERE id=:id"), {"id": contact_id}).mappings().one())


@app.delete("/api/contacts/{contact_id}", dependencies=[Depends(require_key)])
def delete_contact(contact_id: int, db: Session = Depends(get_db)):
    exists = db.execute(text("SELECT id FROM contacts WHERE id=:id AND deleted_at IS NULL"), {"id": contact_id}).first()
    if not exists: raise HTTPException(404, "Contact not found")
    db.execute(text("UPDATE contacts SET deleted_at=NOW(), updated_at=NOW() WHERE id=:id"), {"id": contact_id})
    record_audit(db, "contact", contact_id, "soft_deleted")
    enqueue_event(db, "contact.deleted", {"contact_id": contact_id})
    db.commit()
    return {"deleted": True, "contact_id": contact_id, "soft_delete": True}


# --------------------------- Tasks and follow-ups ---------------------------
@app.get("/api/tasks", dependencies=[Depends(require_key)])
def list_tasks(task_status: Optional[str] = Query(default=None, alias="status"), lead_id: Optional[int] = None, db: Session = Depends(get_db)):
    if task_status and task_status not in TASK_STATUSES:
        raise HTTPException(422, "Unsupported task status")
    rows = db.execute(text("""SELECT t.*, l.full_name AS lead_name FROM tasks t
        LEFT JOIN leads l ON l.id=t.lead_id WHERE t.deleted_at IS NULL
        AND (CAST(:status AS TEXT) IS NULL OR t.status=CAST(:status AS TEXT))
        AND (CAST(:lead_id AS INTEGER) IS NULL OR t.lead_id=CAST(:lead_id AS INTEGER))
        ORDER BY t.due_at NULLS LAST, t.created_at DESC LIMIT 300"""), {"status": task_status, "lead_id": lead_id}).mappings().all()
    return [dict(r) for r in rows]


@app.post("/api/tasks", status_code=201, dependencies=[Depends(require_key)])
def create_task(data: TaskCreate, db: Session = Depends(get_db)):
    if data.lead_id:
        get_active_lead(db, data.lead_id)
    row = db.execute(text("""INSERT INTO tasks(title,description,lead_id,due_at,priority,status,assigned_to)
        VALUES(:title,:description,:lead_id,:due_at,:priority,:status,:assigned_to) RETURNING *"""), data.model_dump()).mappings().one()
    record_audit(db, "task", row["id"], "created", {"lead_id": data.lead_id})
    enqueue_event(db, "task.created", {"task_id": row["id"], "lead_id": data.lead_id})
    db.commit()
    return dict(row)


@app.patch("/api/tasks/{task_id}", dependencies=[Depends(require_key)])
def update_task(task_id: int, data: TaskUpdate, db: Session = Depends(get_db)):
    exists = db.execute(text("SELECT id FROM tasks WHERE id=:id AND deleted_at IS NULL"), {"id": task_id}).first()
    if not exists: raise HTTPException(404, "Task not found")
    values = data.model_dump(exclude_unset=True)
    if values.get("lead_id"):
        get_active_lead(db, values["lead_id"])
    if values:
        sets = ", ".join(f"{k}=:{k}" for k in values)
        db.execute(text(f"UPDATE tasks SET {sets}, updated_at=NOW() WHERE id=:id"), {**values, "id": task_id})
        record_audit(db, "task", task_id, "updated", {"fields": sorted(values)})
        enqueue_event(db, "task.updated", {"task_id": task_id, "fields": sorted(values)})
    db.commit()
    return dict(db.execute(text("SELECT * FROM tasks WHERE id=:id"), {"id": task_id}).mappings().one())


@app.delete("/api/tasks/{task_id}", dependencies=[Depends(require_key)])
def delete_task(task_id: int, db: Session = Depends(get_db)):
    exists = db.execute(text("SELECT id FROM tasks WHERE id=:id AND deleted_at IS NULL"), {"id": task_id}).first()
    if not exists: raise HTTPException(404, "Task not found")
    db.execute(text("UPDATE tasks SET deleted_at=NOW(), updated_at=NOW() WHERE id=:id"), {"id": task_id})
    record_audit(db, "task", task_id, "soft_deleted")
    enqueue_event(db, "task.deleted", {"task_id": task_id})
    db.commit()
    return {"deleted": True, "task_id": task_id, "soft_delete": True}


# --------------------------- Activities and pipeline ---------------------------
@app.get("/api/activities", dependencies=[Depends(require_key)])
def list_activities(lead_id: Optional[int] = None, db: Session = Depends(get_db)):
    rows = db.execute(text("""SELECT a.*, l.full_name AS lead_name FROM activities a
        JOIN leads l ON l.id=a.lead_id WHERE l.deleted_at IS NULL
        AND (CAST(:lead_id AS INTEGER) IS NULL OR a.lead_id=CAST(:lead_id AS INTEGER))
        ORDER BY a.created_at DESC LIMIT 300"""), {"lead_id": lead_id}).mappings().all()
    return [dict(r) for r in rows]


@app.post("/api/leads/{lead_id}/activities", status_code=201, dependencies=[Depends(require_key)])
def add_activity(lead_id: int, data: ActivityCreate, db: Session = Depends(get_db)):
    get_active_lead(db, lead_id)
    row = db.execute(text("""INSERT INTO activities(lead_id,activity_type,description)
        VALUES(:lead_id,:activity_type,:description) RETURNING *"""),
        {"lead_id": lead_id, **data.model_dump()}).mappings().one()
    record_audit(db, "lead", lead_id, "activity_added", {"activity_type": data.activity_type})
    enqueue_event(db, "activity.created", {"activity_id": row["id"], "lead_id": lead_id, "activity_type": data.activity_type})
    db.commit()
    return dict(row)


@app.get("/api/pipeline", dependencies=[Depends(require_key)])
def pipeline(db: Session = Depends(get_db)):
    stages = db.execute(text("""SELECT status, COUNT(*) AS count FROM leads
        WHERE deleted_at IS NULL GROUP BY status""")).mappings().all()
    rows = db.execute(text("""SELECT id, full_name, company, email, status, priority, lead_score, created_at
        FROM leads WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 300""")).mappings().all()
    counts = {stage: 0 for stage in LEAD_STATUSES}
    counts.update({r["status"]: r["count"] for r in stages})
    return {"stages": [{"status": stage, "count": counts[stage]} for stage in LEAD_STATUSES], "leads": [dict(r) for r in rows]}


# --------------------------- n8n integration contract ---------------------------
@app.post("/api/events", dependencies=[Depends(require_key)])
def receive_event(event: EventIn, x_webhook_secret: Optional[str] = Header(default=None), db: Session = Depends(get_db)):
    if N8N_SHARED_SECRET and (not x_webhook_secret or not hmac.compare_digest(x_webhook_secret, N8N_SHARED_SECRET)):
        raise HTTPException(status_code=401, detail="Invalid webhook secret")
    row = db.execute(text("""INSERT INTO webhook_events(event_id,event_type,payload)
        VALUES(:event_id,:event_type,CAST(:payload AS JSONB))
        ON CONFLICT(event_id) DO NOTHING RETURNING id"""), {
        "event_id": event.event_id, "event_type": event.event_type,
        "payload": json.dumps(event.payload, ensure_ascii=False, default=str),
    }).first()
    db.commit()
    return {"accepted": True, "duplicate": row is None, "event_id": event.event_id}


@app.get("/api/integrations/outbox", dependencies=[Depends(require_key)])
def get_outbox(limit: int = Query(default=50, ge=1, le=200), db: Session = Depends(get_db)):
    # Repair legacy pending events for leads that were deleted before this
    # safeguard was deployed. They must not block processing of newer leads.
    db.execute(text("""UPDATE outbox_events AS e
        SET status='superseded'
        WHERE e.status='pending'
          AND e.event_type IN (
              'lead.created', 'lead.updated',
              'lead.qualified', 'lead.high_priority'
          )
          AND EXISTS (
              SELECT 1 FROM leads AS l
              WHERE l.id = (e.payload->>'lead_id')::BIGINT
                AND l.deleted_at IS NOT NULL
          )"""))
    rows = db.execute(text("""SELECT id,event_id,event_type,payload,status,attempts,created_at
        FROM outbox_events WHERE status='pending' ORDER BY created_at LIMIT :limit"""),
        {"limit": limit}).mappings().all()
    db.commit()
    return [dict(r) for r in rows]


@app.post("/api/integrations/outbox/{event_id}/ack", dependencies=[Depends(require_key)])
def acknowledge_outbox(event_id: str, db: Session = Depends(get_db)):
    row = db.execute(text("""UPDATE outbox_events SET status='published', published_at=NOW(), attempts=attempts+1
        WHERE event_id=:event_id AND status='pending' RETURNING event_id"""), {"event_id": event_id}).first()
    if not row:
        exists = db.execute(text("SELECT status FROM outbox_events WHERE event_id=:event_id"), {"event_id": event_id}).first()
        if not exists: raise HTTPException(404, "Outbox event not found")
        return {"acknowledged": exists.status == "published", "status": exists.status}
    db.commit()
    return {"acknowledged": True, "event_id": event_id}


@app.get("/api/audit-logs", dependencies=[Depends(require_key)])
def list_audit_logs(entity_type: Optional[str] = None, entity_id: Optional[int] = None, limit: int = Query(default=100, ge=1, le=300), db: Session = Depends(get_db)):
    rows = db.execute(text("""SELECT * FROM audit_logs
        WHERE (CAST(:entity_type AS TEXT) IS NULL OR entity_type=CAST(:entity_type AS TEXT))
        AND (CAST(:entity_id AS INTEGER) IS NULL OR entity_id=CAST(:entity_id AS INTEGER))
        ORDER BY created_at DESC LIMIT :limit"""),
        {"entity_type": entity_type, "entity_id": entity_id, "limit": limit}).mappings().all()
    return [dict(r) for r in rows]


@app.get("/api/integration/n8n-info", dependencies=[Depends(require_key)])
def n8n_info():
    return {
        "auth": {"header": "X-API-Key", "required": True},
        "lead_create": {"method": "POST", "path": "/api/leads", "idempotency_header": "Idempotency-Key"},
        "lead_update": {"method": "PATCH", "path": "/api/leads/{lead_id}"},
        "lead_analysis": {"method": "POST", "path": "/api/leads/{lead_id}/analysis"},
        "tasks": {"list": "GET /api/tasks", "create": "POST /api/tasks", "update": "PATCH /api/tasks/{task_id}"},
        "outbox": {"poll": "GET /api/integrations/outbox", "ack": "POST /api/integrations/outbox/{event_id}/ack"},
        "events": {"method": "POST", "path": "/api/events", "optional_secret_header": "X-Webhook-Secret"},
        "notes": ["PostgreSQL is the system of record.", "Outbox events are committed in the same transaction as CRM changes.", "Use a secure tunnel for n8n Cloud; never expose PostgreSQL publicly."],
    }
