from fastapi import APIRouter, HTTPException, Query
import pandas as pd
import os
import asyncio
import logging
import time
import numpy as np
import difflib
import re
from concurrent.futures import ThreadPoolExecutor

from services.analytics import AnalyticsEngine
from services.data_generator import set_user_pool
import state

logger = logging.getLogger(__name__)

router = APIRouter()

# Thread pool for offloading CPU-heavy ML work (model tuning, training, SHAP)
# so the async event loop stays responsive for other requests and WebSockets.
_ml_executor = ThreadPoolExecutor(max_workers=4)

# ──────────────────────────────────────
#  Domain-aware Mapping Engines
# ──────────────────────────────────────

def _fuzzy_match(target: str, candidates: list, threshold: float = 0.8) -> str | None:
    t_norm = target.lower().replace(' ', '').replace('_', '')
    best_match = None
    best_score = 0
    for cand in candidates:
        c_norm = cand.lower().replace(' ', '').replace('_', '')
        if t_norm == c_norm:
            return cand
        score = difflib.SequenceMatcher(None, t_norm, c_norm).ratio()
        if score > best_score:
            best_score = score
            best_match = cand
        if len(t_norm) > 3 and (t_norm in c_norm or c_norm in t_norm):
            if best_score < 0.9:
                best_score = 0.9
                best_match = cand
    return best_match if best_score >= threshold else None

_DOMAIN_SIGNATURES = {
    "upi": {
        'txnid', 'txn_id', 'sendervpa', 'sender_vpa', 'receivervpa', 'receiver_vpa',
        'rrn', 'upiid', 'upi_id', 'vpa', 'responsecode', 'response_code',
        'payername', 'payer_name', 'payeename', 'payee_name', 'senderupiid',
        'payervpa', 'payer_vpa', 'payeevpa', 'payee_vpa', 'payeruserid',
        'payer_user_id', 'mcc', 'failurereason', 'failure_reason',
    },
    "tax": {
        'pan', 'fy', 'incomehead', 'income_head', 'tdsamountinr', 'tds_amount_inr',
        'deductortan', 'deductor_tan', 'section', 'grossamount', 'gross_amount',
        'dateofcredit', 'date_of_credit', 'taxableincome', 'taxable_income',
        'grossamountinr', 'gross_amount_inr', 'deductorname', 'deductor_name',
    },
    "bank_churn": {
        'exited', 'creditscore', 'credit_score', 'estimatedsalary', 'estimated_salary',
        'numofproducts', 'num_of_products', 'hascrcard', 'has_cr_card',
        'isactivemember', 'is_active_member', 'tenure', 'balance', 'churnflag',
        'churn_flag', 'churn', 'churned', 'attrition',
    },
    "retail": {
        'invoice', 'invoiceno', 'invoice_no', 'stockcode', 'stock_code',
        'invoicedate', 'invoice_date', 'customerid', 'customer_id',
        'unitprice', 'unit_price', 'quantity',
    },
}

_DATE_TOKENS = {'date', 'time', 'ts', 'dob', 'timestamp'}
_CURRENCY_TOKENS = {
    'amount', 'price', 'spend', 'salary', 'income', 'tds',
    'balance', 'revenue', 'inr', 'usd', 'cost', 'ltv',
}
_CURRENCY_NON_AMOUNT_TOKENS = {'rate', 'pct', 'ratio', 'count', 'score', 'diversity'}
_ID_TOKENS = {'id', 'pan', 'tan', 'vpa', 'rrn', 'mcc', 'code'}
_KNOWN_COMPACT_IDS = {
    'userid', 'customerid', 'clientid', 'accountid', 'txnid',
    'orderid', 'memberid', 'payerid', 'payeeid', 'stockcode',
    'pincode', 'zipcode', 'deductortan', 'sendervpa', 'receivervpa',
    'payervpa', 'payeevpa', 'upiid', 'payeruserid',
}


def _detect_domain(df: pd.DataFrame) -> str:
    cols_raw = [f"{c}".lower().strip() for c in df.columns]
    cols_norm = [c.replace('_', '').replace(' ', '') for c in cols_raw]
    all_sigs = set(cols_norm) | set(cols_raw)

    for domain_name in ("upi", "tax", "bank_churn", "retail"):
        if sum(1 for s in _DOMAIN_SIGNATURES[domain_name] if s in all_sigs) >= 2:
            return domain_name

    return "generic"


def _tokenize_col_name(col_name: str) -> set[str]:
    parts = re.findall(r'[A-Z]+(?=[A-Z][a-z]|\d|\b)|[A-Z]?[a-z]+|\d+', str(col_name))
    return {p.lower() for p in parts if p}


def _series_looks_numeric(series: pd.Series) -> bool:
    if pd.api.types.is_bool_dtype(series):
        return False
    if pd.api.types.is_numeric_dtype(series):
        return True
    sample = series.dropna()
    if sample.empty:
        return False
    sample_str = sample.astype(str).str.strip().head(50)
    cleaned = sample_str.str.replace(r'[₹$€£¥,\s]', '', regex=True)
    numeric = pd.to_numeric(cleaned, errors='coerce')
    return float(numeric.notna().mean()) >= 0.8


def _infer_friendly_dtype(col_name: str, series: pd.Series) -> str:
    if pd.api.types.is_bool_dtype(series):
        return 'Flag'
    if pd.api.types.is_datetime64_any_dtype(series):
        return 'Date'

    name = str(col_name).lower()
    tokens = _tokenize_col_name(col_name)
    compact = re.sub(r'[^a-z0-9]', '', name)
    is_numeric = _series_looks_numeric(series)

    if (
        tokens & _DATE_TOKENS
        or ('created' in tokens and 'at' in tokens)
        or compact.endswith(('date', 'time'))
        or compact.startswith('date')
        or 'createdat' in compact
        or 'timestamp' in compact
    ):
        return 'Date'

    if (
        is_numeric
        and not (tokens & _CURRENCY_NON_AMOUNT_TOKENS)
        and (
            tokens & _CURRENCY_TOKENS
            or any(k in compact for k in ('amount', 'price', 'spend', 'salary', 'income', 'balance', 'revenue', 'ltv'))
        )
    ):
        return 'Currency'

    if tokens & _ID_TOKENS or compact in _KNOWN_COMPACT_IDS:
        return 'ID'

    if is_numeric:
        return 'Number'
    return 'Text'


