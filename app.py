#!/usr/bin/env python3
import hashlib
import hmac
import json
import mimetypes
import os
import secrets
import socket
import sqlite3
import subprocess
import sys
import uuid
from datetime import datetime, timedelta
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(
    os.environ.get("SODDISFAUTO_DB", str(BASE_DIR / "data" / "concessionario.sqlite"))
)
SESSION_HOURS = 10

APP_NAME = "Soddisfauto"
DEFAULT_USERS = [
    ("alessandro", "Alessandro", "admin", "Alessandro123!"),
    ("mirko", "Mirko", "staff", "Mirko123!"),
]
LEGACY_USER_MIGRATIONS = {
    "admin": ("alessandro", "Alessandro", "admin", "Alessandro123!"),
    "dipendente": ("mirko", "Mirko", "staff", "Mirko123!"),
}


CUSTOMER_FIELDS = [
    "customer_type",
    "first_name",
    "last_name",
    "company_name",
    "fiscal_code",
    "vat_number",
    "phone",
    "email",
    "address",
    "city",
    "postal_code",
    "province",
    "preferred_contact",
    "notes",
]

VEHICLE_FIELDS = [
    "stock_number",
    "make",
    "model",
    "version",
    "year",
    "vin",
    "plate",
    "source",
    "status",
    "purchase_date",
    "sale_date",
    "purchase_price",
    "sale_price",
    "mileage",
    "color",
    "fuel",
    "transmission",
    "customer_id",
    "notes",
]

VEHICLE_EXPENSE_FIELDS = [
    "vehicle_id",
    "expense_date",
    "category",
    "description",
    "amount",
    "supplier",
    "invoice_number",
    "paid",
    "notes",
]

REQUEST_FIELDS = [
    "customer_id",
    "make",
    "model",
    "budget_min",
    "budget_max",
    "year_min",
    "mileage_max",
    "fuel",
    "transmission",
    "priority",
    "status",
    "requested_date",
    "deadline",
    "notes",
]

BUSINESS_EXPENSE_FIELDS = [
    "expense_date",
    "category",
    "description",
    "amount",
    "supplier",
    "payment_method",
    "invoice_number",
    "paid",
    "recurring",
    "notes",
]

APPOINTMENT_FIELDS = [
    "date_time",
    "title",
    "appointment_type",
    "status",
    "customer_id",
    "vehicle_id",
    "location",
    "notes",
]

DAILY_TASK_FIELDS = [
    "task_date",
    "start_time",
    "end_time",
    "title",
    "category",
    "assigned_user_id",
    "priority",
    "completed",
    "notes",
]


def utc_now():
    return datetime.utcnow().replace(microsecond=0).isoformat()


def today_iso():
    return datetime.now().date().isoformat()


def first_day_current_month():
    now = datetime.now()
    return f"{now.year:04d}-{now.month:02d}-01"


def first_day_current_year():
    now = datetime.now()
    return f"{now.year:04d}-01-01"


def password_digest(password, salt_hex):
    salt = bytes.fromhex(salt_hex)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, 160_000
    )
    return digest.hex()


def make_password_hash(password):
    salt = secrets.token_bytes(16).hex()
    return salt, password_digest(password, salt)


