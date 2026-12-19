"""AgroMonitor REST API.

Run for development:  flask --app app run --port 5001
"""
import os
import secrets
from functools import wraps

from flask import Flask, g, jsonify, request
from itsdangerous import BadSignature, URLSafeTimedSerializer
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash

from db import HISTORY_HOURS, connect, init_db, now_ms, refresh_readings
from generator import HOUR_MS

TOKEN_MAX_AGE = 12 * 3600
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