def _build_raw_profile(raw_df: pd.DataFrame) -> dict:
    row_count = int(len(raw_df))
    col_names = [str(c) for c in raw_df.columns]
    total_cells = max(row_count * max(len(col_names), 1), 1)
    null_cells = int(raw_df.isna().sum().sum())
    clean_pct = round(max(0.0, 100.0 - (null_cells / total_cells) * 100.0), 1)

    columns_health = []
    for c in raw_df.columns:
        miss_pct = round(float(raw_df[c].isna().mean() * 100.0), 1) if row_count > 0 else 0.0
        columns_health.append({
            "name": str(c),
            "data_type": _infer_friendly_dtype(str(c), raw_df[c]),
            "missing_pct": miss_pct,
        })

    preview_rows = []
    for _, row in raw_df.head(8).iterrows():
        item = {}
        for c in raw_df.columns:
            val = row[c]
            if pd.isna(val):
                item[str(c)] = ""
            elif isinstance(val, (pd.Timestamp,)):
                item[str(c)] = val.strftime("%Y-%m-%d %H:%M")
            elif isinstance(val, (np.integer,)):
                item[str(c)] = int(val)
            elif isinstance(val, (np.floating,)):
                item[str(c)] = round(float(val), 2)
            else:
                item[str(c)] = str(val)
        preview_rows.append(item)

    return {
        "row_count": row_count,
        "column_count": len(col_names),
        "clean_pct": clean_pct,
        "preview_columns": col_names,
        "preview_rows": preview_rows,
        "columns_health": columns_health,
    }


def _enrich_dataset_profile(profile: dict, prepared_df: pd.DataFrame) -> dict:
    attrs = getattr(prepared_df, 'attrs', {}) or {}
    col_map = getattr(prepared_df, '_column_mapping', attrs.get('column_mapping', {})) or {}
    clean_map = {str(k): str(v) for k, v in col_map.items()}
    derived_usage = attrs.get('derived_column_usage', {}) or {}
    domain = str(
        attrs.get('domain')
        or (prepared_df['domain'].iloc[0] if 'domain' in prepared_df.columns and len(prepared_df) > 0 else 'generic')
    ).lower()
    domain_sigs = _DOMAIN_SIGNATURES.get(domain, set())
    leakage_cols = {c.lower() for c in AnalyticsEngine.LEAKAGE_COLUMNS}

    for col_info in profile.get("columns_health", []):
        col_name = col_info["name"]
        mapped_target = clean_map.get(col_name, None)
        col_info["mapped_to"] = mapped_target
        derived_info = derived_usage.get(col_name)
        is_domain_sig = (col_name.lower() in domain_sigs) or (normalize_col(col_name) in domain_sigs)

        if mapped_target:
            col_info["usage_kind"] = "mapped"
            if mapped_target == "tds_amount" and "tds_rate" in prepared_df.columns:
                col_info["derived_feature"] = "tds_rate"
            elif derived_info:
                col_info["derived_feature"] = derived_info.get("derived_feature")
        elif derived_info:
            col_info["usage_kind"] = "derived"
            col_info["derived_feature"] = derived_info.get("derived_feature")
            col_info["usage_label"] = derived_info.get("usage_label")
        elif (
            col_name in prepared_df.columns
            and pd.api.types.is_numeric_dtype(prepared_df[col_name])
            and col_name.lower() not in leakage_cols
            and not col_name.endswith(('_raw', '_extra'))
        ):
            col_info["usage_kind"] = "numeric_feature"
            col_info["usage_label"] = "Direct ML Feature"
        elif col_name.lower() in leakage_cols or col_info.get("data_type") == "ID":
            col_info["usage_kind"] = "identifier"
            col_info["usage_label"] = "Domain ID · Excluded from ML" if is_domain_sig else "ID · Excluded from ML"
        else:
            col_info["usage_kind"] = "metadata"
            col_info["usage_label"] = "Domain detection only" if is_domain_sig else "Metadata · Not modeled"

    unique_users = int(prepared_df['user_id'].nunique()) if 'user_id' in prepared_df.columns else 0
    date_range = None
    if 'timestamp' in prepared_df.columns:
        ts = pd.to_datetime(prepared_df['timestamp'], errors='coerce').dropna()
        if not ts.empty:
            t_min, t_max = ts.min(), ts.max()
            days = max(1, int((t_max - t_min).days))
            months = max(1, round(days / 30.4))
            start_lbl = t_min.strftime("%b %Y")
            end_lbl = t_max.strftime("%b %Y")
            span_text = f"{months} mo" if months == 1 else f"{months} mos"
            label = f"{start_lbl} – {end_lbl} ({span_text})" if start_lbl != end_lbl else f"{start_lbl} ({days} days)"
            date_range = {"start": start_lbl, "end": end_lbl, "days": days, "label": label}

    profile["unique_users"] = unique_users
    profile["date_range"] = date_range
    profile["column_mapping"] = clean_map
    profile["canonical_mapping"] = {target: src for src, target in clean_map.items()}
    return profile


_VALID_DOMAINS = {"upi", "tax", "retail", "bank_churn", "generic"}


def _prepare_data_df(
    df: pd.DataFrame,
    custom_mapping: dict | None = None,
    domain_override: str | None = None,
) -> pd.DataFrame:
    raw_profile = _build_raw_profile(df)
    clean_domain = (domain_override or "").strip().lower()
    if clean_domain in _VALID_DOMAINS:
        domain = clean_domain
        logger.info(f"🔧 Domain overridden by user: {domain.upper()}")
    else:
        domain = _detect_domain(df)
        logger.info(f"🔍 Domain detected: {domain.upper()}")

    cleaned_override = {
        str(k): (str(v) if v is not None else "")
        for k, v in (custom_mapping or {}).items()
    } or None

    if domain == "upi":
        prepared = _prepare_upi_df(df, custom_mapping=cleaned_override)
    elif domain == "tax":
        prepared = _prepare_tax_df(df, custom_mapping=cleaned_override)
    elif domain == "bank_churn":
        prepared = _prepare_bank_churn_df(df, custom_mapping=cleaned_override)
    elif domain == "retail":
        prepared = _prepare_retail_df(df, custom_mapping=cleaned_override)
    else:
        prepared = _prepare_generic_df(df, custom_mapping=cleaned_override)
    prepared.attrs['dataset_profile'] = _enrich_dataset_profile(raw_profile, prepared)
    return prepared

def normalize_col(c: str) -> str:
    return c.lower().strip().replace(' ', '').replace('_', '').replace('-', '')

# ──────────────────────────────────────
#  Domain-Specific Mapping Dictionaries
# ──────────────────────────────────────

UPI_MAPPING = {
    'user_id': ['payer_user_id', 'user_id', 'sender_vpa', 'vpa', 'upi_id', 'customer_id', 'payer_vpa'],
    'timestamp': ['ts', 'txn_date', 'timestamp', 'txn_time', 'date', 'created_at', 'time_stamp'],
    'amount': ['amount_inr', 'amount', 'txn_amount', 'transaction_amount', 'value'],
    'description': ['payee_name', 'receiver_name', 'merchant', 'description', 'txn_type', 'remarks'],
    'status': ['status', 'response_code', 'result', 'txn_status', 'transaction_status']
}

