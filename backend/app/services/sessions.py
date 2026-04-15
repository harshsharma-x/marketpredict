from __future__ import annotations

import pandas as pd


def label_sessions(df: pd.DataFrame) -> pd.DataFrame:
    frame = df.copy()
    hours = frame["timestamp"].dt.hour
    frame["session"] = "asia"
    frame.loc[(hours >= 7) & (hours < 11), "session"] = "london"
    frame.loc[(hours >= 13) & (hours < 17), "session"] = "newyork"
    frame.loc[(hours >= 17) & (hours < 21), "session"] = "power_hour"
    frame["kill_zone"] = ((hours >= 7) & (hours < 10)) | ((hours >= 13) & (hours < 16))
    return frame


def summarize_sessions(df: pd.DataFrame, selected_sessions: list[str]) -> dict:
    latest = df.iloc[-1]
    active_session = latest["session"]
    selected = selected_sessions or ["london", "newyork"]
    session_focus = active_session in selected or "all" in selected
    return {
        "active_session": active_session,
        "kill_zone": bool(latest["kill_zone"]),
        "session_focus": session_focus,
        "selected_sessions": selected,
        "institutional_window": active_session in {"london", "newyork"},
    }

