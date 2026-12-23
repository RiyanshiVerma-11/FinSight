"""
Tests for editable column mapping / domain overrides during upload
and populated product/entity churn breakdown (analyze_product_mix).
"""
import io
import json
import pytest
import state


@pytest.fixture
def restore_engine_cache():
    with state._cache_lock:
        snapshot = list(state._engine_cache.items())
    yield
    with state._cache_lock:
        state._engine_cache.clear()
        for k, v in snapshot:
            state._engine_cache[k] = v


def _sample_custom_csv() -> bytes:
    lines = ["acct_no,txn_dt,val_inr,vendor,state"]
    payees = ["Swiggy", "Zomato", "Uber", "BigBasket"]
    for uid in range(1, 26):
        n_tx = 6 if uid <= 15 else 2
        for k in range(n_tx):
            day = f"2026-0{(k % 5) + 1}-{10 + (uid % 15):02d}"
            amt = 250 + (uid * 15) + (k * 20)
            vendor = payees[(uid + k) % len(payees)]
            status = "SUCCESS" if k % 4 != 0 else "FAILED"
            lines.append(f"U{uid:03d},{day},{amt},{vendor},{status}")
    return "\n".join(lines).encode("utf-8")


def test_preview_upload_returns_columns_and_canonical_mapping(api_client):
    csv_bytes = _sample_custom_csv()
    resp = api_client.post(
        "/preview-upload",
        files={"file": ("custom_upi.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["available_columns"] == ["acct_no", "txn_dt", "val_inr", "vendor", "state"]
    assert isinstance(body["canonical_mapping"], dict)
    assert body["dataset_profile"]["row_count"] > 0


def test_analyze_applies_custom_mapping_and_domain_override_with_product_mix(api_client, restore_engine_cache):
    csv_bytes = _sample_custom_csv()
    mapping = {
        "user_id": "acct_no",
        "timestamp": "txn_dt",
        "amount": "val_inr",
        "description": "vendor",
        "status": "state",
    }
    resp = api_client.post(
        "/analyze",
        files={"file": ("custom_payments.csv", io.BytesIO(csv_bytes), "text/csv")},
        data={
            "column_mapping": json.dumps(mapping),
            "domain_override": "upi",
        },
    )
    assert resp.status_code == 200
    summary = resp.json()["summary"]
    assert summary["domain"] == "upi"
    assert summary["total_users"] == 25

    product_mix = summary.get("product_mix")
    assert product_mix is not None
    assert len(product_mix.get("overall", [])) > 0
    names = {item["product"] for item in product_mix["overall"]}
    assert names & {"Swiggy", "Zomato", "Uber", "BigBasket"}


def test_tax_column_health_typing_and_no_duplicate_tds():
    import pandas as pd
    from routers.v1.datasets import _infer_friendly_dtype, _prepare_data_df

    raw = pd.DataFrame({
        "user_id": ["USR1", "USR1", "USR2"],
        "pan": ["ABCDE1234F", "ABCDE1234F", "FGHIJ5678K"],
        "fy": ["2024-25", "2024-25", "2024-25"],
        "income_head": ["SALARY", "FD_INTEREST", "BUSINESS_INCOME"],
        "deductor_name": ["TechSoft", "ICICI Bank", "Self"],
        "deductor_tan": ["DELI12345A", "MUMR54321B", "BLOR99999C"],
        "gross_amount_inr": [100000.0, 25000.0, 50000.0],
        "tds_amount_inr": [10000.0, 2500.0, 0.0],
        "section": ["192", "194A", None],
        "quarter": ["Q1", "Q2", "Q4"],
        "date_of_credit": ["2024-06-15", "2024-09-20", "2025-01-10"],
    })

    prepared = _prepare_data_df(raw)

    assert "tds_amount" in prepared.columns
    assert "tds_rate" in prepared.columns
    assert "tds_amount_inr" not in prepared.columns
    assert {"income_diversity", "section_count", "quarters_active"}.issubset(prepared.columns)

    health = {c["name"]: c for c in prepared.attrs["dataset_profile"]["columns_health"]}
    assert health["income_head"]["data_type"] == "Text"
    assert health["gross_amount_inr"]["data_type"] == "Currency"
    assert health["tds_amount_inr"]["data_type"] == "Currency"
    assert health["tds_amount_inr"]["mapped_to"] == "tds_amount"
    assert health["tds_amount_inr"]["usage_kind"] == "mapped"
    assert health["income_head"]["usage_kind"] == "derived"
    assert health["income_head"]["usage_label"] == "Income Source Diversity"
    assert health["section"]["usage_kind"] == "derived"
    assert health["quarter"]["usage_kind"] == "derived"
    assert health["pan"]["usage_kind"] == "identifier"
    assert health["deductor_tan"]["usage_kind"] == "identifier"
    assert health["fy"]["usage_kind"] == "metadata"

    # Regression checks for token-based dtype inference
    assert _infer_friendly_dtype("NumOfProducts", pd.Series([1, 2, 3])) == "Number"
    assert _infer_friendly_dtype("EstimatedSalary", pd.Series([50000.0, 60000.0])) == "Currency"
    assert _infer_friendly_dtype("InvoiceDate", pd.Series(["2024-01-01", "2024-01-02"])) == "Date"
    assert _infer_friendly_dtype("CustomerId", pd.Series([101, 102])) == "ID"
    assert _infer_friendly_dtype("paid_status", pd.Series(["PAID", "PENDING"])) == "Text"
