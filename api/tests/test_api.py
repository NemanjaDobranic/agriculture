import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app  # noqa: E402
from db import DEMO_PASSWORD, HISTORY_HOURS, connect, refresh_readings  # noqa: E402
from generator import HOUR_MS, generate  # noqa: E402

PLOT = {
    "name": "Test Plot",
    "municipality": "Doboj",
    "place": "Lug",
    "crop": "wheat",
    "type": "open",
    "areaM2": 5000,
    "expectedYield": 2000,
    "realizedYield": 2100,
    "lat": 44.7,
    "lng": 18.1,
}


class ApiTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.dir.name, "test.db")
        self.client = create_app(self.db_path).test_client()

    def tearDown(self):
        self.dir.cleanup()

    def auth(self, email):
        response = self.client.post("/api/auth/login", json={"email": email, "password": DEMO_PASSWORD})
        self.assertEqual(response.status_code, 200)
        return {"Authorization": "Bearer " + response.json["token"]}

    def test_login_rejects_wrong_password_and_missing_token(self):
        bad = self.client.post("/api/auth/login", json={"email": "sam.rivera@example.com", "password": "nope"})
        self.assertEqual(bad.status_code, 401)
        self.assertEqual(self.client.get("/api/lands").status_code, 401)
        self.assertEqual(self.client.get("/api/lands", headers={"Authorization": "Bearer forged"}).status_code, 401)

    def test_each_role_sees_its_own_plots(self):
        counts = {}
        for email in ("sam.rivera@example.com", "taylor.kim@example.com", "alex.morgan@example.com"):
            lands = self.client.get("/api/lands", headers=self.auth(email)).json
            counts[email.split(".")[0]] = len(lands)
            self.assertTrue(all(land["latest"]["t"] for land in lands))
        self.assertEqual(counts, {"sam": 4, "taylor": 3, "alex": 9})

    def test_producer_cannot_reach_another_producers_plot(self):
        sam = self.auth("sam.rivera@example.com")
        self.assertEqual(self.client.get("/api/lands/5/readings", headers=sam).status_code, 404)
        self.assertEqual(self.client.put("/api/lands/5", json=PLOT, headers=sam).status_code, 404)
        self.assertEqual(self.client.delete("/api/lands/5", headers=sam).status_code, 404)

    def test_create_validates_then_stores_plot_with_history(self):
        sam = self.auth("sam.rivera@example.com")
        for bad in ({**PLOT, "name": "ab"}, {**PLOT, "areaM2": 0}, {**PLOT, "crop": "rice"}, {**PLOT, "lat": 120}, {**PLOT, "lng": "18"}):
            self.assertEqual(self.client.post("/api/lands", json=bad, headers=sam).status_code, 400)

        created = self.client.post("/api/lands", json=PLOT, headers=sam)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json["ownerName"], "Sam Rivera")
        readings = self.client.get(f"/api/lands/{created.json['id']}/readings?hours=9999", headers=sam).json
        self.assertEqual(len(readings), HISTORY_HOURS)
        self.assertEqual(readings[1]["t"] - readings[0]["t"], HOUR_MS)

    def test_update_and_delete(self):
        sam = self.auth("sam.rivera@example.com")
        updated = self.client.put("/api/lands/1", json={**PLOT, "name": "Renamed"}, headers=sam)
        self.assertEqual(updated.json["name"], "Renamed")
        self.assertEqual(self.client.delete("/api/lands/1", headers=sam).status_code, 204)
        self.assertEqual(len(self.client.get("/api/lands", headers=sam).json), 3)

    def test_only_admin_assigns_advisors_and_advisors_are_read_only(self):
        advisor = self.auth("taylor.kim@example.com")
        admin = self.auth("alex.morgan@example.com")
        self.assertEqual(self.client.delete("/api/lands/1", headers=advisor).status_code, 403)
        self.assertEqual(self.client.put("/api/lands/4/advisor", json={"advisorId": 3}, headers=advisor).status_code, 403)
        self.assertEqual(self.client.get("/api/advisors", headers=advisor).status_code, 403)

        self.assertEqual(self.client.put("/api/lands/4/advisor", json={"advisorId": 1}, headers=admin).status_code, 400)
        assigned = self.client.put("/api/lands/4/advisor", json={"advisorId": 3}, headers=admin)
        self.assertEqual(assigned.json["advisorName"], "Taylor Kim")
        self.assertEqual(len(self.client.get("/api/lands", headers=advisor).json), 4)
        cleared = self.client.put("/api/lands/4/advisor", json={"advisorId": None}, headers=admin)
        self.assertIsNone(cleared.json["advisorId"])

    def test_overview_covers_seven_days(self):
        overview = self.client.get("/api/overview", headers=self.auth("alex.morgan@example.com")).json
        self.assertEqual(len(overview["trend"]), 168)
        self.assertGreater(overview["soilMoisture24"], 0)

    def test_series_is_extended_without_gaps_or_duplicates(self):
        db = connect(self.db_path)
        start = 1_800_000_000_000 // HOUR_MS * HOUR_MS
        refresh_readings(db, [1], now=start)
        refresh_readings(db, [1], now=start + 5 * HOUR_MS + 1234)
        times = [row["t"] for row in db.execute("SELECT t FROM readings WHERE land_id = 1 ORDER BY t")]
        db.close()
        self.assertEqual(len(times), HISTORY_HOURS)
        self.assertEqual(times[-1], start + 5 * HOUR_MS)
        self.assertEqual({b - a for a, b in zip(times, times[1:])}, {HOUR_MS})


class GeneratorTest(unittest.TestCase):
    def test_deterministic_and_within_physical_ranges(self):
        end = 1_800_000_000_000 // HOUR_MS * HOUR_MS
        start = end - 719 * HOUR_MS
        for protected in (False, True):
            rows = generate(2, protected, start, end)
            self.assertEqual(rows, generate(2, protected, start, end))
            self.assertEqual(len(rows), 720)
            for _land, _t, _air, _soil, humidity, moisture, wind, light in rows:
                self.assertTrue(22 <= humidity <= 100)
                self.assertTrue(14 <= moisture <= 92)
                self.assertGreaterEqual(wind, 0)
                self.assertGreaterEqual(light, 0)

    def test_continuing_a_series_matches_generating_it_at_once(self):
        start = 1_800_000_000_000 // HOUR_MS * HOUR_MS
        whole = generate(3, False, start, start + 47 * HOUR_MS)
        first = generate(3, False, start, start + 23 * HOUR_MS)
        rest = generate(3, False, start + 24 * HOUR_MS, start + 47 * HOUR_MS, first[-1][5])
        self.assertEqual([row[:5] for row in whole], [row[:5] for row in first + rest])


if __name__ == "__main__":
    unittest.main()