TAX_MAPPING = {
    'user_id': ['user_id', 'pan', 'tan', 'customer_id'],
    'timestamp': ['date_of_credit', 'date_of_payment', 'timestamp', 'date', 'credit_date', 'payment_date'],
    'amount': ['gross_amount_inr', 'gross_amount', 'amount', 'income', 'taxable_income'],
    'description': ['deductor_name', 'income_head', 'description', 'section'],
    'tds_amount': ['tds_amount_inr', 'tds_amount', 'tds'],
}

BANK_CHURN_MAPPING = {
    'user_id': ['customerid', 'customer_id', 'user_id', 'id'],
    'target_churn': ['exited', 'churn', 'churned', 'churn_flag', 'is_churn', 'attrition'],
    'credit_score': ['creditscore', 'credit_score'],
    'estimated_salary': ['estimatedsalary', 'estimated_salary'],
    'is_active': ['isactivemember', 'is_active_member'],
    'has_cr_card': ['hascrcard', 'has_cr_card'],
    'age': ['age'],
    'geography': ['geography'],
    'gender': ['gender'],
    'tenure_months': ['tenure', 'tenure_months'],
    'frequency': ['numofproducts', 'num_of_products', 'products', 'total_transactions'],
    'monetary': ['balance', 'monetary', 'amount']
}

RETAIL_MAPPING = {
    'user_id': ['userid', 'customerid', 'clientid', 'customer_id'],
    'timestamp': ['InvoiceDate', 'Date', 'timestamp', 'time', 'Order Date', 'date', 'Invoice Date'],
    'amount': ['Price', 'Total', 'Amount', 'revenue', 'sum', 'amount', 'Total Price', 'TotalPrice'],
    'unit_price': ['Price', 'UnitPrice', 'Unit Price', 'price', 'unit_price', 'rate'],
    'quantity': ['Quantity', 'Qty', 'quantity', 'count', 'units'],
    'description': ['Description', 'description', 'Product', 'product', 'ProductDescription']
}

GENERIC_MAPPING = {
    'user_id': ['userid', 'customerid', 'clientid', 'id', 'user', 'uid', 'account_number', 'member_id', 'customer_id', 'payer_user_id', 'UID', 'Account', 'VPA', 'UPI ID', 'PAN', 'Payer Name', 'Payer', 'PayerUser_ID', 'sender_vpa', 'upi_id'],
    'timestamp': ['InvoiceDate', 'Date', 'timestamp', 'time', 'Order Date', 'date', 'Invoice Date', 'date_of_credit', 'ts', 'txn_date', 'CreatedAt', 'Date of Payment', 'Payment Date', 'Transaction Date', 'CreditDate', 'date_of_payment', 'txn_time', 'time_stamp'],
    'amount': ['Price', 'Total', 'Amount', 'revenue', 'sum', 'amount', 'Total Price', 'TotalPrice', 'gross_amount_inr', 'amount_inr', 'TransactionAmount', 'Transaction Amount', 'TDS Amount', 'Credit', 'Debit', 'payment_amount', 'net_amount', 'gross_amount', 'txn_amount', 'transaction_amount', 'deposit', 'withdrawal', 'value'],
    'monetary': ['balance', 'amount', 'total_spend', 'revenue', 'monetary', 'value', 'transaction_value', 'spend', 'wallet_balance', 'gross_amount_inr', 'amount_inr', 'net_worth', 'wallet', 'funds', 'capital', 'current_balance'],
    'unit_price': ['Price', 'UnitPrice', 'Unit Price', 'price', 'unit_price', 'rate'],
    'quantity': ['Quantity', 'Qty', 'quantity', 'count', 'units'],
    'frequency': ['frequency', 'orders', 'numofproducts', 'products_number', 'transaction_count', 'purchase_count', 'order_count', 'txn_count', 'NumOfProducts'],
    'tenure_months': ['tenure', 'account_age', 'membership_duration', 'months_active', 'customer_since', 'Tenure'],
    'target_churn': ['exited', 'churn', 'churned', 'is_churn', 'left', 'attrition', 'churn_flag', 'target_churn', 'Exited', 'is_churned'],
    'is_active': ['isactivemember', 'active', 'is_active', 'active_member', 'engagement_flag', 'IsActiveMember'],
    'credit_score': ['creditscore', 'credit_rating', 'score', 'credit_worthiness', 'CreditScore', 'cibil_score'],
    'monetary_velocity': ['estimated_salary', 'income', 'daily_spend', 'velocity', 'EstimatedSalary', 'annual_income'],
    'description': ['Description', 'description', 'Product', 'product', 'ProductDescription', 'payee_name', 'merchant', 'receiver_name', 'txn_type', 'remarks']
}