def ensure_default_users(conn):
    for legacy_username, user_data in LEGACY_USER_MIGRATIONS.items():
        username, full_name, role, password = user_data
        legacy = conn.execute(
            "SELECT id FROM users WHERE username = ?", (legacy_username,)
        ).fetchone()
        existing = conn.execute(
            "SELECT id FROM users WHERE username = ?", (username,)
        ).fetchone()
        if legacy and not existing:
            salt, digest = make_password_hash(password)
            conn.execute(
                """
                UPDATE users
                SET username = ?, full_name = ?, role = ?, salt = ?, password_hash = ?
                WHERE id = ?
                """,
                (username, full_name, role, salt, digest, legacy["id"]),
            )

    for username, full_name, role, password in DEFAULT_USERS:
        existing = conn.execute(
            "SELECT id FROM users WHERE username = ?", (username,)
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE users SET full_name = ?, role = ? WHERE id = ?",
                (full_name, role, existing["id"]),
            )
            continue
        salt, digest = make_password_hash(password)
        conn.execute(
            """
            INSERT INTO users
                (username, full_name, role, salt, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (username, full_name, role, salt, digest, utc_now()),
        )


def verify_password(password, salt, expected_hash):
    candidate = password_digest(password, salt)
    return hmac.compare_digest(candidate, expected_hash)


def connect_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with connect_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'staff',
                salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_type TEXT NOT NULL DEFAULT 'privato',
                first_name TEXT,
                last_name TEXT,
                company_name TEXT,
                fiscal_code TEXT,
                vat_number TEXT,
                phone TEXT,
                email TEXT,
                address TEXT,
                city TEXT,
                postal_code TEXT,
                province TEXT,
                preferred_contact TEXT DEFAULT 'telefono',
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS vehicles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                stock_number TEXT,
                make TEXT NOT NULL,
                model TEXT NOT NULL,
                version TEXT,
                year INTEGER,
                vin TEXT,
                plate TEXT,
                source TEXT,
                status TEXT NOT NULL DEFAULT 'disponibile',
                purchase_date TEXT,
                sale_date TEXT,
                purchase_price REAL DEFAULT 0,
                sale_price REAL DEFAULT 0,
                mileage INTEGER,
                color TEXT,
                fuel TEXT,
                transmission TEXT,
                customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS vehicle_expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
                expense_date TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT,
                amount REAL NOT NULL DEFAULT 0,
                supplier TEXT,
                invoice_number TEXT,
                paid INTEGER NOT NULL DEFAULT 1,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS requested_purchases (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
                make TEXT,
                model TEXT,
                budget_min REAL,
                budget_max REAL,
                year_min INTEGER,
                mileage_max INTEGER,
                fuel TEXT,
                transmission TEXT,
                priority TEXT NOT NULL DEFAULT 'media',
                status TEXT NOT NULL DEFAULT 'nuova',
                requested_date TEXT NOT NULL,
                deadline TEXT,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS business_expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                expense_date TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT,
                amount REAL NOT NULL DEFAULT 0,
                supplier TEXT,
                payment_method TEXT,
                invoice_number TEXT,
                paid INTEGER NOT NULL DEFAULT 1,
                recurring INTEGER NOT NULL DEFAULT 0,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS appointments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date_time TEXT NOT NULL,
                title TEXT NOT NULL,
                appointment_type TEXT NOT NULL DEFAULT 'altro',
                status TEXT NOT NULL DEFAULT 'programmato',
                customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
                vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
                location TEXT,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS daily_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_date TEXT NOT NULL,
                start_time TEXT NOT NULL,
                end_time TEXT,
                title TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'operativa',
                assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                priority TEXT NOT NULL DEFAULT 'media',
                completed INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_customers_name
                ON customers(last_name, company_name, phone);
            CREATE INDEX IF NOT EXISTS idx_vehicles_status
                ON vehicles(status, make, model);
            CREATE INDEX IF NOT EXISTS idx_vehicle_expenses_vehicle
                ON vehicle_expenses(vehicle_id);
            CREATE INDEX IF NOT EXISTS idx_business_expenses_date
                ON business_expenses(expense_date);
            CREATE INDEX IF NOT EXISTS idx_appointments_date
                ON appointments(date_time);
            CREATE INDEX IF NOT EXISTS idx_daily_tasks_date
                ON daily_tasks(task_date, start_time);
            CREATE INDEX IF NOT EXISTS idx_daily_tasks_operator
                ON daily_tasks(assigned_user_id, task_date);
            CREATE INDEX IF NOT EXISTS idx_daily_tasks_completed
                ON daily_tasks(completed, task_date);
            """
        )

        ensure_default_users(conn)


def row_to_dict(row):
    if row is None:
        return None
    return {key: row[key] for key in row.keys()}


def normalize_value(value):
    if value == "":
        return None
    if isinstance(value, bool):
        return 1 if value else 0
    return value


def clean_payload(payload, fields):
    return {field: normalize_value(payload.get(field)) for field in fields if field in payload}


def customer_display(row):
    if not row:
        return ""
    company = row.get("company_name") if isinstance(row, dict) else row["company_name"]
    first = row.get("first_name") if isinstance(row, dict) else row["first_name"]
    last = row.get("last_name") if isinstance(row, dict) else row["last_name"]
    name = " ".join(part for part in [first, last] if part)
    if not company and not name:
        return ""
    return company or name or "Cliente senza nome"


def vehicle_display(row):
    if not row:
        return ""
    stock = row.get("stock_number") if isinstance(row, dict) else row["stock_number"]
    make = row.get("make") if isinstance(row, dict) else row["make"]
    model = row.get("model") if isinstance(row, dict) else row["model"]
    plate = row.get("plate") if isinstance(row, dict) else row["plate"]
    title = " ".join(part for part in [make, model] if part)
    suffix = f" - {plate}" if plate else ""
    prefix = f"{stock} - " if stock else ""
    return f"{prefix}{title}{suffix}".strip()


def insert_record(conn, table, fields, payload):
    data = clean_payload(payload, fields)
    now = utc_now()
    data["created_at"] = now
    data["updated_at"] = now
    columns = ", ".join(data.keys())
    placeholders = ", ".join("?" for _ in data)
    cursor = conn.execute(
        f"INSERT INTO {table} ({columns}) VALUES ({placeholders})",
        tuple(data.values()),
    )
    return cursor.lastrowid


def update_record(conn, table, fields, record_id, payload):
    data = clean_payload(payload, fields)
    data["updated_at"] = utc_now()
    assignments = ", ".join(f"{field} = ?" for field in data)
    values = list(data.values()) + [record_id]
    conn.execute(f"UPDATE {table} SET {assignments} WHERE id = ?", values)


def delete_record(conn, table, record_id):
    conn.execute(f"DELETE FROM {table} WHERE id = ?", (record_id,))


def get_customer(conn, customer_id):
    row = conn.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
    result = row_to_dict(row)
    if result:
        result["display_name"] = customer_display(result)
    return result


