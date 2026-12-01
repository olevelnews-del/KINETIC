"""
KINETIC Physics Reference — PYTHON ONLY
This file is the SOURCE OF TRUTH for all physics calculations.
JS (assets/js/sim.js) must match these formulas 100%.
Browser will NOT load this file. It exists for verification only.
"""
import math


def work(F, S, theta_deg):
    """W = F × S × cos(θ)"""
    return F * S * math.cos(math.radians(theta_deg))


def incline_accel(theta_deg, mu):
    """a = g(sinθ − μcosθ), g = 9.8 m/s²"""
    return 9.8 * (math.sin(math.radians(theta_deg)) - mu * math.cos(math.radians(theta_deg)))


def projectile_range(v, theta_deg):
    """R = v² sin(2θ) / g, g = 9.8 m/s²
    Maximum range at θ = 45°."""
    return v * v * math.sin(math.radians(2 * theta_deg)) / 9.8