def _map_domain_columns(
    df: pd.DataFrame,
    mapping_dict: dict,
    custom_mapping: dict | None = None,
) -> pd.DataFrame:
    df = df.copy()
    current_cols = list(df.columns)
    found_mapping = {}
    used_raw_cols = set()
    explicit_targets = set()
    skip_description = False

    # Priority 0: Explicit user column overrides ({target_field: source_column})
    if custom_mapping:
        for target, raw_col in custom_mapping.items():
            explicit_targets.add(target)
            if not raw_col:
                if target == 'description':
                    skip_description = True
                continue
            if raw_col in current_cols and raw_col not in used_raw_cols:
                found_mapping[raw_col] = target
                used_raw_cols.add(raw_col)

    col_norm_map = {normalize_col(c): c for c in current_cols}
    
    # Priority 1: Core fields (user_id, timestamp, amount)
    core_fields = ['user_id', 'timestamp', 'amount']
    for target in core_fields:
        if target in explicit_targets:
            continue
        if target in mapping_dict:
            candidates = mapping_dict[target]
            matched = False
            for cand in [target] + candidates:
                cand_norm = normalize_col(cand)
                if cand_norm in col_norm_map:
                    raw_col = col_norm_map[cand_norm]
                    if raw_col not in used_raw_cols:
                        found_mapping[raw_col] = target
                        used_raw_cols.add(raw_col)
                        matched = True
                        break
            if not matched:
                for cand in [target] + candidates:
                    match = _fuzzy_match(cand, [c for c in current_cols if c not in used_raw_cols], threshold=0.95)
                    if match:
                        found_mapping[match] = target
                        used_raw_cols.add(match)
                        break
                        
    # Priority 2: Other fields
    for target, candidates in mapping_dict.items():
        if target in core_fields or target in explicit_targets:
            continue
        matched = False
        for cand in candidates:
            cand_norm = normalize_col(cand)
            if cand_norm in col_norm_map:
                raw_col = col_norm_map[cand_norm]
                if raw_col not in used_raw_cols:
                    found_mapping[raw_col] = target
                    used_raw_cols.add(raw_col)
                    matched = True
                    break
        if not matched:
            for cand in candidates:
                available_cols = [c for c in current_cols if c not in used_raw_cols]
                match = _fuzzy_match(cand, available_cols, threshold=0.9)
                if match:
                    # Conflict detection: check if another available column also
                    # fuzzy-matches this candidate with a similar score. If so,
                    # the match is ambiguous and we skip it to prevent wrong mapping.
                    cand_norm = cand.lower().replace(' ', '').replace('_', '')
                    scores = []
                    for ac in available_cols:
                        ac_norm = ac.lower().replace(' ', '').replace('_', '')
                        s = difflib.SequenceMatcher(None, cand_norm, ac_norm).ratio()
                        scores.append((ac, s))
                    scores.sort(key=lambda x: x[1], reverse=True)
                    # If top-2 scores are within 0.05 of each other, it's ambiguous
                    if len(scores) >= 2 and (scores[0][1] - scores[1][1]) < 0.05:
                        import logging
                        logging.getLogger(__name__).warning(
                            f"Fuzzy match conflict for '{cand}' → '{target}': "
                            f"'{scores[0][0]}' ({scores[0][1]:.2f}) vs '{scores[1][0]}' ({scores[1][1]:.2f}). "
                            f"Skipping ambiguous match."
                        )
                        continue  # Skip this ambiguous mapping
                    found_mapping[match] = target
                    used_raw_cols.add(match)
                    break
                    
    # Rename columns based on mapping
    df = df.rename(columns={k: v for k, v in found_mapping.items() if k != v})
    # Store column mapping in attrs and custom property
    df.attrs['column_mapping'] = found_mapping
    df._column_mapping = found_mapping
    df._skip_description = skip_description
    return df

def _clean_and_post_process_df(df: pd.DataFrame, domain: str) -> pd.DataFrame:
    # 1. Standardize types and fill NaNs for numeric targets
    numeric_targets = ['monetary', 'unit_price', 'quantity', 'frequency', 'tenure_months', 'is_active', 'credit_score', 'monetary_velocity', 'estimated_salary']
    for target in numeric_targets:
        if target in df.columns:
            df[target] = pd.to_numeric(df[target], errors='coerce').fillna(0)
            
    # 2. Align monetary and amount
    if 'monetary' in df.columns and 'amount' not in df.columns:
        df['transaction_amount'] = df['monetary']
        df['amount'] = df['monetary'].copy()
    elif 'amount' in df.columns and 'monetary' not in df.columns:
        df['monetary'] = df['amount'].copy()
        
    # 3. Align user_id and customer_id
    if 'user_id' in df.columns and 'customer_id' not in df.columns:
        df['customer_id'] = df['user_id'].copy()
    elif 'customer_id' in df.columns and 'user_id' not in df.columns:
        df['user_id'] = df['customer_id'].copy()
        
    # 4. Standardize target_churn
    if 'target_churn' in df.columns:
        if df['target_churn'].dtype == object or df['target_churn'].dtype == bool:
            pos_labels = ['yes', 'true', '1', 'exited', 'churned', 'churn', 'left', 'attrition', '1.0']
            df['target_churn'] = df['target_churn'].astype(str).str.lower().str.strip().isin(pos_labels).astype(int)
        else:
            df['target_churn'] = pd.to_numeric(df['target_churn'], errors='coerce').fillna(0).astype(int)
            
    # 5. Fallback description mapping (strictly avoided for bank_churn)
    if domain != 'bank_churn' and 'description' not in df.columns and not getattr(df, '_skip_description', False):
        desc_cols = ['Description', 'description', 'Product', 'product', 'ProductDescription', 'payee_name', 'merchant', 'receiver_name']
        for c in desc_cols:
            if c in df.columns and c != 'description':
                df = df.rename(columns={c: 'description'})
                break
                
    # 6. Deduplicate columns
    df = df.loc[:, ~df.columns.duplicated()]
    
    # 7. Clean user_id
    if 'user_id' in df.columns:
        df['user_id'] = df['user_id'].astype(str).str.strip()
        df = df[df['user_id'].str.len() > 0]
        df = df[~df['user_id'].isin(['0', 'nan', 'None', 'null'])]
        
    # 8. Standardize timestamp
    if 'timestamp' in df.columns:
        try:
            df['timestamp'] = pd.to_datetime(df['timestamp'], errors='coerce')
            if df['timestamp'].isna().mean() > 0.5:
                numeric_ts = pd.to_numeric(df['timestamp'], errors='coerce')
                if not numeric_ts.isna().all():
                    max_val = numeric_ts.max()
                    unit = 'ms' if max_val > 1e11 else 's'
                    df['timestamp'] = pd.to_datetime(numeric_ts, unit=unit, errors='coerce')
        except Exception as e:
            logger.warning(f"Datetime conversion fallback: {e}")
            df['timestamp'] = pd.to_datetime(df['timestamp'], errors='coerce')
        if df['timestamp'].notna().any():
            df = df.dropna(subset=['timestamp'])
        else:
            df = df.drop(columns=['timestamp'])
            
    # 9. Handle unit_price / quantity fallback for amount
    if 'amount' not in df.columns and 'unit_price' in df.columns and 'quantity' in df.columns:
        df['unit_price'] = pd.to_numeric(df['unit_price'], errors='coerce').fillna(0)
        df['quantity'] = pd.to_numeric(df['quantity'], errors='coerce').fillna(0)
        df['amount'] = df['unit_price'] * df['quantity']
    elif 'amount' in df.columns:
        df['amount'] = pd.to_numeric(df['amount'], errors='coerce').fillna(0)
        
    # 10. Summary expansion logic
    _is_summary_data = ('timestamp' not in df.columns and 'tenure_months' in df.columns) or ('_is_summary' in df.columns and bool(df['_is_summary'].any()))
    if _is_summary_data and not ('_is_summary' in df.columns and bool(df['_is_summary'].any())):
        saved_attrs = dict(getattr(df, 'attrs', {}) or {})
        saved_col_map = getattr(df, '_column_mapping', None)
        saved_skip_desc = getattr(df, '_skip_description', False)
        now = pd.Timestamp('2024-05-10')
        raw_tenure = pd.to_numeric(df['tenure_months'], errors='coerce').fillna(1)
        actual_months = (raw_tenure * 12).clip(lower=6) if raw_tenure.max() <= 25 else raw_tenure.clip(lower=6)
        df['tenure_months'] = actual_months
        if 'amount' not in df.columns:
            balance = pd.to_numeric(df.get('monetary', pd.Series(dtype=float)), errors='coerce').fillna(0)
            salary = pd.to_numeric(df.get('monetary_velocity', pd.Series(dtype=float)), errors='coerce').fillna(0)
            df['amount'] = balance.where(balance > 0, salary / 12).clip(lower=100)
        freq_col = df.get('frequency', pd.Series([1]*len(df), index=df.index))
        freq_vals = pd.to_numeric(freq_col, errors='coerce').fillna(1).clip(lower=1, upper=10).astype(int)
        
        expanded_rows = []
        for idx, row in df.iterrows():
            n_txns = freq_vals.get(idx, 1)
            tenure_days = max(int(actual_months.get(idx, 6) * 30), 30)
            for t in range(n_txns):
                new_row = row.copy()
                offset = int(tenure_days * (t + 1) / (n_txns + 1))
                new_row['timestamp'] = now - pd.Timedelta(days=offset)
                new_row['amount'] = float(row['amount']) / max(n_txns, 1)
                expanded_rows.append(new_row)
        df = pd.DataFrame(expanded_rows)
        df['timestamp'] = pd.to_datetime(df['timestamp'], errors='coerce')
        df['amount'] = pd.to_numeric(df['amount'], errors='coerce').fillna(100)
        df['_is_summary'] = True
        df.attrs.update(saved_attrs)
        if saved_col_map is not None:
            df._column_mapping = saved_col_map
        df._skip_description = saved_skip_desc
        
    # 11. Invoice Cancellation filter
    if 'Invoice' in df.columns:
        df = df[~df['Invoice'].astype(str).str.startswith('C', na=False)]
        
    # 12. Non-positive amount filtering
    if 'amount' in df.columns and not _is_summary_data:
        df = df[df['amount'] > 0]
        
    # 13. Drop rows missing key fields
    required = ['user_id', 'timestamp', 'amount']
    df = df.dropna(subset=[c for c in required if c in df.columns])
    
    # 14. Row limit sampling
    if len(df) > state.MAX_ROWS:
        unique_users = df['user_id'].unique()
        keep_ratio = state.MAX_ROWS / len(df)
        num_users_to_keep = max(state.MIN_USERS_TO_KEEP, int(len(unique_users) * keep_ratio))
        rng = np.random.default_rng(seed=42)
        keep_users = rng.choice(unique_users, num_users_to_keep, replace=False)
        df = df[df['user_id'].isin(keep_users)]
        
    # 15. Final monetary alignment
    if 'amount' in df.columns and 'monetary' not in df.columns:
        df['monetary'] = df['amount'].copy()
        
    return df

