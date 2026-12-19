"""Simulated sensor station.

Stands in for a real IoT feed: produces one reading per hour for a plot, with a
daily temperature cycle, slow weather drift, rain that refills soil moisture,
irrigation in greenhouses and daylight that follows the hour of day.

Everything except soil moisture is a pure function of (plot, hour), so the
series can be extended at any time and always continues the same weather.
"""
import math
import random

HOUR_MS = 3_600_000
# shortcut: plots use a fixed UTC+1 clock with no daylight saving; store a
# timezone per plot if stations outside Central Europe are added.
UTC_OFFSET_HOURS = 1


def _clamp(value, low, high):
    return max(low, min(high, value))


def _day_weather(land_id, day):
    """Weather for one calendar day: (temperature drift, cloud factor, rain hours)."""
    rng = random.Random(land_id * 100_003 + day)
    drift = rng.uniform(-4, 4)
    cloud = rng.uniform(0.5, 1.0)
    rain = range(0)
    if rng.random() < 0.22:
        start = rng.randrange(24)
        rain = range(start, start + rng.randint(3, 7))
    return drift, cloud, rain


def generate(land_id, protected, start_ms, end_ms, moisture=None):
    """Hourly readings from start_ms to end_ms inclusive, as rows for the readings table.

    `moisture` is the soil moisture of the reading just before start_ms, or None
    to start a new series.
    """
    if moisture is None:
        moisture = random.Random(land_id * 7919).uniform(48, 68)
    base = 13 + land_id % 4 + (5 if protected else 0)
    rows = []

    for index in range(start_ms // HOUR_MS, end_ms // HOUR_MS + 1):
        local = index + UTC_OFFSET_HOURS
        day, hour = divmod(local, 24)
        drift, cloud, rain = _day_weather(land_id, day)
        next_drift = _day_weather(land_id, day + 1)[0]
        # Blend towards tomorrow so the temperature does not jump at midnight.
        drift += (next_drift - drift) * hour / 24
        raining = hour in rain
        noise = random.Random(land_id * 1_000_003 + index)

        daily = math.sin((hour - 9) / 24 * 2 * math.pi)
        air_temp = base + drift + 7.5 * daily * (0.6 if protected else 1) + noise.uniform(-0.6, 0.6)
        soil_temp = base + 1 + drift * 0.6 + 3.2 * math.sin((hour - 12) / 24 * 2 * math.pi) + noise.uniform(-0.2, 0.2)

        if raining:
            moisture += 1.5 if protected else 4.5
        else:
            moisture -= 0.08 if protected else 0.16 + max(0, daily) * 0.12
        if protected and moisture < 52:
            moisture += 14  # irrigation
        moisture = _clamp(moisture, 14, 92)

        humidity = (74 if protected else 66) - 2.3 * (air_temp - base) + (14 if raining else 0) + noise.uniform(-2.5, 2.5)
        if protected:
            wind = noise.uniform(0, 0.4)
        else:
            wind = abs(2.6 + 2.2 * math.sin(index / 17) + noise.uniform(-1.2, 1.2) + (2 if raining else 0))
        sun = max(0, math.sin((hour - 6) / 12 * math.pi))
        light = sun * 8600 * (0.35 if raining else cloud) * (0.8 if protected else 1)

        rows.append((
            land_id,
            index * HOUR_MS,
            round(air_temp, 1),
            round(soil_temp, 1),
            round(_clamp(humidity, 22, 100), 1),
            round(moisture, 1),
            round(wind, 1),
            round(light),
        ))
    return rows