def list_customers(conn, query=""):
    args = []
    where = ""
    if query:
        where = """
            WHERE first_name LIKE ? OR last_name LIKE ? OR company_name LIKE ?
               OR phone LIKE ? OR email LIKE ? OR fiscal_code LIKE ? OR vat_number LIKE ?
        """
        needle = f"%{query}%"
        args = [needle] * 7
    rows = conn.execute(
        f"""
        SELECT *
        FROM customers
        {where}
        ORDER BY
            COALESCE(NULLIF(company_name, ''), last_name, first_name, '') COLLATE NOCASE,
            id DESC
        """,
        args,
    ).fetchall()
    result = []
    for row in rows:
        item = row_to_dict(row)
        item["display_name"] = customer_display(item)
        result.append(item)
    return result


def list_vehicles(conn, query="", status=""):
    args = []
    conditions = []
    if query:
        needle = f"%{query}%"
        conditions.append(
            """
            (v.stock_number LIKE ? OR v.make LIKE ? OR v.model LIKE ?
             OR v.version LIKE ? OR v.vin LIKE ? OR v.plate LIKE ?)
            """
        )
        args.extend([needle] * 6)
    if status:
        conditions.append("v.status = ?")
        args.append(status)
    where = "WHERE " + " AND ".join(conditions) if conditions else ""
    rows = conn.execute(
        f"""
        SELECT
            v.*,
            c.first_name,
            c.last_name,
            c.company_name,
            COALESCE(e.total_expenses, 0) AS vehicle_expenses,
            COALESCE(v.sale_price, 0)
                - COALESCE(v.purchase_price, 0)
                - COALESCE(e.total_expenses, 0) AS gross_margin
        FROM vehicles v
        LEFT JOIN customers c ON c.id = v.customer_id
        LEFT JOIN (
            SELECT vehicle_id, SUM(amount) AS total_expenses
            FROM vehicle_expenses
            GROUP BY vehicle_id
        ) e ON e.vehicle_id = v.id
        {where}
        ORDER BY
            CASE v.status
                WHEN 'disponibile' THEN 1
                WHEN 'in_arrivo' THEN 2
                WHEN 'riservata' THEN 3
                WHEN 'venduta' THEN 4
                ELSE 5
            END,
            v.id DESC
        """,
        args,
    ).fetchall()
    result = []
    for row in rows:
        item = row_to_dict(row)
        item["buyer_name"] = customer_display(item)
        item["display_name"] = vehicle_display(item)
        result.append(item)
    return result


def list_vehicle_expenses(conn, vehicle_id=None):
    args = []
    where = ""
    if vehicle_id:
        where = "WHERE ve.vehicle_id = ?"
        args = [vehicle_id]
    rows = conn.execute(
        f"""
        SELECT
            ve.*,
            v.stock_number,
            v.make,
            v.model,
            v.plate
        FROM vehicle_expenses ve
        JOIN vehicles v ON v.id = ve.vehicle_id
        {where}
        ORDER BY ve.expense_date DESC, ve.id DESC
        """,
        args,
    ).fetchall()
    result = []
    for row in rows:
        item = row_to_dict(row)
        item["vehicle_name"] = vehicle_display(item)
        result.append(item)
    return result


def list_business_expenses(conn, query=""):
    args = []
    where = ""
    if query:
        needle = f"%{query}%"
        where = """
            WHERE category LIKE ? OR description LIKE ? OR supplier LIKE ?
               OR invoice_number LIKE ?
        """
        args = [needle] * 4
    rows = conn.execute(
        f"""
        SELECT *
        FROM business_expenses
        {where}
        ORDER BY expense_date DESC, id DESC
        """,
        args,
    ).fetchall()
    return [row_to_dict(row) for row in rows]


def list_requests(conn, query="", status=""):
    args = []
    conditions = []
    if query:
        needle = f"%{query}%"
        conditions.append(
            """
            (rp.make LIKE ? OR rp.model LIKE ? OR rp.notes LIKE ?
             OR c.first_name LIKE ? OR c.last_name LIKE ? OR c.company_name LIKE ?)
            """
        )
        args.extend([needle] * 6)
    if status:
        conditions.append("rp.status = ?")
        args.append(status)
    where = "WHERE " + " AND ".join(conditions) if conditions else ""
    rows = conn.execute(
        f"""
        SELECT rp.*, c.first_name, c.last_name, c.company_name
        FROM requested_purchases rp
        LEFT JOIN customers c ON c.id = rp.customer_id
        {where}
        ORDER BY
            CASE rp.priority
                WHEN 'alta' THEN 1
                WHEN 'media' THEN 2
                WHEN 'bassa' THEN 3
                ELSE 4
            END,
            rp.deadline IS NULL,
            rp.deadline ASC,
            rp.id DESC
        """,
        args,
    ).fetchall()
    result = []
    for row in rows:
        item = row_to_dict(row)
        item["customer_name"] = customer_display(item)
        result.append(item)
    return result


def list_appointments(conn, upcoming_only=False):
    args = []
    where = ""
    if upcoming_only:
        where = "WHERE a.date_time >= ? AND a.status = 'programmato'"
        args = [datetime.now().replace(microsecond=0).isoformat()]
    rows = conn.execute(
        f"""
        SELECT
            a.*,
            c.first_name,
            c.last_name,
            c.company_name,
            v.stock_number,
            v.make,
            v.model,
            v.plate
        FROM appointments a
        LEFT JOIN customers c ON c.id = a.customer_id
        LEFT JOIN vehicles v ON v.id = a.vehicle_id
        {where}
        ORDER BY a.date_time ASC, a.id DESC
        """,
        args,
    ).fetchall()
    result = []
    for row in rows:
        item = row_to_dict(row)
        item["customer_name"] = customer_display(item)
        item["vehicle_name"] = vehicle_display(item)
        result.append(item)
    return result