def _prepare_upi_df(df: pd.DataFrame, custom_mapping: dict | None = None) -> pd.DataFrame:
    df = _map_domain_columns(df, UPI_MAPPING, custom_mapping=custom_mapping)
    if 'status' in df.columns:
        df['is_failure'] = df['status'].astype(str).str.upper().isin(['FAILURE', 'FAILED', 'ERR', '0']).astype(int)
    df['domain'] = 'upi'
    return _clean_and_post_process_df(df, 'upi')

def _prepare_tax_df(df: pd.DataFrame, custom_mapping: dict | None = None) -> pd.DataFrame:
    col_norm_map = {normalize_col(c): c for c in df.columns}
    derived_usage = {}
    
    # Identify user_id column first (custom override takes priority)
    user_col = None
    override_uid = (custom_mapping or {}).get('user_id')
    if override_uid and override_uid in df.columns:
        user_col = override_uid
    else:
        for cand in ['user_id', 'pan', 'tan', 'customer_id']:
            cand_norm = normalize_col(cand)
            if cand_norm in col_norm_map:
                user_col = col_norm_map[cand_norm]
                break

    # Calculate tax diversity/count features using the original user column name BEFORE renaming/merging
    if user_col:
        ih_col = col_norm_map.get(normalize_col('income_head'))
        if ih_col and ih_col in df.columns:
            income_diversity = df.groupby(user_col)[ih_col].nunique().rename('income_diversity')
            df = df.merge(income_diversity, on=user_col, how='left')
            derived_usage[ih_col] = {
                "usage_kind": "derived",
                "derived_feature": "income_diversity",
                "usage_label": "Income Source Diversity",
            }
            
        sec_col = col_norm_map.get(normalize_col('section'))
        if sec_col and sec_col in df.columns:
            section_count = df.groupby(user_col)[sec_col].nunique().rename('section_count')
            df = df.merge(section_count, on=user_col, how='left')
            derived_usage[sec_col] = {
                "usage_kind": "derived",
                "derived_feature": "section_count",
                "usage_label": "TDS Section Coverage",
            }
            
        q_col = col_norm_map.get(normalize_col('quarter'))
        if q_col and q_col in df.columns:
            quarter_activity = df.groupby(user_col)[q_col].nunique().rename('quarters_active')
            df = df.merge(quarter_activity, on=user_col, how='left')
            derived_usage[q_col] = {
                "usage_kind": "derived",
                "derived_feature": "quarters_active",
                "usage_label": "Active Quarters",
            }

    df = _map_domain_columns(df, TAX_MAPPING, custom_mapping=custom_mapping)
    
    # Calculate TDS rate using the normalized tds_amount and amount columns
    if 'tds_amount' in df.columns:
        df['tds_amount'] = pd.to_numeric(df['tds_amount'], errors='coerce').fillna(0)
        if 'amount' in df.columns:
            df['tds_rate'] = df['tds_amount'] / (pd.to_numeric(df['amount'], errors='coerce').fillna(1).clip(lower=1))
    else:
        tds_col = col_norm_map.get(normalize_col('tds_amount_inr'))
        if tds_col and tds_col in df.columns:
            df['tds_amount'] = pd.to_numeric(df[tds_col], errors='coerce').fillna(0)
            if tds_col != 'tds_amount':
                df = df.drop(columns=[tds_col])
            if 'amount' in df.columns:
                df['tds_rate'] = df['tds_amount'] / (pd.to_numeric(df['amount'], errors='coerce').fillna(1).clip(lower=1))
            
    df['domain'] = 'tax'
    df.attrs['derived_column_usage'] = derived_usage
    df.attrs['domain'] = 'tax'
    return _clean_and_post_process_df(df, 'tax')

