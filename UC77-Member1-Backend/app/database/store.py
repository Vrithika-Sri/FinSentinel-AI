from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, create_engine, event, func, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker


def now():
    return datetime.now(timezone.utc)


def utc(value: datetime) -> datetime:
    # SQLite strips timezone metadata. All application writes use UTC.
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def workflow_data(item: 'Workflow') -> dict:
    return {c.name: utc(value) if isinstance(value := getattr(item, c.name), datetime) else value
            for c in Workflow.__table__.columns}


class Base(DeclarativeBase):
    pass


class Workflow(Base):
    __tablename__ = 'workflows'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    correlation_id: Mapped[str] = mapped_column(String(100), index=True)
    status: Mapped[str] = mapped_column(String(40), default='submitted', index=True)
    document: Mapped[dict] = mapped_column(JSON)
    findings: Mapped[list] = mapped_column(JSON, default=list)
    results: Mapped[dict] = mapped_column(JSON, default=dict)
    reason: Mapped[str] = mapped_column(String(4000), default='Awaiting analysis')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Audit(Base):
    __tablename__ = 'audit_events'
    sequence: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    workflow_id: Mapped[str] = mapped_column(ForeignKey('workflows.id'), index=True)
    event: Mapped[str] = mapped_column(String(100))
    details: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class InvoiceIdentity(Base):
    """Atomic first-seen identity reservation, including extracted invoice numbers."""
    __tablename__ = 'invoice_identities'
    vendor_id: Mapped[str] = mapped_column(String(100), primary_key=True)
    invoice_number: Mapped[str] = mapped_column(String(100), primary_key=True)
    workflow_id: Mapped[str] = mapped_column(ForeignKey('workflows.id'))


class Store:
    def __init__(self, url: str):
        self.engine = create_engine(url, connect_args={'check_same_thread': False, 'timeout': 30}
                                    if url.startswith('sqlite') else {}, pool_pre_ping=True)
        if url.startswith('sqlite'):
            @event.listens_for(self.engine, 'connect')
            def configure_sqlite(connection, _):
                connection.execute('PRAGMA foreign_keys=ON')
        self.sessions = sessionmaker(self.engine, expire_on_commit=False)

    def create_tables(self):
        Base.metadata.create_all(self.engine)

    def audit(self, workflow_id: str, event_name: str, details: dict):
        with self.sessions.begin() as session:
            session.add(Audit(workflow_id=workflow_id, event=event_name, details=details))

    def view(self, workflow_id: str):
        with self.sessions() as session:
            item = session.get(Workflow, workflow_id)
            if item is None:
                return None
            data = workflow_data(item)
            data['audit'] = [dict(sequence=a.sequence, event=a.event, details=a.details,
                                  created_at=utc(a.created_at)) for a in session.scalars(
                select(Audit).where(Audit.workflow_id == workflow_id).order_by(Audit.sequence))]
            return data

    def list_workflows(self, *, status: str | None, limit: int, offset: int) -> dict:
        filters = [Workflow.status == status] if status else []
        with self.sessions() as session:
            total = session.scalar(select(func.count()).select_from(Workflow).where(*filters))
            rows = session.scalars(select(Workflow).where(*filters)
                                   .order_by(Workflow.created_at.desc(), Workflow.id.desc())
                                   .offset(offset).limit(limit))
            items = []
            for row in rows:
                data = workflow_data(row)
                # Dashboard listings omit potentially large agent responses and audit trails.
                items.append({k: v for k, v in data.items() if k not in {'findings', 'results'}})
            return {'items': items, 'total': total, 'limit': limit, 'offset': offset}
