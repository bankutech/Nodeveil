"""Deterministic generator for Nodeveil Lane S synthetic replay fixtures.

All records are authored fictional metadata for offline replay testing and
demonstration. No real devices, IP addresses, campus names, or payloads.
"""

from __future__ import annotations

import csv
import json
import math
import random
from datetime import UTC, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIXTURES_DIR = ROOT / "fixtures"

GENERATOR_VERSION = "1.0.0"

DEVICES = [
    {"id": "dev-01", "label": "Device 01", "group": "sensors", "role": "env_sensor", "anchorX": 14, "anchorY": 24},
    {"id": "dev-02", "label": "Device 02", "group": "sensors", "role": "env_sensor", "anchorX": 14, "anchorY": 52},
    {"id": "dev-03", "label": "Device 03", "group": "sensors", "role": "power_meter", "anchorX": 14, "anchorY": 78},
    {"id": "dev-04", "label": "Device 04", "group": "controllers", "role": "hvac_node", "anchorX": 38, "anchorY": 26},
    {"id": "dev-05", "label": "Device 05", "group": "controllers", "role": "lighting_hub", "anchorX": 38, "anchorY": 54},
    {"id": "dev-06", "label": "Device 06", "group": "controllers", "role": "access_reader", "anchorX": 38, "anchorY": 80},
    {"id": "dev-07", "label": "Device 07", "group": "edge_nodes", "role": "camera_bridge", "anchorX": 64, "anchorY": 32},
    {"id": "dev-08", "label": "Device 08", "group": "edge_nodes", "role": "display_panel", "anchorX": 64, "anchorY": 64},
    {"id": "dev-09", "label": "Device 09", "group": "gateways", "role": "local_relay", "anchorX": 86, "anchorY": 30},
    {"id": "dev-10", "label": "Device 10", "group": "gateways", "role": "time_sync", "anchorX": 86, "anchorY": 56},
    {"id": "dev-11", "label": "Device 11", "group": "gateways", "role": "log_spool", "anchorX": 86, "anchorY": 80},
]

PROTOCOLS = ["tcp", "udp", "icmp"]
STATES = ["SF", "S0", "REJ", "RSTO"]
SERVICES = ["mqtt", "ntp", "dns", "tls", "other"]


def _base_time() -> datetime:
    return datetime(2027, 1, 1, 0, 0, 0, tzinfo=UTC)


def _make_event(
    idx: int,
    t_offset_s: int,
    orig: str,
    resp: str,
    protocol: str,
    service: str,
    duration: float | None,
    orig_bytes: int | None,
    resp_bytes: int | None,
    orig_packets: int | None,
    resp_packets: int | None,
    state: str | None,
    include_time: bool = True,
    tag: str = "routine",
) -> dict:
    ts = (_base_time() + timedelta(seconds=t_offset_s)).isoformat().replace("+00:00", "Z") if include_time else None
    return {
        "recordId": f"syn-{idx:04d}",
        "rowIndex": idx,
        "eventTimeUtc": ts,
        "offsetSeconds": t_offset_s,
        "originAlias": orig,
        "responderAlias": resp,
        "protocol": protocol,
        "serviceCategory": service,
        "durationSeconds": None if duration is None else round(duration, 3),
        "origBytes": orig_bytes,
        "respBytes": resp_bytes,
        "origPackets": orig_packets,
        "respPackets": resp_packets,
        "connectionState": state,
        "syntheticLabel": tag,
    }