def _prepare_bank_churn_df(df: pd.DataFrame, custom_mapping: dict | None = None) -> pd.DataFrame:
    col_norm_map = {normalize_col(c): c for c in df.columns}

    # Check on raw columns BEFORE fuzzy BANK_CHURN_MAPPING runs (otherwise fuzzy match on
    # 'total_transactions' -> 'frequency' can accidentally consume short date columns like 'ts').
    raw_ts_col = (custom_mapping or {}).get('timestamp') if (custom_mapping or {}).get('timestamp') in df.columns else None
    if not raw_ts_col:
        for ts_cand in ('ts', 'timestamp', 'txn_date', 'transaction_date', 'date_of_credit', 'date', 'invoicedate'):
            cand_match = col_norm_map.get(normalize_col(ts_cand))
            if cand_match and cand_match in df.columns:
                raw_ts_col = cand_match
                break

    raw_uid_col = (custom_mapping or {}).get('user_id') if (custom_mapping or {}).get('user_id') in df.columns else None
    if not raw_uid_col:
        for uid_cand in ('customer_id', 'user_id', 'payer_user_id', 'id', 'account_number'):
            cand_match = col_norm_map.get(normalize_col(uid_cand))
            if cand_match and cand_match in df.columns:
                raw_uid_col = cand_match
                break

    has_real_timestamps = False
    if raw_ts_col:
        parsed_ts = pd.to_datetime(df[raw_ts_col], errors='coerce')
        if parsed_ts.notna().mean() >= 0.5 and parsed_ts.nunique() > 1:
            has_real_timestamps = True

    unique_users = int(df[raw_uid_col].nunique()) if raw_uid_col else len(df)
    has_summary_churn_col = any(
        normalize_col(c) in {'exited', 'churn', 'churned', 'churnflag', 'ischurn', 'attrition', 'targetchurn'}
        for c in df.columns
    )
    is_prelabeled_summary = has_summary_churn_col and unique_users >= len(df)

    if has_real_timestamps and not is_prelabeled_summary and len(df) > unique_users:
        tx_mapping = {
            'user_id': BANK_CHURN_MAPPING['user_id'] + UPI_MAPPING['user_id'],
            'timestamp': ['ts', 'timestamp', 'txn_date', 'transaction_date', 'date_of_credit', 'date', 'created_at'],
            'amount': ['amount_inr', 'amount', 'txn_amount', 'transaction_amount', 'gross_amount_inr', 'balance', 'value'],
            'description': ['merchant_category', 'merchant', 'payee_name', 'description', 'txn_type', 'product'],
            'status': ['status', 'response_code', 'result', 'txn_status', 'transaction_status'],
        }
        df = _map_domain_columns(df, tx_mapping, custom_mapping=custom_mapping)
        if 'status' in df.columns:
            df['is_failure'] = df['status'].astype(str).str.upper().isin(['FAILURE', 'FAILED', 'ERR', '0']).astype(int)
        df['_is_summary'] = False
        df['domain'] = 'bank_churn'
        result = _clean_and_post_process_df(df, 'bank_churn')
        result['_is_summary'] = False
        return result

    # 1. Summary Bank Churn dataset mapping
    df = _map_domain_columns(df, BANK_CHURN_MAPPING, custom_mapping=custom_mapping)

    # Convert tenure (years) to months if raw max is low (<= 25)
    if 'tenure_months' in df.columns:
        raw_tenure = pd.to_numeric(df['tenure_months'], errors='coerce').fillna(6.0).astype(float)
        if raw_tenure.max() <= 25:
            df['tenure_months'] = raw_tenure * 12.0
        else:
            df['tenure_months'] = raw_tenure
    
    # 2. Standardize types and fill NaNs for key numeric columns
    for col in ['credit_score', 'estimated_salary', 'is_active', 'has_cr_card', 'age']:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce').fillna(0)
            
    # 3. Compute recency & timestamp
    now = pd.Timestamp('2024-05-10')
    date_col = None
    for cand in ['latest_transaction_date', 'latest_transaction', 'last_transaction_date', 'transaction_date']:
        cand_norm = normalize_col(cand)
        if cand_norm in col_norm_map:
            date_col = col_norm_map[cand_norm]
            break
            
    if date_col:
        df['Latest_Transaction_Date'] = pd.to_datetime(df[date_col], errors='coerce')
        max_date = df['Latest_Transaction_Date'].max()
        if pd.isnull(max_date):
            max_date = now
        df['recency'] = (max_date - df['Latest_Transaction_Date']).dt.days.fillna(30.0).astype(float)
        df['timestamp'] = df['Latest_Transaction_Date'].fillna(now)
    else:
        # Fallback to tenure * 30 or default 180
        if 'tenure_months' in df.columns:
            tenure_val = pd.to_numeric(df['tenure_months'], errors='coerce').fillna(72.0).astype(float)
            df['recency'] = tenure_val * 30.0
        else:
            df['recency'] = 180.0
        df['timestamp'] = now - pd.to_timedelta(df['recency'], unit='D')
        
    # 4. Compute frequency
    if 'frequency' in df.columns:
        df['frequency'] = pd.to_numeric(df['frequency'], errors='coerce').fillna(1.0).astype(float)
    else:
        df['frequency'] = 2.0
        
    # 5. Compute monetary & amount
    if 'monetary' in df.columns:
        df['monetary'] = pd.to_numeric(df['monetary'], errors='coerce').fillna(100.0).astype(float)
    elif 'amount' in df.columns:
        df['monetary'] = pd.to_numeric(df['amount'], errors='coerce').fillna(100.0).astype(float)
    else:
        df['monetary'] = 500.0
    df['amount'] = df['monetary']
    
    # 6. Compute tenure & tenure_months
    if 'tenure_months' in df.columns:
        df['tenure'] = pd.to_numeric(df['tenure_months'], errors='coerce').fillna(72.0).astype(float)
        df['tenure_months'] = df['tenure']
    else:
        df['tenure'] = 72.0
        df['tenure_months'] = 72.0
        
    df['_is_summary'] = True
    df['domain'] = 'bank_churn'
    
    result = _clean_and_post_process_df(df, 'bank_churn')
    result['_is_summary'] = True
    result['tenure'] = result.get('tenure_months', 72.0)
    return result

def _prepare_retail_df(df: pd.DataFrame, custom_mapping: dict | None = None) -> pd.DataFrame:
    df = _map_domain_columns(df, RETAIL_MAPPING, custom_mapping=custom_mapping)
    df['domain'] = 'retail'
    return _clean_and_post_process_df(df, 'retail')

def _prepare_generic_df(df: pd.DataFrame, custom_mapping: dict | None = None) -> pd.DataFrame:
    df = _map_domain_columns(df, GENERIC_MAPPING, custom_mapping=custom_mapping)
    df['domain'] = 'generic'
    return _clean_and_post_process_df(df, 'generic')

