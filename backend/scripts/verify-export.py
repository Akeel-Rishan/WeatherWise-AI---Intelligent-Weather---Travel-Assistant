"""Compare the three saved-record export variants with the live record.

Usage: python scripts/verify-export.py UUID --base-url http://localhost:4000
Add --output DIR to retain the CSV and JSON files and their response headers.
"""

import argparse
import csv
import io
import json
from pathlib import Path
from urllib.request import urlopen
from uuid import UUID


def fetch(url, output, filename):
    with urlopen(url, timeout=20) as response:
        body = response.read()
        headers = response.headers
    if output:
        output.mkdir(parents=True, exist_ok=True)
        (output / filename).write_bytes(body)
        (output / f"{filename}.headers").write_text(str(headers), encoding="utf-8")
    return body, headers


def rows(body):
    assert body.startswith(b"\xef\xbb\xbf"), "Missing UTF-8 BOM"
    assert body.endswith(b"\r\n"), "Missing final CRLF"
    return list(csv.reader(io.StringIO(body.decode("utf-8-sig"), newline="")))


def checked_number(cell, original):
    assert (cell == "" if original is None else float(cell) == original), (cell, original)


def compare(base, record_id, output):
    resource = f"{base.rstrip('/')}/api/history/{UUID(record_id)}"
    detail = json.loads(fetch(resource, None, "")[0])["data"]
    u = "f" if detail["unit"] == "fahrenheit" else "c"
    csv_body, headers = fetch(f"{resource}/export?format=csv", output, "daily.csv")
    report_body, _ = fetch(f"{resource}/export?format=csv&layout=report", output, "report.csv")
    json_body, json_headers = fetch(f"{resource}/export?format=json", output, "record.json")
    for current, extension in [(headers, "csv"), (json_headers, "json")]:
        assert current["Cache-Control"] == "no-store"
        assert current["X-Content-Type-Options"] == "nosniff"
        assert f'_{u}.{extension}"' in current["Content-Disposition"]
    print("PASS attachment headers, UTF-8 and line endings")

    table = rows(csv_body)
    report_table = rows(report_body)
    separator = report_table.index([])
    assert report_table[separator + 1:] == table
    assert len(table) == len(detail["daily"]) + 1
    text_fields = {
        "date": "date", "weekday": "weekday", "sunrise": "sunrise",
        "sunset": "sunset", "origin": "data_origin",
    }
    number_fields = {
        "temperatureMax": f"temperature_max_{u}",
        "temperatureMin": f"temperature_min_{u}",
        "temperatureMean": f"temperature_mean_{u}",
        "feelsLikeMax": f"feels_like_max_{u}",
        "feelsLikeMin": f"feels_like_min_{u}",
        "precipitationSum": "precipitation_sum_mm",
        "rainSum": "rain_sum_mm",
        "snowfallSum": "snowfall_sum_cm",
        "precipitationHours": "precipitation_hours",
        "windSpeedMax": "wind_speed_max_kmh",
        "windGustsMax": "wind_gusts_max_kmh",
        "daylightHours": "daylight_hours",
    }
    for exported, original in zip(table[1:], detail["daily"], strict=True):
        daily = dict(zip(table[0], exported, strict=True))
        for key, column in text_fields.items():
            assert daily[column] == (original[key] or ""), key
        for key, column in number_fields.items():
            checked_number(daily[column], original[key])
        assert daily["condition"] == original["condition"]["label"]
        assert daily["provisional"] == str(original["provisional"]).lower()
        assert daily["data_source"].startswith("Open-Meteo")
        for coordinate in ("latitude", "longitude"):
            checked_number(daily[coordinate], detail["location"][coordinate])
    print(f"PASS all daily fields across {len(detail['daily'])} rows")

    preamble = dict(report_table[:separator])
    stats = detail["stats"]
    for field, key in [("Minimum temperature", "min"), ("Maximum temperature", "max")]:
        recorded = stats["temperature"][key]
        displayed = preamble[field]
        if recorded is None:
            assert displayed == ""
        else:
            checked_number(displayed.split()[0], recorded["value"])
            assert displayed.endswith(f"({recorded['date']})")
    for field, original in [
        ("Average temperature", stats["temperature"]["mean"]),
        ("Total precipitation", stats["precipitation"]["total"]),
        ("Rainy days", stats["precipitation"]["rainyDays"]),
    ]:
        displayed = preamble[field]
        checked_number(displayed.split()[0] if displayed else "", original)
    assert "AI summary" in preamble and preamble["AI summary"] == ""
    print("PASS report minimum, maximum, mean, precipitation and rainy-day count")

    assert not json_body.startswith(b"\xef\xbb\xbf") and json_body.endswith(b"\n")
    report = json.loads(json_body)
    assert report["schemaVersion"] == 1 and report["aiSummary"] is None
    assert report["daily"] == detail["daily"]
    assert report["stats"] == stats
    assert report["units"] == detail["units"] and report["unit"] == detail["unit"]
    assert report["summary"] == detail["summary"]
    assert report["record"] == {key: detail[key] for key in ("id", "notes", "createdAt", "updatedAt", "fetchedAt")}
    print("PASS JSON daily records, full statistics, units, summary and record metadata")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("id")
    parser.add_argument("--base-url", default="http://localhost:4000")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        compare(args.base_url, args.id, args.output)
    except (AssertionError, ValueError, OSError) as error:
        raise SystemExit(f"FAIL {error}") from error