def build_routine() -> dict:
    rng = random.Random(202701)
    events = []
    idx = 0
    for window in range(36):
        base_s = window * 600
        for _ in range(7):
            dev = rng.choice(DEVICES[:8])
            gw = rng.choice(DEVICES[8:])
            proto = rng.choices(PROTOCOLS, weights=[0.62, 0.34, 0.04])[0]
            svc = "ntp" if gw["id"] == "dev-10" else ("mqtt" if dev["group"] == "sensors" else rng.choice(["tls", "dns", "mqtt"]))
            dur = round(max(0.05, rng.gauss(0.85, 0.32)), 3)
            ob = max(64, int(rng.gauss(420, 120)))
            rb = max(64, int(rng.gauss(680, 190)))
            op = max(1, int(rng.gauss(6, 2)))
            rp = max(1, int(rng.gauss(8, 2)))
            t_s = base_s + rng.randint(5, 585)
            events.append(_make_event(idx, t_s, dev["id"], gw["id"], proto, svc, dur, ob, rb, op, rp, "SF"))
            idx += 1
    events.sort(key=lambda e: (e["offsetSeconds"], e["recordId"]))
    for i, e in enumerate(events):
        e["rowIndex"] = i
        e["recordId"] = f"rtn-{i:04d}"
    return {
        "fixtureId": "campus_routine",
        "title": "Campus routine baseline",
        "summary": "Calm periodic telemetry across eleven fictional devices with no unusual connection bursts.",
        "lane": "synthetic",
        "seed": 202701,
        "generatorVersion": GENERATOR_VERSION,
        "hasTimestamps": True,
        "durationSeconds": 21600,
        "devices": DEVICES,
        "expectedFindingsCount": 0,
        "limitations": [
            "Authored synthetic metadata only; not real network traffic.",
            "Absence of flagged deviations does not mean a network is safe.",
        ],
        "events": events,
    }


def build_deviation() -> dict:
    rng = random.Random(202707)
    events = []
    idx = 0
    for window in range(36):
        base_s = window * 600
        for _ in range(6):
            dev = rng.choice(DEVICES[:8])
            gw = rng.choice(DEVICES[8:])
            proto = rng.choices(PROTOCOLS, weights=[0.6, 0.36, 0.04])[0]
            svc = "ntp" if gw["id"] == "dev-10" else ("mqtt" if dev["group"] == "sensors" else rng.choice(["tls", "dns", "mqtt"]))
            dur = round(max(0.05, rng.gauss(0.9, 0.28)), 3)
            ob = max(64, int(rng.gauss(410, 110)))
            rb = max(64, int(rng.gauss(640, 175)))
            op = max(1, int(rng.gauss(6, 2)))
            rp = max(1, int(rng.gauss(7, 2)))
            t_s = base_s + rng.randint(5, 585)
            events.append(_make_event(idx, t_s, dev["id"], gw["id"], proto, svc, dur, ob, rb, op, rp, "SF"))
            idx += 1

        # Concentrated synthetic deviation on Device 07 around 03:00-03:40 (windows 18-21)
        if 18 <= window <= 21:
            burst = 14 if window == 19 else 9
            for b in range(burst):
                t_s = base_s + 120 + int(b * (320 / burst))
                dur = round(max(2.5, rng.gauss(8.4, 1.6)), 3)
                ob = int(rng.gauss(4800, 750))
                rb = int(rng.gauss(1400, 320))
                op = int(rng.gauss(44, 7))
                rp = int(rng.gauss(16, 4))
                gw_id = "dev-09" if b % 3 != 0 else "dev-11"
                state = "SF" if b % 4 != 0 else "S0"
                events.append(
                    _make_event(idx, t_s, "dev-07", gw_id, "tcp", "tls", dur, ob, rb, op, rp, state, tag="synthetic_deviation")
                )
                idx += 1

        # Mild secondary timing shift on Device 04 at window 26 (requires review / alternative explanation)
        if window == 26:
            for b in range(6):
                t_s = base_s + 60 + b * 45
                events.append(
                    _make_event(
                        idx,
                        t_s,
                        "dev-04",
                        "dev-10",
                        "udp",
                        "ntp",
                        round(max(0.2, rng.gauss(1.9, 0.3)), 3),
                        int(rng.gauss(1250, 140)),
                        int(rng.gauss(980, 110)),
                        int(rng.gauss(14, 3)),
                        int(rng.gauss(12, 2)),
                        "SF",
                        tag="synthetic_timing_shift",
                    )
                )
                idx += 1

    events.sort(key=lambda e: (e["offsetSeconds"], e["recordId"]))
    for i, e in enumerate(events):
        e["rowIndex"] = i
        e["recordId"] = f"dev-{i:04d}"
    return {
        "fixtureId": "campus_deviation",
        "title": "Campus fixture with Device 07 deviation",
        "summary": "Routine baseline interrupted by an elevated outbound volume and timing deviation on Device 07 around 03:18 UTC.",
        "lane": "synthetic",
        "seed": 202707,
        "generatorVersion": GENERATOR_VERSION,
        "hasTimestamps": True,
        "durationSeconds": 21600,
        "devices": DEVICES,
        "expectedFindingsCount": 2,
        "limitations": [
            "Authored synthetic metadata only; not a real attack or compromise.",
            "Device 07 deviation models an unusual statistical pattern that warrants human review alongside benign alternatives.",
        ],
        "events": events,
    }


