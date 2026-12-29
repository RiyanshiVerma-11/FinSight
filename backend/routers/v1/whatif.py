from fastapi import APIRouter, HTTPException, Query
import os
import logging

import state
from schemas import WhatIfRequest, ROIExplainRequest, WhatIfResponse, UserShapResponse
from services.llm_engine import generate_llm_hypotheses, generate_llm_interventions, generate_roi_explanation
from routers.v1.datasets import get_default_data, _ensure_dataset_engine

logger = logging.getLogger(__name__)

router = APIRouter()


async def _resolve_cache_entry(dataset: str | None = None):
    """Resolve the active or requested dataset engine cache deterministically."""
    if dataset:
        with state._cache_lock:
            if dataset in state._engine_cache and state._engine_cache[dataset]:
                return dataset, state._engine_cache[dataset]
        ensured = await _ensure_dataset_engine(dataset)
        if ensured is not None:
            with state._cache_lock:
                if dataset in state._engine_cache and state._engine_cache[dataset]:
                    return dataset, state._engine_cache[dataset]

    if not state._engine_cache:
        await get_default_data()

    with state._cache_lock:
        if not state._engine_cache:
            return None, None
        active_key = state.get_active_key()
        if active_key and active_key in state._engine_cache and state._engine_cache[active_key]:
            return active_key, state._engine_cache[active_key]
        # Prefer UPI over random last-warmed dataset when active_key wasn't set
        keys = [k for k, v in state._engine_cache.items() if v]
        if not keys:
            return None, None
        keys.sort(key=lambda x: 0 if 'upi' in str(x).lower() else 1)
        return keys[0], state._engine_cache[keys[0]]


def _extract_mapped_drivers(eng, cache_entry):
    """Return human-readable sorted churn drivers matching dashboard labels."""
    importances = eng.get_feature_importances()
    feature_cols = eng._feature_columns or [f.lower().replace(' ', '_') for f in (eng._feature_names or ['Recency', 'Frequency', 'Monetary'])]
    shap_data = cache_entry.get('shap_data') or []
    if len(importances) == len(feature_cols) and len(feature_cols) > 0:
        raw_pairs = sorted(zip(feature_cols, importances), key=lambda x: x[1], reverse=True)
        return eng._map_to_fintech_drivers(raw_pairs, shap_data)
    return [
        {'feature': sd.get('feature', 'Behavioral'), 'importance': float(sd.get('importance', 0)), 'direction': sd.get('direction', 'unknown')}
        for sd in shap_data
    ]


@router.get("/user-shap/{user_id}", response_model=UserShapResponse)
async def get_user_shap(user_id: str, dataset: str | None = Query(default=None)):
    key, cache = await _resolve_cache_entry(dataset)
    if not cache:
        logger.warning("⚠️ Engine cache is empty (likely due to restart).")
        raise HTTPException(status_code=503, detail="Server warming up. Please try again in a moment.")

    result = cache['engine'].compute_user_shap(user_id, cache['rfm_df'])
    if result:
        return result

    with state._cache_lock:
        other_items = [(k, c) for k, c in state._engine_cache.items() if k != key and c]
    for _, other_cache in other_items:
        result = other_cache['engine'].compute_user_shap(user_id, other_cache['rfm_df'])
        if result:
            return result
    raise HTTPException(status_code=404, detail=f"User '{user_id}' not found. Please ensure the dataset is fully loaded.")


@router.post("/whatif", response_model=WhatIfResponse)
async def whatif_simulation(req: WhatIfRequest):
    _, cache = await _resolve_cache_entry(req.dataset_key)
    if not cache:
        raise HTTPException(status_code=400, detail="No data loaded yet. Load data first.")

    eng = cache['engine']
    rfm_df = cache['rfm_df']

    result = eng.simulate_whatif(rfm_df, req.segment, req.feature, req.delta_pct)
    if 'error' in result:
        raise HTTPException(status_code=400, detail=result['error'])
    return result


@router.get("/llm-hypotheses")
async def get_hypotheses(dataset: str | None = Query(default=None)):
    _, cache = await _resolve_cache_entry(dataset)
    if not cache:
        raise HTTPException(status_code=503, detail="No data loaded yet. Please load a dataset first.")

    eng = cache['engine']
    rfm_df = cache['rfm_df']
    segment_stats = eng.get_segment_churn(rfm_df)
    drivers = _extract_mapped_drivers(eng, cache)
    shap_data = cache.get('shap_data') or []

    hypotheses = await generate_llm_hypotheses(segment_stats, drivers, shap_data)
    return {"hypotheses": hypotheses, "source": "llm" if os.environ.get('GROQ_API_KEY') else "rule_based"}


@router.post("/explain-roi")
async def explain_roi(req: ROIExplainRequest):
    explanation = await generate_roi_explanation(req.model_dump())
    return {"explanation": explanation}


@router.get("/interventions")
async def get_interventions(dataset: str | None = Query(default=None)):
    _, cache = await _resolve_cache_entry(dataset)
    if not cache:
        raise HTTPException(status_code=400, detail="No data loaded yet.")

    eng = cache['engine']
    rfm_df = cache['rfm_df']
    segment_stats = eng.get_segment_churn(rfm_df)
    drivers = _extract_mapped_drivers(eng, cache)

    interventions = await generate_llm_interventions(segment_stats, drivers)
    return {"interventions": interventions, "source": "llm" if os.environ.get('GROQ_API_KEY') else "rule_based"}