def _process_dataframe(df: pd.DataFrame, cache_key: str = "_default", fast_mode: bool | None = None) -> dict:
    eng = AnalyticsEngine()
    rfm_results, silhouette = eng.calculate_rfm(df)
    model_id = cache_key if cache_key != "_default" else None
    churn_results, drivers, metrics, shap_data = eng.predict_churn(
        df, rfm_results, model_id=model_id, fast_mode=fast_mode
    )
    lifecycle = eng.get_lifecycle_stages(df)
    segment_churn = eng.get_segment_churn(churn_results)
    product_mix = eng.analyze_product_mix(df, churn_results)
    
    try: cohort_data = eng.build_cohort_matrix(df)
    except Exception as e:
        logger.error(f"Cohort analysis error: {e}")
        cohort_data = []

    revenue_at_risk = eng.get_revenue_at_risk(churn_results)
    potential_recovery = eng.get_potential_recovery(churn_results, metrics)

    churn_results = churn_results.loc[:, ~churn_results.columns.duplicated()]
    lifecycle = lifecycle.loc[:, ~lifecycle.columns.duplicated()]
    overlap = [c for c in lifecycle.columns if c in churn_results.columns and c != 'user_id']
    if overlap: lifecycle = lifecycle.drop(columns=overlap)
    
    final_df = churn_results.merge(lifecycle, on='user_id', how='left')
    final_df = final_df.loc[:, ~final_df.columns.duplicated()]

    hypotheses = eng.generate_hypotheses(drivers, final_df, metrics)

    try: forecast_data = eng.compute_churn_forecast(final_df, cohort_data, metrics)
    except Exception as e:
        logger.error(f"Forecast computation error: {e}")
        forecast_data = []

    if 'segment' in final_df.columns:
        segment_series = final_df['segment']
        if isinstance(segment_series, pd.DataFrame): segment_series = segment_series.iloc[:, 0]
        segments_dict = segment_series.value_counts().to_dict()
    else: segments_dict = {}

    best_model = metrics.get('primary_model', 'Random Forest')

    column_mapping = getattr(df, '_column_mapping', getattr(df, 'attrs', {}).get('column_mapping', {}))
    clean_mapping = {str(k): str(v) for k, v in column_mapping.items()} if column_mapping else {}
    dataset_profile = getattr(df, 'attrs', {}).get('dataset_profile')

    summary = {
        "total_users": int(final_df['user_id'].nunique()),
        "avg_churn_risk": float((final_df['churn_probability'] * final_df['monetary']).sum() / max(final_df['monetary'].sum(), 1)),
        "baseline_churn_rate": float(final_df['churn_probability'].mean()),
        "data_health": eng._calculate_data_health(df),
        "is_summary_data": bool('_is_summary' in df.columns and df['_is_summary'].any()),
        "column_mapping": clean_mapping,
        "dataset_profile": dataset_profile,
        "segments": segments_dict,
        "lifecycle_stages": final_df['lifecycle'].value_counts().to_dict(),
        "top_drivers": drivers,
        "hypotheses": hypotheses,
        "metrics": {
        "silhouette_score": float(silhouette),
            # ── Calibrated Risk Thresholds ──
            # The model's optimal_threshold is tuned on the test split for F1/balanced accuracy.
            # For population-level UI segmentation we anchor to the actual baseline churn rate
            # so that "High Risk" and "Critical" thresholds are meaningful percentiles.
            #   High Risk    = above 1.5× baseline (top ~25% of risky users)
            #   Critical     = above 2.0× baseline (top ~10%)
            # When baseline > 35% we fall back to raw optimal_threshold.
            "total_high_risk_users": len(final_df[final_df['churn_probability'] >= float(final_df['churn_probability'].quantile(0.75))]),
            "onboarding_risk_users": len(final_df[
                (final_df['lifecycle'] == 'New') &
                (final_df['churn_probability'] >= float(final_df['churn_probability'].quantile(0.75)))
            ]),
            "critical_threshold_users": len(final_df[final_df['churn_probability'] >= float(final_df['churn_probability'].quantile(0.90))]),
            **metrics,
        },
        "shap_data": shap_data,
        "segment_churn": segment_churn,
        "product_mix": product_mix,
        "cohort_data": cohort_data,
        "revenue_at_risk": revenue_at_risk,
        "potential_recovery": potential_recovery,
        "forecast": forecast_data,
        "domain": eng._domain or "generic",
        "dataset_key": cache_key,
        "model_info": {
            "name": best_model,
            "n_estimators": getattr(eng._raw_model, 'n_estimators', 100),
            "features_used": eng._feature_names,
            "optimal_threshold": metrics.get('optimal_threshold', 0.5),
        },
    }

    new_users = final_df[final_df['lifecycle'] == 'New']
    other_users = final_df[final_df['lifecycle'] != 'New'].sort_values('churn_probability', ascending=False)
    combined_sample = pd.concat([new_users, other_users]).head(1000)
    user_data = combined_sample.to_dict(orient='records')

    with state._cache_lock:
        state._engine_cache[cache_key] = {'engine': eng, 'rfm_df': churn_results, 'shap_data': shap_data}

    try: set_user_pool(final_df['user_id'].tolist())
    except Exception as e: logger.warning(f"Could not update LiveTicker pool: {e}")

    return {"summary": summary, "users": user_data}