def build_sparse() -> dict:
    rng = random.Random(202713)
    events = []
    for i in range(96):
        dev = rng.choice(DEVICES[:6])
        gw = rng.choice(DEVICES[8:])
        missing_time = i % 3 == 0
        missing_dur = i % 4 == 0
        missing_bytes = i % 5 == 0
        t_s = i * 180
        dur = None if missing_dur else round(max(0.1, math.fabs(rng.gauss(1.1, 0.4))), 3)
        ob = None if missing_bytes else max(40, int(rng.gauss(320, 90)))
        rb = None if missing_bytes else max(40, int(rng.gauss(400, 110)))
        events.append(
            _make_event(
                i,
                t_s,
                dev["id"],
                gw["id"],
                "tcp" if i % 2 == 0 else "udp",
                "other",
                dur,
                ob,
                rb,
                None if missing_bytes else max(1, int(rng.gauss(4, 1))),
                None if missing_bytes else max(1, int(rng.gauss(4, 1))),
                None if i % 7 == 0 else "SF",
                include_time=not missing_time,
                tag="synthetic_sparse",
            )
        )
    return {
        "fixtureId": "campus_sparse",
        "title": "Sparse telemetry & missing-field case",
        "summary": "Incomplete metadata fixture demonstrating explicit unknown states and abstention when evidence coverage is insufficient.",
        "lane": "synthetic",
        "seed": 202713,
        "generatorVersion": GENERATOR_VERSION,
        "hasTimestamps": False,
        "durationSeconds": 17280,
        "devices": DEVICES[:6] + DEVICES[8:],
        "expectedFindingsCount": 1,
        "limitations": [
            "Missing fields remain explicitly unknown and are never silently coerced to zero.",
            "Insufficient timestamp coverage prevents reliable windowed anomaly scoring.",
        ],
        "events": events,
    }


def write_csv_samples(deviation_fixture: dict) -> None:
    cols = [
        "recordId",
        "eventTimeUtc",
        "originAlias",
        "responderAlias",
        "protocol",
        "serviceCategory",
        "durationSeconds",
        "origBytes",
        "respBytes",
        "origPackets",
        "respPackets",
        "connectionState",
    ]
    sample_path = FIXTURES_DIR / "normalized_sample.csv"
    with sample_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=cols)
        writer.writeheader()
        for ev in deviation_fixture["events"][:120]:
            writer.writerow({k: "" if ev.get(k) is None else ev.get(k) for k in cols})

    malformed_path = FIXTURES_DIR / "malformed_sample.csv"
    with malformed_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=cols)
        writer.writeheader()
        writer.writerow({
            "recordId": "bad-001",
            "eventTimeUtc": "2027-01-01T00:01:00Z",
            "originAlias": "dev-01",
            "responderAlias": "dev-09",
            "protocol": "invalid_proto",
            "serviceCategory": "mqtt",
            "durationSeconds": "NaN",
            "origBytes": "-50",
            "respBytes": "100",
            "origPackets": "3",
            "respPackets": "2",
            "connectionState": "SF",
        })
        writer.writerow({
            "recordId": "bad-002",
            "eventTimeUtc": "not-a-timestamp",
            "originAlias": "dev-02",
            "responderAlias": "dev-10",
            "protocol": "tcp",
            "serviceCategory": "ntp",
            "durationSeconds": "Infinity",
            "origBytes": "200",
            "respBytes": "250",
            "origPackets": "4",
            "respPackets": "4",
            "connectionState": "SF",
        })


def main() -> None:
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)
    routine = build_routine()
    deviation = build_deviation()
    sparse = build_sparse()
    for fx in (routine, deviation, sparse):
        out = FIXTURES_DIR / f"{fx['fixtureId']}.json"
        out.write_text(json.dumps(fx, indent=2), encoding="utf-8")
        print(f"Wrote {out.name}: {len(fx['events'])} events")
    write_csv_samples(deviation)
    print("Wrote normalized_sample.csv and malformed_sample.csv")


if __name__ == "__main__":
    main()
