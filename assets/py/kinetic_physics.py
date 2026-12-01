"""KINETIC physics engine -- runs in-browser via Pyodide.

Every number that appears in the UI is produced by these functions.
JavaScript only draws what these return.

Assumptions used in the visual demos:
- Work simulation treats the block as having WORK_MASS kg (used only for display velocity).
- Inclined-plane acceleration does NOT depend on mass; only on angle and mu.
- Projectile has no air resistance and starts/lands at the same vertical level.
"""
from __future__ import annotations
import json
import math

G = 9.8
WORK_MASS = 5.0


def radians(deg: float) -> float:
    return deg * math.pi / 180.0


# =========================================================
# Simulation 1 -- Work
# =========================================================
def work_frame(state: dict, F: float, S: float, theta_deg: float) -> dict:
    """One frame of the Work demo.  Returns updated state + display info."""
    cos_t = math.cos(radians(theta_deg))
    Fh = F * cos_t
    W = F * S * cos_t

    done = False
    speed = abs(Fh) / WORK_MASS if abs(Fh) > 1e-9 else 0.0
    x = min(state.get("x", 0.0) + speed * 0.016, S) if speed > 0 else state.get("x", 0.0)
    if x >= S:
        x = S
        done = True

    return {
        "x": round(x, 2),
        "v": round(speed, 2),
        "done": done,
        "W": round(W, 1),
        "Fh": round(Fh, 2),
        "formula_text": f"W = {int(F)} x {int(S)} x cos{int(theta_deg)}",
        "answer_text": f"{round(abs(W), 1)} J",
        "msg": "" if Fh <= 1e-6 and theta_deg != 90 else (
            "Horizontal force শূন্য, block নড়ছে না" if abs(Fh) < 1e-6 else ""
        ),
    }


# =========================================================
# Simulation 2 -- Inclined Plane
# =========================================================
def incline_accel(theta_deg: float, mu: float) -> float:
    th = radians(theta_deg)
    return G * (math.sin(th) - mu * math.cos(th))


def incline_frame(state: dict, theta_deg: float, mu: float, dt: float = 0.016) -> dict:
    a = incline_accel(theta_deg, mu)
    moving = a > 1e-6
    v = state.get("v", 0.0)
    s = state.get("s", 0.0)
    done = False

    if moving and not done:
        v += a * dt
        s += v * dt
        if s >= 10.0:
            s = 10.0
            done = True

    msg = ""
    if not moving:
        msg = "Friction বেশি, block নড়ে না"
    elif done:
        msg = "Block ramp-এর নিচে পৌঁছেছে"

    return {
        "s": round(s, 2),
        "v": round(v, 2),
        "a": round(a, 2),
        "done": done,
        "msg": msg,
        "calc": f"a = 9.8 x (sin{int(theta_deg)} - {mu} x cos{int(theta_deg)}) = {round(a, 2)}",
    }


# =========================================================
# Simulation 3 -- Projectile
# =========================================================
def projectile_state(t: float, v: float, theta_deg: float) -> dict:
    th = radians(theta_deg)
    vx = v * math.cos(th)
    vy0 = v * math.sin(th)
    R = v * v * math.sin(2 * th) / G
    H = vy0 * vy0 / (2 * G)
    T = 2 * vy0 / G
    tc = min(max(t, 0.0), T)
    x = vx * tc
    y = max(vy0 * tc - 0.5 * G * tc * tc, 0.0)
    return {
        "x": round(x, 2),
        "y": round(y, 2),
        "t": round(tc, 2),
        "R": round(R, 2),
        "H": round(H, 2),
        "done": tc >= T,
        "calc": f"R = {int(v)}² x sin(2 x {int(theta_deg)}) / 9.8 = {round(R, 2)} m",
        "range_text": f"Range R = {round(R, 2)} m",
        "height_text": f"Max Height = {round(H, 2)} m",
    }


# Public entry points called from JavaScript
def simulate_work(params: dict) -> dict:
    st = params.get("state", {"x": 0.0, "v": 0.0, "done": False})
    return work_frame(st, float(params["F"]), float(params["S"]), float(params["theta"]))


def simulate_incline(params: dict) -> dict:
    st = params.get("state", {"s": 0.0, "v": 0.0, "done": False})
    return incline_frame(st, float(params["theta"]), float(params["mu"]))


def simulate_projectile(params: dict) -> dict:
    t = float(params.get("t", 0.0))
    return projectile_state(t, float(params["v"]), float(params["theta"]))
