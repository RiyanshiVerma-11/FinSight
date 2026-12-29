from fastapi import APIRouter, UploadFile, File, Form, HTTPException
import pandas as pd
import io
import json
import hashlib
import logging
import asyncio
from concurrent.futures import ThreadPoolExecutor

import state
from routers.v1.datasets import _detect_domain, _prepare_data_df, _process_dataframe

logger = logging.getLogger(__name__)

router = APIRouter()

# Reuse a dedicated thread pool for CPU-heavy ML analysis during uploads.
_ml_executor = ThreadPoolExecutor(max_workers=4)

_DOMAIN_LABELS = {
    "upi": "UPI & Payment Logs",
    "tax": "Tax / Form 26AS Records",
    "retail": "Retail Transactional Data",
    "bank_churn": "Banking Customer Accounts",
    "generic": "Customer Activity Logs",
}


def _read_uploaded_df(filename: str, contents: bytes) -> pd.DataFrame:
    if filename.endswith('.csv'):
        for enc in ['utf-8-sig', 'utf-8', 'ISO-8859-1']:
            try:
                return pd.read_csv(io.BytesIO(contents), encoding=enc, sep=None, engine='python')
            except Exception:
                continue
        raise HTTPException(status_code=400, detail="Could not read CSV with any encoding.")
    try:
        return pd.read_excel(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read file: {str(e)}")


@router.post("/preview-upload")
async def preview_uploaded_data(file: UploadFile = File(...)):
    """Lightweight pre-analysis check returning domain, schema mapping, quality, and sample rows."""
    filename = file.filename or ""
    if not filename.endswith(('.csv', '.xlsx')):
        raise HTTPException(status_code=400, detail="Only CSV or XLSX files are supported.")

    contents = await file.read()
    raw_df = _read_uploaded_df(filename, contents)
    domain = _detect_domain(raw_df)
    prepared = _prepare_data_df(raw_df)
    profile = prepared.attrs.get('dataset_profile', {})
    required = ['user_id', 'timestamp', 'amount']
    missing_required = [c for c in required if c not in prepared.columns]
    duplicate_rows = int(raw_df.duplicated().sum())
    # If summary-style (one row per ID), check duplicate IDs
    uid_col = 'user_id' if 'user_id' in prepared.columns else None
    duplicate_ids = 0
    if uid_col and prepared.attrs.get('dataset_profile', {}).get('row_count', 0) == int(prepared[uid_col].nunique()):
        duplicate_ids = int(prepared[uid_col].duplicated().sum())

    return {
        "filename": filename,
        "domain": domain,
        "domain_label": _DOMAIN_LABELS.get(domain, "Customer Activity Logs"),
        "missing_required": missing_required,
        "duplicate_rows": duplicate_rows,
        "duplicate_ids": duplicate_ids,
        "available_columns": profile.get("preview_columns", []),
        "canonical_mapping": profile.get("canonical_mapping", {}),
        "dataset_profile": profile,
    }


@router.post("/analyze")
async def analyze_data(
    file: UploadFile = File(...),
    column_mapping: str | None = Form(None),
    domain_override: str | None = Form(None),
):
    filename = file.filename or ""
    if not filename.endswith(('.csv', '.xlsx')):
        raise HTTPException(status_code=400, detail="Only CSV or XLSX files are supported.")

    parsed_mapping = None
    if column_mapping and column_mapping.strip():
        try:
            raw_map = json.loads(column_mapping)
            if not isinstance(raw_map, dict):
                raise ValueError("column_mapping must be a JSON object")
            parsed_mapping = raw_map
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid column_mapping format: {str(e)}")

    clean_domain = None
    if domain_override and domain_override.strip().lower() not in ("", "auto"):
        clean_domain = domain_override.strip().lower()

    contents = await file.read()
    df = _read_uploaded_df(filename, contents)
    logger.info(f"Upload '{file.filename}' shape={df.shape}, raw columns: {list(df.columns)}")
    domain = clean_domain or _detect_domain(df)
    logger.info(f"Upload '{file.filename}' effective domain: {domain.upper()}")
    sig_payload = json.dumps(
        {
            "map": parsed_mapping or {},
            "domain": clean_domain or domain,
        },
        sort_keys=True,
    )
    upload_hash = hashlib.sha256(contents + sig_payload.encode("utf-8")).hexdigest()[:12]
    cache_key = f"upload_{filename}_{upload_hash}"

    with state._cache_lock:
        if cache_key in state._results_cache and cache_key in state._engine_cache:
            _ = state._engine_cache[cache_key]
            cached = state._results_cache[cache_key]
            state.set_active_key(cache_key)
            state._engine_cache["upload"] = state._engine_cache[cache_key]
            logger.info(f"⚡ Upload cache hit for '{filename}' ({upload_hash})")
            return cached

    df = _prepare_data_df(df, custom_mapping=parsed_mapping, domain_override=clean_domain)
    logger.info(f"Upload '{file.filename}' after prep columns: {sorted(list(df.columns))}")
    
    required = ['user_id', 'timestamp', 'amount']
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise HTTPException(
            status_code=400, 
            detail=f"Missing required data columns: {missing}. Found: {list(df.columns)}. "
                   f"Detected domain: {domain}. "
                   "Please ensure your file has Customer ID, Date, and Amount/Price columns."
        )
    
    try:
        loop = asyncio.get_running_loop()
        result = await loop.run_in_executor(
            _ml_executor, _process_dataframe, df, cache_key, True
        )
        with state._cache_lock:
            state._results_cache[cache_key] = result
            state._engine_cache["upload"] = state._engine_cache.get(cache_key, {})
        state.set_active_key(cache_key)
        return result
    except Exception as e:
        logger.error(f"Analysis failed for uploaded file '{file.filename}': {e}")
        import traceback
        traceback.print_exc()
        detail = str(e)
        if "MemoryError" in detail:
            detail = "The dataset is too large for the server's RAM. Please try uploading a smaller CSV file."
        raise HTTPException(status_code=500, detail=f"Analytics engine failed: {detail}")