def list_operators(conn):
    rows = conn.execute(
        """
        SELECT id, username, full_name, role
        FROM users
        ORDER BY
            CASE role WHEN 'admin' THEN 1 ELSE 2 END,
            full_name COLLATE NOCASE
        """
    ).fetchall()
    return [row_to_dict(row) for row in rows]


def list_daily_tasks(conn, task_date=None, assigned_user_id=None, only_open=False):
    task_date = task_date or today_iso()
    args = [task_date]
    conditions = ["dt.task_date = ?"]
    if assigned_user_id:
        conditions.append("dt.assigned_user_id = ?")
        args.append(assigned_user_id)
    if only_open:
        conditions.append("dt.completed = 0")
    where = "WHERE " + " AND ".join(conditions)
    rows = conn.execute(
        f"""
        SELECT
            dt.*,
            u.username AS operator_username,
            u.full_name AS operator_name,
            u.role AS operator_role
        FROM daily_tasks dt
        LEFT JOIN users u ON u.id = dt.assigned_user_id
        {where}
        ORDER BY
            dt.completed ASC,
            dt.start_time ASC,
            CASE dt.priority
                WHEN 'alta' THEN 1
                WHEN 'media' THEN 2
                WHEN 'bassa' THEN 3
                ELSE 4
            END,
            dt.id ASC
        """,
        args,
    ).fetchall()
    return [row_to_dict(row) for row in rows]


def get_daily_task(conn, record_id):
    row = conn.execute(
        """
        SELECT
            dt.*,
            u.username AS operator_username,
            u.full_name AS operator_name,
            u.role AS operator_role
        FROM daily_tasks dt
        LEFT JOIN users u ON u.id = dt.assigned_user_id
        WHERE dt.id = ?
        """,
        (record_id,),
    ).fetchone()
    return row_to_dict(row)


def scalar(conn, sql, args=()):
    value = conn.execute(sql, args).fetchone()[0]
    return value if value is not None else 0


def get_dashboard(conn):
    month_start = first_day_current_month()
    year_start = first_day_current_year()

    vehicles_by_status = {
        row["status"]: row["count"]
        for row in conn.execute(
            "SELECT status, COUNT(*) AS count FROM vehicles GROUP BY status"
        ).fetchall()
    }

    inventory_value = scalar(
        conn,
        """
        SELECT SUM(COALESCE(v.purchase_price, 0) + COALESCE(e.total_expenses, 0))
        FROM vehicles v
        LEFT JOIN (
            SELECT vehicle_id, SUM(amount) AS total_expenses
            FROM vehicle_expenses
            GROUP BY vehicle_id
        ) e ON e.vehicle_id = v.id
        WHERE v.status IN ('in_arrivo', 'disponibile', 'riservata')
        """,
    )

    gross_margin_month = scalar(
        conn,
        """
        SELECT SUM(
            COALESCE(v.sale_price, 0)
            - COALESCE(v.purchase_price, 0)
            - COALESCE(e.total_expenses, 0)
        )
        FROM vehicles v
        LEFT JOIN (
            SELECT vehicle_id, SUM(amount) AS total_expenses
            FROM vehicle_expenses
            GROUP BY vehicle_id
        ) e ON e.vehicle_id = v.id
        WHERE v.status = 'venduta' AND v.sale_date >= ?
        """,
        (month_start,),
    )

    gross_margin_year = scalar(
        conn,
        """
        SELECT SUM(
            COALESCE(v.sale_price, 0)
            - COALESCE(v.purchase_price, 0)
            - COALESCE(e.total_expenses, 0)
        )
        FROM vehicles v
        LEFT JOIN (
            SELECT vehicle_id, SUM(amount) AS total_expenses
            FROM vehicle_expenses
            GROUP BY vehicle_id
        ) e ON e.vehicle_id = v.id
        WHERE v.status = 'venduta' AND v.sale_date >= ?
        """,
        (year_start,),
    )

    business_expenses_month = scalar(
        conn,
        "SELECT SUM(amount) FROM business_expenses WHERE expense_date >= ?",
        (month_start,),
    )

    vehicle_expenses_month = scalar(
        conn,
        "SELECT SUM(amount) FROM vehicle_expenses WHERE expense_date >= ?",
        (month_start,),
    )

    sold_month = scalar(
        conn,
        "SELECT COUNT(*) FROM vehicles WHERE status = 'venduta' AND sale_date >= ?",
        (month_start,),
    )

    recent_sold = conn.execute(
        """
        SELECT
            v.*,
            COALESCE(e.total_expenses, 0) AS vehicle_expenses,
            COALESCE(v.sale_price, 0)
                - COALESCE(v.purchase_price, 0)
                - COALESCE(e.total_expenses, 0) AS gross_margin
        FROM vehicles v
        LEFT JOIN (
            SELECT vehicle_id, SUM(amount) AS total_expenses
            FROM vehicle_expenses
            GROUP BY vehicle_id
        ) e ON e.vehicle_id = v.id
        WHERE v.status = 'venduta'
        ORDER BY v.sale_date DESC, v.id DESC
        LIMIT 6
        """
    ).fetchall()

    recent_sold_result = []
    for row in recent_sold:
        item = row_to_dict(row)
        item["display_name"] = vehicle_display(item)
        recent_sold_result.append(item)

    today = today_iso()
    daily_tasks_today = list_daily_tasks(conn, today)
    daily_tasks_completed = sum(1 for item in daily_tasks_today if item["completed"])
    daily_tasks_open = [item for item in daily_tasks_today if not item["completed"]]

    return {
        "today": today,
        "customers": scalar(conn, "SELECT COUNT(*) FROM customers"),
        "vehicles_total": scalar(conn, "SELECT COUNT(*) FROM vehicles"),
        "vehicles_by_status": vehicles_by_status,
        "inventory_value": inventory_value,
        "sold_month": sold_month,
        "gross_margin_month": gross_margin_month,
        "gross_margin_year": gross_margin_year,
        "business_expenses_month": business_expenses_month,
        "vehicle_expenses_month": vehicle_expenses_month,
        "net_result_month": gross_margin_month - business_expenses_month,
        "open_requests": scalar(
            conn,
            """
            SELECT COUNT(*) FROM requested_purchases
            WHERE status NOT IN ('chiusa', 'annullata')
            """,
        ),
        "daily_tasks_today": len(daily_tasks_today),
        "daily_tasks_completed": daily_tasks_completed,
        "daily_tasks_open": len(daily_tasks_open),
        "daily_tasks_next": daily_tasks_open[:6],
        "upcoming_appointments": list_appointments(conn, upcoming_only=True)[:6],
        "recent_sold": recent_sold_result,
    }


