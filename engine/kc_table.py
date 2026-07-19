from typing import Dict
import logging

logger = logging.getLogger(__name__)

CROP_KC = {
    # Vegetables
    "tomato":        {"initial": 0.60, "mid": 1.15, "late": 0.80},
    "potato":        {"initial": 0.50, "mid": 1.15, "late": 0.75},
    "onion_dry":     {"initial": 0.70, "mid": 1.05, "late": 0.75},
    "onion_green":   {"initial": 0.70, "mid": 1.00, "late": 1.00},
    "pepper_fresh":  {"initial": 0.60, "mid": 1.05, "late": 0.90},
    "cucumber":      {"initial": 0.60, "mid": 1.00, "late": 0.75},
    "lettuce":       {"initial": 0.70, "mid": 1.00, "late": 0.95},
    "cabbage":       {"initial": 0.70, "mid": 1.05, "late": 0.95},

    # Grains & Fiber
    "maize_grain":   {"initial": 0.30, "mid": 1.20, "late": 0.60},
    "maize_sweet":   {"initial": 0.30, "mid": 1.15, "late": 1.05},
    "wheat":         {"initial": 0.30, "mid": 1.15, "late": 0.40},
    "rice":          {"initial": 1.05, "mid": 1.20, "late": 0.90},
    "barley":        {"initial": 0.30, "mid": 1.15, "late": 0.25},
    "cotton":        {"initial": 0.35, "mid": 1.15, "late": 0.60},

    # Legumes & Oil crops
    "soybean":       {"initial": 0.40, "mid": 1.15, "late": 0.50},
    "beans_dry":     {"initial": 0.40, "mid": 1.15, "late": 0.35},
    "sunflower":     {"initial": 0.35, "mid": 1.15, "late": 0.35},
}


def get_kc(crop: str, growth_stage: str) -> float:
    crop = crop.lower().strip()
    growth_stage = growth_stage.lower().strip()

    if crop not in CROP_KC:
        logger.warning("Unknown crop '%s'. Returning default Kc = 1.0.", crop)
        return 1.0

    if growth_stage not in CROP_KC[crop]:
        logger.warning(
            "Unknown growth stage '%s' for crop '%s'. Returning mid-stage Kc.",
            growth_stage,
            crop,
        )
        return CROP_KC[crop]["mid"]

    return CROP_KC[crop][growth_stage]