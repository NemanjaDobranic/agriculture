"""SQLite storage: schema, demo seed and the reading series kept up to date."""
import sqlite3
import time

from werkzeug.security import generate_password_hash

from generator import HOUR_MS, generate

HISTORY_HOURS = 30 * 24
DEMO_PASSWORD = "demo1234"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('producer', 'advisor', 'admin'))
);
CREATE TABLE IF NOT EXISTS lands (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    owner_id INTEGER NOT NULL REFERENCES users (id),
    advisor_id INTEGER REFERENCES users (id),
    municipality TEXT NOT NULL,
    place TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('open', 'protected')),
    crop TEXT NOT NULL,
    area_m2 REAL NOT NULL,
    expected_yield REAL NOT NULL,
    realized_yield REAL NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS readings (
    land_id INTEGER NOT NULL REFERENCES lands (id) ON DELETE CASCADE,
    t INTEGER NOT NULL,
    air_temp REAL NOT NULL,
    soil_temp REAL NOT NULL,
    air_humidity REAL NOT NULL,
    soil_moisture REAL NOT NULL,
    wind REAL NOT NULL,
    light INTEGER NOT NULL,
    PRIMARY KEY (land_id, t)
) WITHOUT ROWID;
"""

# Demo accounts; all share DEMO_PASSWORD.
USERS = [
    (1, "Sam Rivera", "sam.rivera@example.com", "producer"),
    (2, "Jordan Lee", "jordan.lee@example.com", "producer"),
    (3, "Taylor Kim", "taylor.kim@example.com", "advisor"),
    (4, "Casey Novak", "casey.novak@example.com", "advisor"),
    (5, "Alex Morgan", "alex.morgan@example.com", "admin"),
]

# name, owner, advisor, municipality, place, type, crop, area m2, expected kg, realized kg, lat, lng
LANDS = [
    ("North Field", 1, 3, "Trebinje", "Mosko", "open", "wheat", 18000, 9500, 10200, 42.78, 18.43),
    ("Greenhouse A", 1, 3, "Trebinje", "Lastva", "protected", "potato", 1200, 4200, 4650, 42.71, 18.47),
    ("River Plot", 1, 4, "Bileća", "Plana", "open", "maize", 15000, 12000, 10900, 42.87, 18.43),
    ("Hill Terrace", 1, None, "Foča", "Brod", "open", "hay", 6000, 2600, 2480, 43.5, 18.77),
    ("East Meadow", 2, 4, "Banja Luka", "Zalužani", "open", "barley", 8000, 3900, 4100, 44.82, 17.21),
    ("Greenhouse B", 2, 3, "Bijeljina", "Dvorovi", "protected", "peas", 900, 1500, 1710, 44.8, 19.25),
    ("Sunflower Strip", 2, None, "Gradiška", "Nova Topola", "open", "sunflower", 12000, 3300, 2950, 45.05, 17.3),
    ("Valley Parcel", 2, 4, "Doboj", "Kostajnica", "open", "tobacco", 5000, 1100, 1180, 44.76, 18.13),
    ("South Orchard Edge", 2, None, "Derventa", "Lug", "open", "maize", 9500, 7600, 7900, 44.98, 17.91),
]


def connect(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_db(path):
    """Create the tables and, on an empty database, the demo accounts and plots."""
    db = connect(path)
    with db:
        db.executescript(SCHEMA)
        if db.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            # pbkdf2 instead of the scrypt default: scrypt is missing from some Python builds.
            password = generate_password_hash(DEMO_PASSWORD, method="pbkdf2:sha256")
            db.executemany(
                "INSERT INTO users (id, name, email, role, password_hash) VALUES (?, ?, ?, ?, ?)",
                [(*user, password) for user in USERS],
            )
            db.executemany(
                "INSERT INTO lands (name, owner_id, advisor_id, municipality, place, type, crop,"
                " area_m2, expected_yield, realized_yield, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                LANDS,
            )
    db.close()


def now_ms():
    return int(time.time() * 1000)


def refresh_readings(db, land_ids, now=None):
    """Extend each plot's series to the current hour and drop readings older than the history window.

    Called before readings are served, so the data is current without a background job.
    """
    end = (now or now_ms()) // HOUR_MS * HOUR_MS
    oldest = end - (HISTORY_HOURS - 1) * HOUR_MS
    for land_id in land_ids:
        protected = db.execute("SELECT type FROM lands WHERE id = ?", (land_id,)).fetchone()["type"] == "protected"
        last = db.execute(
            "SELECT t, soil_moisture FROM readings WHERE land_id = ? ORDER BY t DESC LIMIT 1", (land_id,)
        ).fetchone()
        if last and last["t"] >= end:
            continue
        if last and last["t"] >= oldest:
            rows = generate(land_id, protected, last["t"] + HOUR_MS, end, last["soil_moisture"])
        else:
            rows = generate(land_id, protected, oldest, end)
        db.executemany("INSERT INTO readings VALUES (?, ?, ?, ?, ?, ?, ?, ?)", rows)
        db.execute("DELETE FROM readings WHERE land_id = ? AND t < ?", (land_id, oldest))
    db.commit()