def month_range_labels(months=12):
    now = datetime.now()
    year = now.year
    month = now.month
    labels = []
    for _ in range(months):
        labels.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    return list(reversed(labels))


def get_reporting(conn):
    labels = month_range_labels(12)
    monthly = []
    for label in labels:
        start = f"{label}-01"
        year, month = map(int, label.split("-"))
        if month == 12:
            end = f"{year + 1:04d}-01-01"
        else:
            end = f"{year:04d}-{month + 1:02d}-01"
        sales = scalar(
            conn,
            """
            SELECT SUM(sale_price)
            FROM vehicles
            WHERE status = 'venduta' AND sale_date >= ? AND sale_date < ?
            """,
            (start, end),
        )
        margin = scalar(
            conn,
            """
            SELECT SUM(
                COALESCE(v.sale_price, 0)
                - COALESCE(v.purchase_price, 0)
                - COALESCE(e.total_expenses, 0)
            )
            FROM vehicles v
            LEFT JOIN (
                SELECT vehicle_id, SUM(amount) AS total_expenses
                FROM vehicle_expenses
                GROUP BY vehicle_id
            ) e ON e.vehicle_id = v.id
            WHERE v.status = 'venduta' AND v.sale_date >= ? AND v.sale_date < ?
            """,
            (start, end),
        )
        company_costs = scalar(
            conn,
            """
            SELECT SUM(amount)
            FROM business_expenses
            WHERE expense_date >= ? AND expense_date < ?
            """,
            (start, end),
        )
        accessory_costs = scalar(
            conn,
            """
            SELECT SUM(amount)
            FROM vehicle_expenses
            WHERE expense_date >= ? AND expense_date < ?
            """,
            (start, end),
        )
        monthly.append(
            {
                "month": label,
                "sales": sales,
                "gross_margin": margin,
                "business_expenses": company_costs,
                "vehicle_expenses": accessory_costs,
                "net_result": margin - company_costs,
            }
        )

    business_by_category = [
        row_to_dict(row)
        for row in conn.execute(
            """
            SELECT category, SUM(amount) AS amount
            FROM business_expenses
            WHERE expense_date >= ?
            GROUP BY category
            ORDER BY amount DESC
            """,
            (first_day_current_year(),),
        ).fetchall()
    ]

    vehicle_by_category = [
        row_to_dict(row)
        for row in conn.execute(
            """
            SELECT category, SUM(amount) AS amount
            FROM vehicle_expenses
            WHERE expense_date >= ?
            GROUP BY category
            ORDER BY amount DESC
            """,
            (first_day_current_year(),),
        ).fetchall()
    ]

    sold_vehicles = []
    rows = conn.execute(
        """
        SELECT
            v.*,
            COALESCE(e.total_expenses, 0) AS vehicle_expenses,
            COALESCE(v.sale_price, 0)
                - COALESCE(v.purchase_price, 0)
                - COALESCE(e.total_expenses, 0) AS gross_margin
        FROM vehicles v
        LEFT JOIN (
            SELECT vehicle_id, SUM(amount) AS total_expenses
            FROM vehicle_expenses
            GROUP BY vehicle_id
        ) e ON e.vehicle_id = v.id
        WHERE v.status = 'venduta'
        ORDER BY v.sale_date DESC, v.id DESC
        LIMIT 100
        """
    ).fetchall()
    for row in rows:
        item = row_to_dict(row)
        item["display_name"] = vehicle_display(item)
        sold_vehicles.append(item)

    return {
        "monthly": monthly,
        "business_by_category": business_by_category,
        "vehicle_by_category": vehicle_by_category,
        "sold_vehicles": sold_vehicles,
    }


