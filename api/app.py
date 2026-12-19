"""AgroMonitor REST API.

Run for development:  flask --app app run --port 5001
"""
import os
import re
import secrets
import sqlite3
from functools import wraps

from flask import Flask, g, jsonify, request
from itsdangerous import BadSignature, URLSafeTimedSerializer
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

from db import HISTORY_HOURS, connect, init_db, now_ms, refresh_readings
from generator import HOUR_MS

TOKEN_MAX_AGE = 12 * 3600
MIN_PASSWORD_LENGTH = 8
ROLES = ("producer", "advisor", "admin")
EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
CROPS = {"wheat", "maize", "barley", "potato", "sunflower", "tobacco", "peas", "hay"}

LAND_QUERY = """
SELECT l.*, owner.name AS owner_name, advisor.name AS advisor_name,
       r.t, r.air_temp, r.soil_temp, r.air_humidity, r.soil_moisture, r.wind, r.light
FROM lands l
JOIN users owner ON owner.id = l.owner_id
LEFT JOIN users advisor ON advisor.id = l.advisor_id
LEFT JOIN readings r ON r.land_id = l.id AND r.t = (SELECT MAX(t) FROM readings WHERE land_id = l.id)
"""


def reading_json(row):
    return {
        "t": row["t"],
        "airTemp": row["air_temp"],
        "soilTemp": row["soil_temp"],
        "airHumidity": row["air_humidity"],
        "soilMoisture": row["soil_moisture"],
        "wind": row["wind"],
        "light": row["light"],
    }


def land_json(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "ownerId": row["owner_id"],
        "ownerName": row["owner_name"],
        "advisorId": row["advisor_id"],
        "advisorName": row["advisor_name"],
        "municipality": row["municipality"],
        "place": row["place"],
        "type": row["type"],
        "crop": row["crop"],
        "areaM2": row["area_m2"],
        "expectedYield": row["expected_yield"],
        "realizedYield": row["realized_yield"],
        "lat": row["lat"],
        "lng": row["lng"],
        "latest": reading_json(row),
    }


def user_json(row):
    return {"id": row["id"], "name": row["name"], "email": row["email"], "role": row["role"]}


def hash_password(password):
    # pbkdf2 instead of the scrypt default: scrypt is missing from some Python builds.
    return generate_password_hash(password, method="pbkdf2:sha256")


def error(status, message):
    return jsonify(error=message), status


def parse_land(data):
    """Validate a plot payload. Returns (column values, None) or (None, error message)."""
    if not isinstance(data, dict):
        return None, "Expected a JSON object"
    name = str(data.get("name", "")).strip()
    place = str(data.get("place", "")).strip()
    municipality = str(data.get("municipality", "")).strip()
    if len(name) < 3:
        return None, "name must have at least 3 characters"
    if not place or not municipality:
        return None, "place and municipality are required"
    if data.get("crop") not in CROPS:
        return None, "unknown crop"
    if data.get("type") not in ("open", "protected"):
        return None, "type must be open or protected"

    numbers = {}
    for field in ("areaM2", "expectedYield", "realizedYield", "lat", "lng"):
        value = data.get(field)
        # bool is an int in Python; reject it explicitly.
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            return None, f"{field} must be a number"
        numbers[field] = value
    if min(numbers["areaM2"], numbers["expectedYield"], numbers["realizedYield"]) <= 0:
        return None, "area and yields must be greater than zero"
    if not -90 <= numbers["lat"] <= 90 or not -180 <= numbers["lng"] <= 180:
        return None, "coordinates are out of range"

    return {
        "name": name,
        "municipality": municipality,
        "place": place,
        "type": data["type"],
        "crop": data["crop"],
        "area_m2": numbers["areaM2"],
        "expected_yield": numbers["expectedYield"],
        "realized_yield": numbers["realizedYield"],
        "lat": numbers["lat"],
        "lng": numbers["lng"],
    }, None


