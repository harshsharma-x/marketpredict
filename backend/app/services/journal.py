from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone

from app.core.config import ALERTS_PATH, JOURNAL_PATH


def _read(path) -> list[dict]:
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text())
    except json.JSONDecodeError:
        return []


def _write(path, payload: list[dict]) -> None:
    path.write_text(json.dumps(payload, indent=2))


def list_journal_entries() -> list[dict]:
    return _read(JOURNAL_PATH)


def create_journal_entry(payload: dict) -> dict:
    entries = _read(JOURNAL_PATH)
    entry = {
        "id": str(uuid.uuid4()),
        "created_at": datetime.now(timezone.utc).isoformat(),
        **payload,
    }
    entries.insert(0, entry)
    _write(JOURNAL_PATH, entries[:100])
    return entry


def list_alerts() -> list[dict]:
    return _read(ALERTS_PATH)


def persist_alerts(alerts: list[dict]) -> list[dict]:
    stored = _read(ALERTS_PATH)
    deduped = []
    seen = set()
    for item in alerts + stored:
        key = (item["symbol"], item["signal"], item["timestamp"])
        if key not in seen:
            deduped.append(item)
            seen.add(key)
    _write(ALERTS_PATH, deduped[:80])
    return deduped[:20]