class AppHandler(BaseHTTPRequestHandler):
    server_version = "SoddisfautoGestionale/1.0"

    def log_message(self, format_string, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), format_string % args))

    def send_json(self, payload, status=200, extra_headers=None):
        body = json.dumps(payload, ensure_ascii=True).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_security_headers()
        if extra_headers:
            for key, value in extra_headers.items():
                self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def send_error_json(self, message, status=400):
        self.send_json({"error": message}, status=status)

    def read_json(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length == 0:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            raise ValueError("JSON non valido")

    def is_https_request(self):
        if os.environ.get("SODDISFAUTO_SECURE_COOKIES") == "1":
            return True
        forwarded_proto = self.headers.get("X-Forwarded-Proto", "")
        return forwarded_proto.lower().split(",", 1)[0].strip() == "https"

    def send_security_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "same-origin")
        if self.is_https_request():
            self.send_header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")

    def current_user(self):
        cookie_header = self.headers.get("Cookie", "")
        parsed = cookies.SimpleCookie(cookie_header)
        morsel = parsed.get("session_id")
        if not morsel:
            return None
        session_id = morsel.value
        with connect_db() as conn:
            row = conn.execute(
                """
                SELECT u.id, u.username, u.full_name, u.role
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.id = ? AND s.expires_at > ?
                """,
                (session_id, utc_now()),
            ).fetchone()
        return row_to_dict(row)

    def do_GET(self):
        self.dispatch("GET")

    def do_POST(self):
        self.dispatch("POST")

    def do_PUT(self):
        self.dispatch("PUT")

    def do_DELETE(self):
        self.dispatch("DELETE")

    def dispatch(self, method):
        parsed = urlparse(self.path)
        path = parsed.path
        try:
            if path == "/" or path == "/index.html":
                return self.serve_file(BASE_DIR / "index.html")
            if path in {"/favicon.ico", "/apple-touch-icon.png", "/apple-touch-icon-precomposed.png"}:
                return self.serve_file(BASE_DIR / "static" / "icon-192.png")
            if path.startswith("/static/"):
                return self.serve_file(BASE_DIR / path.lstrip("/"))
            if path.startswith("/api/"):
                return self.handle_api(method, path, parse_qs(parsed.query))
            self.send_error(404)
        except sqlite3.IntegrityError as exc:
            self.send_error_json(f"Errore database: {exc}", status=409)
        except ValueError as exc:
            self.send_error_json(str(exc), status=400)
        except Exception as exc:
            self.send_error_json(f"Errore interno: {exc}", status=500)

    def serve_file(self, requested):
        root = BASE_DIR.resolve()
        full_path = requested.resolve()
        if full_path != root and root not in full_path.parents:
            self.send_error(403)
            return
        if not full_path.exists() or not full_path.is_file():
            self.send_error(404)
            return
        content_type = mimetypes.guess_type(str(full_path))[0] or "application/octet-stream"
        body = full_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_security_headers()
        self.end_headers()
        self.wfile.write(body)

    def require_user(self):
        user = self.current_user()
        if not user:
            self.send_error_json("Sessione scaduta o login richiesto", status=401)
            return None
        return user

    def handle_api(self, method, path, query):
        segments = [unquote(part) for part in path.strip("/").split("/")]
        resource = segments[1] if len(segments) > 1 else ""
        record_id = int(segments[2]) if len(segments) > 2 and segments[2].isdigit() else None

        if resource == "login" and method == "POST":
            return self.handle_login()

        if resource == "logout" and method == "POST":
            return self.handle_logout()

        user = self.require_user()
        if not user:
            return

        with connect_db() as conn:
            if resource == "me" and method == "GET":
                return self.send_json({"user": user})

            if resource == "operators" and method == "GET":
                return self.send_json({"items": list_operators(conn)})

            if resource == "dashboard" and method == "GET":
                return self.send_json(get_dashboard(conn))

            if resource == "reporting" and method == "GET":
                return self.send_json(get_reporting(conn))

            if resource == "customers":
                return self.handle_customers(conn, method, record_id, query)

            if resource == "vehicles":
                return self.handle_vehicles(conn, method, record_id, query)

            if resource == "vehicle-expenses":
                return self.handle_vehicle_expenses(conn, method, record_id, query)

            if resource == "business-expenses":
                return self.handle_business_expenses(conn, method, record_id, query)

            if resource == "requests":
                return self.handle_requests(conn, method, record_id, query)

            if resource == "appointments":
                return self.handle_appointments(conn, method, record_id, query)

            if resource == "daily-tasks":
                return self.handle_daily_tasks(conn, method, record_id, query, user)

        self.send_error_json("API non trovata", status=404)

    def handle_login(self):
        payload = self.read_json()
        username = (payload.get("username") or "").strip()
        password = payload.get("password") or ""
        with connect_db() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE username = ?", (username,)
            ).fetchone()
            if not row or not verify_password(password, row["salt"], row["password_hash"]):
                self.send_error_json("Credenziali non valide", status=401)
                return
            session_id = uuid.uuid4().hex
            expires_at = (
                datetime.utcnow() + timedelta(hours=SESSION_HOURS)
            ).replace(microsecond=0).isoformat()
            conn.execute(
                """
                INSERT INTO sessions (id, user_id, expires_at, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (session_id, row["id"], expires_at, utc_now()),
            )
            secure_flag = "; Secure" if self.is_https_request() else ""
            header = (
                f"session_id={session_id}; HttpOnly; SameSite=Lax; "
                f"Path=/; Max-Age={SESSION_HOURS * 3600}{secure_flag}"
            )
            self.send_json(
                {
                    "user": {
                        "id": row["id"],
                        "username": row["username"],
                        "full_name": row["full_name"],
                        "role": row["role"],
                    }
                },
                extra_headers={"Set-Cookie": header},
            )

    def handle_logout(self):
        cookie_header = self.headers.get("Cookie", "")
        parsed = cookies.SimpleCookie(cookie_header)
        morsel = parsed.get("session_id")
        with connect_db() as conn:
            if morsel:
                conn.execute("DELETE FROM sessions WHERE id = ?", (morsel.value,))
        secure_flag = "; Secure" if self.is_https_request() else ""
        self.send_json(
            {"ok": True},
            extra_headers={
                "Set-Cookie": f"session_id=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{secure_flag}"
            },
        )

    def handle_customers(self, conn, method, record_id, query):
        if method == "GET":
            q = query.get("q", [""])[0].strip()
            return self.send_json({"items": list_customers(conn, q)})
        if method == "POST":
            record_id = insert_record(conn, "customers", CUSTOMER_FIELDS, self.read_json())
            conn.commit()
            return self.send_json({"item": get_customer(conn, record_id)}, status=201)
        if method == "PUT" and record_id:
            update_record(conn, "customers", CUSTOMER_FIELDS, record_id, self.read_json())
            conn.commit()
            return self.send_json({"item": get_customer(conn, record_id)})
        if method == "DELETE" and record_id:
            delete_record(conn, "customers", record_id)
            conn.commit()
            return self.send_json({"ok": True})
        return self.send_error_json("Operazione clienti non valida", status=405)

    def handle_vehicles(self, conn, method, record_id, query):
        if method == "GET":
            q = query.get("q", [""])[0].strip()
            status = query.get("status", [""])[0].strip()
            return self.send_json({"items": list_vehicles(conn, q, status)})
        if method == "POST":
            record_id = insert_record(conn, "vehicles", VEHICLE_FIELDS, self.read_json())
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_vehicles(conn) if item["id"] == record_id), None)},
                status=201,
            )
        if method == "PUT" and record_id:
            update_record(conn, "vehicles", VEHICLE_FIELDS, record_id, self.read_json())
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_vehicles(conn) if item["id"] == record_id), None)}
            )
        if method == "DELETE" and record_id:
            delete_record(conn, "vehicles", record_id)
            conn.commit()
            return self.send_json({"ok": True})
        return self.send_error_json("Operazione auto non valida", status=405)

    def handle_vehicle_expenses(self, conn, method, record_id, query):
        if method == "GET":
            vehicle_id = query.get("vehicle_id", [""])[0].strip()
            return self.send_json({"items": list_vehicle_expenses(conn, vehicle_id or None)})
        if method == "POST":
            record_id = insert_record(
                conn, "vehicle_expenses", VEHICLE_EXPENSE_FIELDS, self.read_json()
            )
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_vehicle_expenses(conn) if item["id"] == record_id), None)},
                status=201,
            )
        if method == "PUT" and record_id:
            update_record(
                conn, "vehicle_expenses", VEHICLE_EXPENSE_FIELDS, record_id, self.read_json()
            )
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_vehicle_expenses(conn) if item["id"] == record_id), None)}
            )
        if method == "DELETE" and record_id:
            delete_record(conn, "vehicle_expenses", record_id)
            conn.commit()
            return self.send_json({"ok": True})
        return self.send_error_json("Operazione spese auto non valida", status=405)

    def handle_business_expenses(self, conn, method, record_id, query):
        if method == "GET":
            q = query.get("q", [""])[0].strip()
            return self.send_json({"items": list_business_expenses(conn, q)})
        if method == "POST":
            record_id = insert_record(
                conn, "business_expenses", BUSINESS_EXPENSE_FIELDS, self.read_json()
            )
            conn.commit()
            item = conn.execute(
                "SELECT * FROM business_expenses WHERE id = ?", (record_id,)
            ).fetchone()
            return self.send_json({"item": row_to_dict(item)}, status=201)
        if method == "PUT" and record_id:
            update_record(
                conn, "business_expenses", BUSINESS_EXPENSE_FIELDS, record_id, self.read_json()
            )
            conn.commit()
            item = conn.execute(
                "SELECT * FROM business_expenses WHERE id = ?", (record_id,)
            ).fetchone()
            return self.send_json({"item": row_to_dict(item)})
        if method == "DELETE" and record_id:
            delete_record(conn, "business_expenses", record_id)
            conn.commit()
            return self.send_json({"ok": True})
        return self.send_error_json("Operazione spese aziendali non valida", status=405)

    def handle_requests(self, conn, method, record_id, query):
        if method == "GET":
            q = query.get("q", [""])[0].strip()
            status = query.get("status", [""])[0].strip()
            return self.send_json({"items": list_requests(conn, q, status)})
        if method == "POST":
            payload = self.read_json()
            if not payload.get("requested_date"):
                payload["requested_date"] = today_iso()
            record_id = insert_record(conn, "requested_purchases", REQUEST_FIELDS, payload)
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_requests(conn) if item["id"] == record_id), None)},
                status=201,
            )
        if method == "PUT" and record_id:
            update_record(conn, "requested_purchases", REQUEST_FIELDS, record_id, self.read_json())
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_requests(conn) if item["id"] == record_id), None)}
            )
        if method == "DELETE" and record_id:
            delete_record(conn, "requested_purchases", record_id)
            conn.commit()
            return self.send_json({"ok": True})
        return self.send_error_json("Operazione richieste non valida", status=405)

    def handle_daily_tasks(self, conn, method, record_id, query, user):
        if method == "GET":
            task_date = query.get("date", [today_iso()])[0].strip() or today_iso()
            assigned_user_id = query.get("assigned_user_id", [""])[0].strip()
            return self.send_json(
                {"items": list_daily_tasks(conn, task_date, assigned_user_id or None)}
            )
        if method == "POST":
            payload = self.read_json()
            if not payload.get("task_date"):
                payload["task_date"] = today_iso()
            if not payload.get("assigned_user_id"):
                payload["assigned_user_id"] = user["id"]
            record_id = insert_record(conn, "daily_tasks", DAILY_TASK_FIELDS, payload)
            if payload.get("completed"):
                conn.execute(
                    "UPDATE daily_tasks SET completed_at = ? WHERE id = ?",
                    (utc_now(), record_id),
                )
            conn.commit()
            return self.send_json({"item": get_daily_task(conn, record_id)}, status=201)
        if method == "PUT" and record_id:
            payload = self.read_json()
            update_record(conn, "daily_tasks", DAILY_TASK_FIELDS, record_id, payload)
            if "completed" in payload:
                completed_at = utc_now() if payload.get("completed") else None
                conn.execute(
                    "UPDATE daily_tasks SET completed_at = ? WHERE id = ?",
                    (completed_at, record_id),
                )
            conn.commit()
            return self.send_json({"item": get_daily_task(conn, record_id)})
        if method == "DELETE" and record_id:
            delete_record(conn, "daily_tasks", record_id)
            conn.commit()
            return self.send_json({"ok": True})
        return self.send_error_json("Operazione programma giornaliero non valida", status=405)

    def handle_appointments(self, conn, method, record_id, query):
        if method == "GET":
            upcoming = query.get("upcoming", [""])[0] == "1"
            return self.send_json({"items": list_appointments(conn, upcoming_only=upcoming)})
        if method == "POST":
            record_id = insert_record(conn, "appointments", APPOINTMENT_FIELDS, self.read_json())
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_appointments(conn) if item["id"] == record_id), None)},
                status=201,
            )
        if method == "PUT" and record_id:
            update_record(conn, "appointments", APPOINTMENT_FIELDS, record_id, self.read_json())
            conn.commit()
            return self.send_json(
                {"item": next((item for item in list_appointments(conn) if item["id"] == record_id), None)}
            )
        if method == "DELETE" and record_id:
            delete_record(conn, "appointments", record_id)
            conn.commit()
            return self.send_json({"ok": True})
        return self.send_error_json("Operazione agenda non valida", status=405)


def local_lan_addresses():
    addresses = set()
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            address = info[4][0]
            if not address.startswith("127."):
                addresses.add(address)
    except OSError:
        pass

    probe = None
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        probe.connect(("192.0.2.1", 80))
        address = probe.getsockname()[0]
        if address and not address.startswith("127."):
            addresses.add(address)
    except OSError:
        pass
    finally:
        if probe:
            probe.close()

    try:
        output = subprocess.check_output(
            ["/sbin/ifconfig"], text=True, timeout=2, stderr=subprocess.DEVNULL
        )
        for block in output.split("\n\n"):
            if "status: active" not in block:
                continue
            for line in block.splitlines():
                parts = line.strip().split()
                if len(parts) >= 2 and parts[0] == "inet":
                    address = parts[1]
                    if not address.startswith(("127.", "169.254.")):
                        addresses.add(address)
    except (OSError, subprocess.SubprocessError):
        pass

    return sorted(addresses)


def run():
    init_db()
    port = int(os.environ.get("PORT", sys.argv[1] if len(sys.argv) > 1 else 8787))
    host = os.environ.get("HOST", sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1")
    server = ThreadingHTTPServer((host, port), AppHandler)
    shown_host = "127.0.0.1" if host in {"0.0.0.0", ""} else host
    print(f"{APP_NAME} disponibile su http://{shown_host}:{port}", flush=True)
    if host == "0.0.0.0":
        addresses = local_lan_addresses()
        if addresses:
            print("Dal cellulare, sulla stessa Wi-Fi, prova uno di questi indirizzi:", flush=True)
            for address in addresses:
                print(f"  http://{address}:{port}", flush=True)
        else:
            print("Server in ascolto sulla rete locale. Usa l'IP del computer principale.", flush=True)
    print("Utenti: alessandro / Alessandro123! oppure mirko / Mirko123!", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    run()