def create_app(db_path=None):
    app = Flask(__name__)
    db_path = db_path or os.environ.get("AGRO_DB") or os.path.join(os.path.dirname(__file__), "agromonitor.db")
    init_db(db_path)
    # Without SECRET_KEY a new key is made on every start, which signs everyone out on restart.
    signer = URLSafeTimedSerializer(os.environ.get("SECRET_KEY") or secrets.token_hex(32), salt="auth")

    def db():
        if "db" not in g:
            g.db = connect(db_path)
        return g.db

    @app.teardown_appcontext
    def close_db(_exc):
        if "db" in g:
            g.db.close()

    @app.errorhandler(HTTPException)
    def http_error(exc):
        return error(exc.code, exc.description)

    def signed_in(*roles):
        """Require a valid token and, when roles are given, one of those roles."""

        def decorator(view):
            @wraps(view)
            def wrapper(*args, **kwargs):
                scheme, _, token = request.headers.get("Authorization", "").partition(" ")
                try:
                    user_id = signer.loads(token, max_age=TOKEN_MAX_AGE) if scheme == "Bearer" else None
                except BadSignature:  # also raised for expired tokens
                    user_id = None
                g.user = db().execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                if g.user is None:
                    return error(401, "Sign in required")
                if roles and g.user["role"] not in roles:
                    return error(403, "Not allowed for this role")
                return view(*args, **kwargs)

            return wrapper

        return decorator

    def visible():
        """SQL condition and parameters for the plots the current user may see."""
        if g.user["role"] == "admin":
            return "1 = 1", ()
        column = "l.advisor_id" if g.user["role"] == "advisor" else "l.owner_id"
        return f"{column} = ?", (g.user["id"],)

    def fresh_lands(extra="", params=()):
        """Visible plots with their latest reading, after bringing the readings up to date."""
        where, where_params = visible()
        ids = [row["id"] for row in db().execute(f"SELECT l.id FROM lands l WHERE {where} {extra}", where_params + params)]
        refresh_readings(db(), ids)
        return db().execute(f"{LAND_QUERY} WHERE {where} {extra} ORDER BY l.name", where_params + params).fetchall()

    def one_land(land_id):
        rows = fresh_lands("AND l.id = ?", (land_id,))
        return rows[0] if rows else None

    @app.post("/api/auth/login")
    def login():
        data = request.get_json(silent=True) or {}
        user = db().execute("SELECT * FROM users WHERE email = ?", (str(data.get("email", "")).strip().lower(),)).fetchone()
        if user is None or not check_password_hash(user["password_hash"], str(data.get("password", ""))):
            return error(401, "Wrong email or password")
        return jsonify(token=signer.dumps(user["id"]), user=user_json(user))

    @app.post("/api/auth/register")
    def register():
        """Open sign-up. New accounts are producers; an administrator can change the role."""
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        if len(name) < 2:
            return error(400, "name must have at least 2 characters")
        if not EMAIL.fullmatch(email):
            return error(400, "email is not valid")
        if len(password) < MIN_PASSWORD_LENGTH:
            return error(400, f"password must have at least {MIN_PASSWORD_LENGTH} characters")
        try:
            cursor = db().execute(
                "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'producer')",
                (name, email, hash_password(password)),
            )
        except sqlite3.IntegrityError:
            return error(409, "An account with this email already exists")
        db().commit()
        user = db().execute("SELECT * FROM users WHERE id = ?", (cursor.lastrowid,)).fetchone()
        return jsonify(token=signer.dumps(user["id"]), user=user_json(user)), 201

    @app.put("/api/me/password")
    @signed_in()
    def change_password():
        # shortcut: tokens issued before the change stay valid until they expire (12 h);
        # store a per-user token version if sessions must end immediately.
        data = request.get_json(silent=True) or {}
        if not check_password_hash(g.user["password_hash"], str(data.get("current", ""))):
            return error(403, "Current password is wrong")
        password = str(data.get("next", ""))
        if len(password) < MIN_PASSWORD_LENGTH:
            return error(400, f"password must have at least {MIN_PASSWORD_LENGTH} characters")
        db().execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(password), g.user["id"]))
        db().commit()
        return "", 204

    @app.get("/api/users")
    @signed_in("admin")
    def users():
        rows = db().execute(
            "SELECT u.*, (SELECT COUNT(*) FROM lands WHERE owner_id = u.id) AS owned,"
            " (SELECT COUNT(*) FROM lands WHERE advisor_id = u.id) AS advised FROM users u ORDER BY u.name"
        )
        return jsonify([{**user_json(row), "owned": row["owned"], "advised": row["advised"]} for row in rows])

    def other_user(user_id):
        """The account an administrator is acting on. Administrators cannot act on themselves here."""
        if user_id == g.user["id"]:
            return None, error(409, "You cannot change your own account here")
        user = db().execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return (user, None) if user else (None, error(404, "User not found"))

    @app.put("/api/users/<int:user_id>")
    @signed_in("admin")
    def set_role(user_id):
        user, problem = other_user(user_id)
        if problem:
            return problem
        role = (request.get_json(silent=True) or {}).get("role")
        if role not in ROLES:
            return error(400, "unknown role")
        owned = db().execute("SELECT COUNT(*) FROM lands WHERE owner_id = ?", (user_id,)).fetchone()[0]
        if owned and role != "producer":
            return error(409, "This user owns plots and must stay a producer")
        if role != "advisor":
            db().execute("UPDATE lands SET advisor_id = NULL WHERE advisor_id = ?", (user_id,))
        db().execute("UPDATE users SET role = ? WHERE id = ?", (role, user_id))
        db().commit()
        return "", 204

    @app.post("/api/users/<int:user_id>/reset-password")
    @signed_in("admin")
    def reset_password(user_id):
        """Set a random temporary password and return it once, for the administrator to pass on."""
        user, problem = other_user(user_id)
        if problem:
            return problem
        password = secrets.token_urlsafe(9)
        db().execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(password), user_id))
        db().commit()
        return jsonify(password=password)

    @app.delete("/api/users/<int:user_id>")
    @signed_in("admin")
    def delete_user(user_id):
        user, problem = other_user(user_id)
        if problem:
            return problem
        if db().execute("SELECT 1 FROM lands WHERE owner_id = ?", (user_id,)).fetchone():
            return error(409, "This user owns plots; delete or reassign them first")
        db().execute("UPDATE lands SET advisor_id = NULL WHERE advisor_id = ?", (user_id,))
        db().execute("DELETE FROM users WHERE id = ?", (user_id,))
        db().commit()
        return "", 204

    @app.get("/api/advisors")
    @signed_in("admin")
    def advisors():
        rows = db().execute("SELECT * FROM users WHERE role = 'advisor' ORDER BY name")
        return jsonify([user_json(row) for row in rows])

    @app.get("/api/lands")
    @signed_in()
    def lands():
        return jsonify([land_json(row) for row in fresh_lands()])

    @app.post("/api/lands")
    @signed_in("producer")
    def create_land():
        values, problem = parse_land(request.get_json(silent=True))
        if problem:
            return error(400, problem)
        values["owner_id"] = g.user["id"]
        columns = ", ".join(values)
        marks = ", ".join("?" * len(values))
        cursor = db().execute(f"INSERT INTO lands ({columns}) VALUES ({marks})", tuple(values.values()))
        db().commit()
        return jsonify(land_json(one_land(cursor.lastrowid))), 201

    @app.put("/api/lands/<int:land_id>")
    @signed_in("producer", "admin")
    def update_land(land_id):
        if one_land(land_id) is None:
            return error(404, "Plot not found")
        values, problem = parse_land(request.get_json(silent=True))
        if problem:
            return error(400, problem)
        assignments = ", ".join(f"{column} = ?" for column in values)
        db().execute(f"UPDATE lands SET {assignments} WHERE id = ?", (*values.values(), land_id))
        db().commit()
        return jsonify(land_json(one_land(land_id)))

    @app.delete("/api/lands/<int:land_id>")
    @signed_in("producer", "admin")
    def delete_land(land_id):
        if one_land(land_id) is None:
            return error(404, "Plot not found")
        db().execute("DELETE FROM lands WHERE id = ?", (land_id,))
        db().commit()
        return "", 204

    @app.put("/api/lands/<int:land_id>/advisor")
    @signed_in("admin")
    def assign_advisor(land_id):
        if one_land(land_id) is None:
            return error(404, "Plot not found")
        advisor_id = (request.get_json(silent=True) or {}).get("advisorId")
        if advisor_id is not None:
            found = db().execute("SELECT 1 FROM users WHERE id = ? AND role = 'advisor'", (advisor_id,)).fetchone()
            if found is None:
                return error(400, "advisorId is not an advisor")
        db().execute("UPDATE lands SET advisor_id = ? WHERE id = ?", (advisor_id, land_id))
        db().commit()
        return jsonify(land_json(one_land(land_id)))

    @app.get("/api/lands/<int:land_id>/readings")
    @signed_in()
    def readings(land_id):
        if one_land(land_id) is None:
            return error(404, "Plot not found")
        hours = request.args.get("hours", default=168, type=int)
        hours = max(1, min(HISTORY_HOURS, hours))
        rows = db().execute(
            "SELECT * FROM (SELECT * FROM readings WHERE land_id = ? ORDER BY t DESC LIMIT ?) ORDER BY t",
            (land_id, hours),
        )
        return jsonify([reading_json(row) for row in rows])

    @app.get("/api/overview")
    @signed_in()
    def overview():
        """Figures for the dashboard, averaged across the visible plots."""
        fresh_lands()
        where, params = visible()
        now = now_ms()
        source = f"FROM readings r JOIN lands l ON l.id = r.land_id WHERE {where} AND r.t > ?"
        trend = db().execute(
            f"SELECT r.t, ROUND(AVG(r.air_temp), 1) AS air_temp, ROUND(AVG(r.air_humidity), 1) AS air_humidity"
            f" {source} GROUP BY r.t ORDER BY r.t",
            params + (now - 168 * HOUR_MS,),
        )
        day = db().execute(
            f"SELECT ROUND(AVG(r.air_temp), 1) AS air_temp, ROUND(AVG(r.soil_moisture), 1) AS soil_moisture {source}",
            params + (now - 24 * HOUR_MS,),
        ).fetchone()
        return jsonify(
            trend=[{"t": row["t"], "airTemp": row["air_temp"], "airHumidity": row["air_humidity"]} for row in trend],
            airTemp24=day["air_temp"] or 0,
            soilMoisture24=day["soil_moisture"] or 0,
        )

    return app

