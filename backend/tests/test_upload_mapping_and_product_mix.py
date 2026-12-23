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
