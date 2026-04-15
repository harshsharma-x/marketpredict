from __future__ import annotations


def answer_question(question: str, analysis: dict) -> dict:
    setup = analysis["trade_setup"]
    structure = analysis["structure"]
    latest_event = structure["internal_state"]["last_event"]
    lower_q = question.lower()

    if "valid" in lower_q or "smc setup" in lower_q:
        verdict = (
            f"{setup['signal']} with {setup['confidence']}% confidence."
            if setup["signal"] != "WAIT"
            else "Not yet a valid high-conviction SMC setup."
        )
        reasoning = setup["rationale"]
    elif "risk" in lower_q or "stop" in lower_q:
        verdict = f"Current risk profile is {setup['risk_level']} with {setup['risk_reward']}R projected reward."
        reasoning = [
            f"Entry {setup['entry']}, stop {setup['stop_loss']}, target {setup['take_profit']}.",
            "Institutional confirmation is stronger when the next retest respects the active order block.",
        ]
    else:
        event_text = (
            f"Latest structural shift: {latest_event['type']} {latest_event['direction']}."
            if latest_event
            else "No recent BOS/CHOCH expansion yet."
        )
        verdict = f"{analysis['ml_prediction']['direction']} bias, {structure['trend']} structure."
        reasoning = [event_text, *setup["rationale"][:2]]

    return {
        "question": question,
        "verdict": verdict,
        "reasoning": reasoning,
        "next_action": (
            "Watch for a mitigation into the active zone before executing."
            if setup["signal"] != "WAIT"
            else "Stay patient and wait for price to return to liquidity or print a fresh displacement."
        ),
    }