def _build_synthetic_demo_df(n_users: int = 500, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    base = pd.Timestamp("2024-01-01")
    rows = []
    for uid in range(1, n_users + 1):
        is_loyal = (uid % 5 != 0)
        n_tx = int(rng.integers(10, 40)) if is_loyal else int(rng.integers(2, 8))
        for _ in range(n_tx):
            days_ago = int(rng.integers(0, 90)) if is_loyal else int(rng.integers(90, 365))
            amount = round(rng.uniform(10, 5000), 2)
            rows.append({
                "user_id": str(uid),
                "timestamp": (base + pd.Timedelta(days=days_ago)).strftime("%Y-%m-%d"),
                "amount": amount,
                "description": rng.choice(["purchase", "transfer", "topup", "withdrawal"]),
            })
    df = pd.DataFrame(rows)
    return df.dropna(subset=["timestamp"])

def _read_file(path: str) -> pd.DataFrame:
    if path.endswith('.csv'):
        nrows = 200000 if state.IS_CLOUD else None
        for enc in ['utf-8-sig', 'utf-8', 'ISO-8859-1']:
            try: return pd.read_csv(path, encoding=enc, sep=None, engine='python', nrows=nrows)
            except Exception: continue
        raise ValueError(f"Could not read CSV '{path}' with any encoding.")
    elif path.endswith('.xlsx'): return pd.read_excel(path)
    raise ValueError(f"Unsupported format: {path}")

async def _analyze_all_live():
    if not os.path.exists(state.DATASET_DIR): raise HTTPException(status_code=404, detail="Datasets directory not found")
    files = [f for f in os.listdir(state.DATASET_DIR) if f.endswith(('.csv', '.xlsx'))]
    if not files: raise HTTPException(status_code=404, detail="No datasets found")
    all_dfs = []
    for f in files:
        df = _read_file(os.path.join(state.DATASET_DIR, f))
        df = _prepare_data_df(df)
        all_dfs.append(df)
    combined = pd.concat(all_dfs, ignore_index=True)
    dedupe_candidates = ['user_id', 'timestamp', 'amount']
    if 'Invoice' in combined.columns: dedupe_candidates.insert(0, 'Invoice')
    if 'StockCode' in combined.columns: dedupe_candidates.append('StockCode')
    existing_keys = [c for c in dedupe_candidates if c in combined.columns]
    if existing_keys: combined = combined.drop_duplicates(subset=existing_keys)
    result = await asyncio.get_running_loop().run_in_executor(
        _ml_executor, _process_dataframe, combined, "all"
    )
    state._results_cache["all"] = result
    state.set_active_key("all")
    return result

# ──────────────────────────────────────
#  Router Endpoints
# ──────────────────────────────────────

_DATASET_DESCRIPTIONS = {
    "upi_transactions.csv": "800 users · Daily UPI payment logs",
    "tax_form26as_style.csv": "Quarterly TDS & income credit records",
}


@router.get("/list-datasets")
async def list_datasets():
    if not os.path.exists(state.DATASET_DIR):
        os.makedirs(state.DATASET_DIR, exist_ok=True)
        return {"datasets": [], "dataset_details": []}
    files = sorted([f for f in os.listdir(state.DATASET_DIR) if f.endswith(('.csv', '.xlsx'))])
    details = []
    for f in files:
        desc = _DATASET_DESCRIPTIONS.get(f)
        if not desc:
            lower = f.lower()
            if 'upi' in lower:
                desc = "UPI payment transaction logs"
            elif 'tax' in lower or '26as' in lower:
                desc = "Quarterly TDS & income credit records"
            elif 'churn' in lower or 'bank' in lower:
                desc = "Customer banking & account activity"
            else:
                desc = "Customer transaction dataset"
        details.append({"name": f, "description": desc})
    return {"datasets": files, "dataset_details": details}

async def _ensure_dataset_engine(filename: str) -> dict | None:
    """Ensure both _results_cache and _engine_cache hold the requested local dataset."""
    with state._cache_lock:
        if filename in state._results_cache and filename in state._engine_cache:
            _ = state._engine_cache[filename]
            res = state._results_cache[filename]
            if isinstance(res, dict) and isinstance(res.get("summary"), dict):
                res["summary"]["dataset_key"] = filename
            state.set_active_key(filename)
            return res

    file_path = os.path.join(state.DATASET_DIR, filename)
    if not os.path.exists(file_path):
        return None

    df = _read_file(file_path)
    df = _prepare_data_df(df)
    required = ['user_id', 'timestamp', 'amount']
    if not all(c in df.columns for c in required):
        raise HTTPException(status_code=400, detail=f"Missing columns. Found: {list(df.columns)}")

    result = await asyncio.get_running_loop().run_in_executor(
        _ml_executor, _process_dataframe, df, filename
    )
    with state._cache_lock:
        state._results_cache[filename] = result
        state._processing_status[filename] = "ready"
        state.set_active_key(filename)
    return result

@router.get("/analyze-local")
async def analyze_local(filename: str = Query(...)):
    if filename == "all":
        return await _analyze_all_live()
    ensured = await _ensure_dataset_engine(filename)
    if ensured is not None:
        logger.info(f"⚡ Serving '{filename}' with synchronized ML engine cache")
        return ensured
    raise HTTPException(status_code=404, detail=f"Not found: {filename}")

@router.get("/demo-data")
async def get_default_data():
    files = []
    if os.path.exists(state.DATASET_DIR):
        files = [f for f in os.listdir(state.DATASET_DIR) if f.endswith(('.csv', '.xlsx'))]
        files.sort(key=lambda x: 0 if 'upi' in x.lower() else 1)

    if files:
        fname = files[0]
        with state._cache_lock:
            if fname in state._results_cache and fname in state._engine_cache:
                _ = state._engine_cache[fname]
                res = state._results_cache[fname]
                if isinstance(res, dict) and isinstance(res.get("summary"), dict):
                    res["summary"]["dataset_key"] = fname
                logger.info(f"⚡ Serving default dataset '{fname}' from cache")
                state.set_active_key(fname)
                return res

        if state._processing_status.get(fname) == "processing":
            for _ in range(2):
                with state._cache_lock:
                    if fname in state._results_cache and fname in state._engine_cache and state._processing_status.get(fname) == "ready":
                        res = state._results_cache[fname]
                        if isinstance(res, dict) and isinstance(res.get("summary"), dict):
                            res["summary"]["dataset_key"] = fname
                        state.set_active_key(fname)
                        return res
                await asyncio.sleep(1)

        if state._processing_status.get(fname) != "failed":
            ensured = await _ensure_dataset_engine(fname)
            if ensured is not None:
                return ensured

    with state._cache_lock:
        ready_keys = [
            k for k, v in state._processing_status.items()
            if v == "ready" and k in state._results_cache and k in state._engine_cache
        ]
        if ready_keys:
            ready_keys.sort(key=lambda x: 0 if 'upi' in x.lower() else 1)
            first_key = ready_keys[0]
            _ = state._engine_cache[first_key]
            res = state._results_cache[first_key]
            if isinstance(res, dict) and isinstance(res.get("summary"), dict):
                res["summary"]["dataset_key"] = first_key
            logger.info(f"⚡ Serving ready dataset '{first_key}' from cache")
            state.set_active_key(first_key)
            return res

    synthetic_key = "synthetic_demo"
    if synthetic_key in state._results_cache and synthetic_key in state._engine_cache:
        res = state._results_cache[synthetic_key]
        if isinstance(res, dict) and isinstance(res.get("summary"), dict):
            res["summary"]["dataset_key"] = synthetic_key
        state.set_active_key(synthetic_key)
        return res
    logger.warning("⚠️ Real datasets not ready. Serving deterministic synthetic demo dataset.")
    demo_df = _build_synthetic_demo_df()
    loop = asyncio.get_running_loop()
    result = await loop.run_in_executor(_ml_executor, _process_dataframe, demo_df, synthetic_key)
    result["summary"]["is_synthetic_demo"] = True
    result["summary"]["dataset_key"] = synthetic_key
    result["summary"]["source_note"] = "Serving fallback synthetic data while background engine warms up."
    with state._cache_lock: state._results_cache[synthetic_key] = result
    state.set_active_key(synthetic_key)
    return result
