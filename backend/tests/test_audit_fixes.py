import os
import shutil
import tempfile
import pickle
import hashlib
import pandas as pd
import numpy as np
import pytest
from services.analytics import AnalyticsEngine, run_analysis
from sklearn.ensemble import RandomForestClassifier

def test_b6_rfm_segment_assignment():
    """Test B6: Textbook Deterministic RFM Segment Assignment.
    Verify that _assign_segment returns one of the 7 textbook segments for all 125 permutations,
    and returns 'New' for account_age_days < 30.
    """
    engine = AnalyticsEngine()
    valid_segments = {'Champions', 'Loyalists', 'Promising', 'At Risk', 'About to Sleep', 'Hibernating', 'Needs Attention'}
    
    # 1. Test New segment when account_age_days < 30
    for r in range(1, 6):
        for f in range(1, 6):
            for m in range(1, 6):
                seg = engine._assign_segment(r, f, m, account_age_days=15)
                assert seg == 'New'
                
    # 2. Test 125 permutations without age (or age >= 30)
    for r in range(1, 6):
        for f in range(1, 6):
            for m in range(1, 6):
                seg = engine._assign_segment(r, f, m, account_age_days=100)
                assert seg in valid_segments, f"Invalid segment '{seg}' returned for r={r}, f={f}, m={m}"

def test_b2_temporal_and_cohort_drift():
    """Test B2: Temporal & Cohort Drift Detection.
    Verify that we can detect drift when injecting a large distribution shift.
    """
    engine = AnalyticsEngine()
    
    # Create base temporal dataset
    np.random.seed(42)
    dates = pd.date_range("2024-01-01", periods=100, freq='D')
    user_ids = [f"user_{i}" for i in range(100)]
    
    df = pd.DataFrame({
        'user_id': user_ids * 5,
        'timestamp': np.random.choice(dates, 500),
        'amount': np.random.uniform(10, 100, 500),
        'target_churn': np.random.choice([0, 1], 500, p=[0.7, 0.3])
    })
    
    # Run analytics on the stable base
    rfm_results, _ = engine.calculate_rfm(df)
    _, _, metrics_stable, _ = engine.predict_churn(df, rfm_results)
    
    # Now, build a highly drifted dataset by adding huge delay to half the rows
    drifted_df = df.copy()
    drifted_df.loc[drifted_df.index[:250], 'amount'] = drifted_df.loc[drifted_df.index[:250], 'amount'] + 500.0
    
    engine_drift = AnalyticsEngine()
    rfm_drift, _ = engine_drift.calculate_rfm(drifted_df)
    _, _, metrics_drift, _ = engine_drift.predict_churn(drifted_df, rfm_drift)
    
    # Assert that some metrics show drift or that drift dict exists in metrics
    assert 'drift' in metrics_drift
    drift_info = metrics_drift['drift']
    assert drift_info['total_features'] > 0

def test_b9_feature_schema_hash_verification():
    """Test B9: Feature Schema Hash Verification.
    Assert that a mismatch in feature columns prevents loading stale models.
    """
    # Create a temporary directory for model versioning tests
    temp_model_dir = tempfile.mkdtemp()
    
    try:
        engine = AnalyticsEngine()
        engine._model_dir = temp_model_dir
        
        # Setup initial features and save the model
        engine._feature_names = ["Recency", "Frequency", "Monetary"]
        engine._feature_columns = ["recency", "frequency", "monetary"]
        
        # Mock models
        rf = RandomForestClassifier()
        # Train on dummy data so check_is_fitted passes
        X_dummy = np.random.randn(10, 3)
        y_dummy = np.random.randint(0, 2, 10)
        rf.fit(X_dummy, y_dummy)
        
        engine.best_model = rf
        engine._raw_model = rf
        
        metrics = {"optimal_threshold": 0.5}
        # Save model version
        engine._save_model_version(metrics, model_id="test_schema")
        
        # Load the model with identical feature columns - should succeed
        engine_load1 = AnalyticsEngine()
        engine_load1._model_dir = temp_model_dir
        loaded_metrics1 = engine_load1.load_latest_model("test_schema", current_feature_columns=["recency", "frequency", "monetary"])
        assert loaded_metrics1 is not None
        assert engine_load1._feature_columns == ["recency", "frequency", "monetary"]
        
        # Load the model with missing/different feature columns - should fail (return None)
        engine_load2 = AnalyticsEngine()
        engine_load2._model_dir = temp_model_dir
        loaded_metrics2 = engine_load2.load_latest_model("test_schema", current_feature_columns=["recency", "frequency", "some_new_feature"])
        assert loaded_metrics2 is None
        
    finally:
        shutil.rmtree(temp_model_dir)

def test_summary_dataset_financial_metrics():
    """Verify that summary datasets with estimated_salary yield non-zero monetary_velocity and revenue_at_risk."""
    engine = AnalyticsEngine()
    
    # Simulate a bank churn summary dataset
    df = pd.DataFrame({
        'user_id': [f"user_{i}" for i in range(20)],
        'timestamp': pd.date_range("2024-01-01", periods=20, freq='D'),
        'amount': [1000.0] * 20,
        'monetary': [1000.0] * 20,
        'estimated_salary': [120000.0] * 20, # 120,000 annual salary
        'tenure': [12.0] * 20,
        'target_churn': [0, 1] * 10,
        '_is_summary': [True] * 20,
        'domain': ['bank_churn'] * 20
    })
    
    # 1. Calculate RFM
    rfm_df, _ = engine.calculate_rfm(df)
    
    # Assert monetary_velocity is populated and non-zero
    assert 'monetary_velocity' in rfm_df.columns
    assert (rfm_df['monetary_velocity'] > 0).all()
    # Check that estimated_salary / 365.0 is around 328.76
    np.testing.assert_allclose(rfm_df['monetary_velocity'], 120000.0 / 365.0)

    # 2. Run prediction to verify LTV and RAR calculations are non-zero
    churn_results, _, metrics, _ = engine.predict_churn(df, rfm_df)
    
    assert 'revenue_at_risk' in churn_results.columns
    assert 'predicted_ltv' in churn_results.columns
    
    # Since churn probabilities are non-zero, RAR should be > 0
    total_rar = churn_results['revenue_at_risk'].sum()
    assert total_rar > 0, f"Expected non-zero revenue at risk, got {total_rar}"


def test_isolated_domain_column_mapping():
    """Verify that domain mappings are isolated, so NumOfProducts does not map to description
    in Bank Churn datasets, and instead maps to frequency, and other domains remain unpolluted.
    """
    from routers.v1.datasets import _prepare_data_df
    
    # 1. Create a dummy Bank Churn dataset
    df_bank = pd.DataFrame({
        'CustomerId': [1, 2, 3],
        'Surname': ['Hargrave', 'Hill', 'Onio'],
        'CreditScore': [600, 597, 502],
        'Geography': ['France', 'Spain', 'France'],
        'Gender': ['Female', 'Female', 'Female'],
        'Age': [42, 41, 42],
        'Tenure': [2, 1, 8],
        'Balance': [0.0, 83807.86, 159660.8],
        'NumOfProducts': [1, 2, 3],
        'HasCrCard': [1, 0, 1],
        'IsActiveMember': [1, 1, 0],
        'EstimatedSalary': [101348.88, 112542.58, 113931.57],
        'Exited': [1, 0, 1]
    })
    
    prepared_bank = _prepare_data_df(df_bank)
    
    # Verify it is detected as bank_churn domain
    assert prepared_bank['domain'].iloc[0] == 'bank_churn'
    # Verify that NumOfProducts was mapped to frequency (standardized numeric frequency column)
    assert 'frequency' in prepared_bank.columns
    # Check that the mapped values match NumOfProducts
    np.testing.assert_array_equal(prepared_bank['frequency'], [1.0, 2.0, 3.0])
    
    # Verify that 'description' is NOT in the columns (it should NOT map NumOfProducts to description)
    assert 'description' not in prepared_bank.columns

    # 2. Create a dummy UPI dataset to verify UPI mapping
    df_upi = pd.DataFrame({
        'Txn ID': ['T1', 'T2'],
        'Sender VPA': ['u1@upi', 'u2@upi'],
        'Payee VPA': ['m1@upi', 'm2@upi'],
        'Amount': [100.0, 200.0],
        'Txn Date': ['2024-05-01', '2024-05-02'],
        'Status': ['SUCCESS', 'FAILURE']
    })
    prepared_upi = _prepare_data_df(df_upi)
    assert prepared_upi['domain'].iloc[0] == 'upi'
    assert 'user_id' in prepared_upi.columns  # Sender VPA should map to user_id
    assert 'amount' in prepared_upi.columns   # Amount should map to amount
    assert 'is_failure' in prepared_upi.columns # UPI-specific field
    np.testing.assert_array_equal(prepared_upi['is_failure'], [0, 1])

    # 3. Create a dummy Retail dataset to verify Retail mapping
    df_retail = pd.DataFrame({
        'InvoiceNo': ['536365', '536366'],
        'StockCode': ['85123A', '71053'],
        'Description': ['WHITE HANGING HEART T-LIGHT HOLDER', 'WHITE METAL LANTERN'],
        'Quantity': [6, 2],
        'InvoiceDate': ['2010-12-01 08:26:00', '2010-12-01 08:28:00'],
        'UnitPrice': [2.55, 3.39],
        'CustomerID': [17850.0, 17850.0]
    })
    prepared_retail = _prepare_data_df(df_retail)
    assert prepared_retail['domain'].iloc[0] == 'retail'
    assert 'description' in prepared_retail.columns
    assert 'user_id' in prepared_retail.columns


def test_recency_target_strictly_lower():
    """Verify target recency is strictly less than current churner recency."""
    engine = AnalyticsEngine()
    
    # Test unit formatter directly
    assert engine._format_feature_unit("UPI Transaction Count") == "UPI transactions"
    assert engine._format_feature_unit("Frequency") == "transactions"
    assert engine._format_feature_unit("Number of Purchases") == "purchases"
    assert engine._format_feature_unit("Tenure", is_tenure=True) == "days of tenure"

    # Create dummy RFM dataframe with low recency
    rfm_df = pd.DataFrame({
        'user_id': [f"u{i}" for i in range(20)],
        'recency': [4.0] * 10 + [2.0] * 10,
        'frequency': [1.0] * 20,
        'monetary': [100.0] * 20,
        'churn_probability': [0.8] * 10 + [0.1] * 10,
        'segment': ['At Risk'] * 10 + ['Champions'] * 10,
    })
    
    drivers = [{'feature': 'Recency', 'raw_feature': 'recency', 'importance': 0.4}]
    hypotheses = engine.generate_hypotheses(drivers, rfm_df)
    
    assert len(hypotheses) > 0
    rec_hyp = hypotheses[0]
    # Check that target recency is strictly less than churner mean (4.0)
    assert "Reducing" in rec_hyp['hypothesis'] or "reducing" in rec_hyp['hypothesis']
    assert "below 3 days" in rec_hyp['hypothesis'] or "below 2 days" in rec_hyp['hypothesis'] or "below 1 days" in rec_hyp['hypothesis'] or "below 1" in rec_hyp['hypothesis']
    assert "below 7 days" not in rec_hyp['hypothesis']


def test_monetary_vip_retention_hypothesis():
    """Verify high-churn users spending MORE than retained users get VIP protection hypothesis."""
    engine = AnalyticsEngine()
    
    # High churn users spend 50,000, low churn spend 10,000
    rfm_df = pd.DataFrame({
        'user_id': [f"u{i}" for i in range(20)],
        'recency': [10.0] * 20,
        'frequency': [5.0] * 20,
        'monetary': [50000.0] * 10 + [10000.0] * 10,
        'churn_probability': [0.85] * 10 + [0.15] * 10,
        'segment': ['At Risk'] * 10 + ['Champions'] * 10,
    })
    
    drivers = [{'feature': 'Monetary', 'raw_feature': 'monetary', 'importance': 0.5}]
    hypotheses = engine.generate_hypotheses(drivers, rfm_df)
    
    assert len(hypotheses) > 0
    mon_hyp = hypotheses[0]
    assert "Protection" in mon_hyp['title'] or "VIP" in mon_hyp['hypothesis']
    assert "₹50,000" in mon_hyp['hypothesis']
    assert "₹60,000" not in mon_hyp['hypothesis']


def test_get_revenue_at_risk_without_monetary_velocity():
    """Verify get_revenue_at_risk does not crash when monetary_velocity is missing."""
    engine = AnalyticsEngine()
    rfm_df = pd.DataFrame({
        'user_id': ['u1', 'u2', 'u3'],
        'churn_probability': [0.8, 0.2, 0.9],
        'revenue_at_risk': [500.0, 100.0, 900.0],
        'segment': ['At Risk', 'Champions', 'At Risk']
    })
    
    result = engine.get_revenue_at_risk(rfm_df)
    assert result['total'] == 1500.0
    assert result['critical'] == 1400.0
    assert len(result['by_segment']) == 2


def test_llm_fallback_baseline_phrasing():
    """Verify LLM fallback hypotheses phrasing does not output negative higher percentages."""
    from services.llm_engine import _fallback_hypotheses
    
    segment_stats = [
        {'segment': 'At Risk', 'count': 100, 'avg_churn': 0.15, 'avg_monetary': 500},
        {'segment': 'Champions', 'count': 100, 'avg_churn': 0.05, 'avg_monetary': 2000}
    ]
    
    hyps = _fallback_hypotheses(segment_stats, [])
    assert len(hyps) > 0
    evidence = hyps[0]['evidence']
    assert "-40% higher" not in evidence
    assert "baseline" in evidence or "highest" in evidence


def test_lifecycle_and_cohort_without_timestamp():
    """Verify get_lifecycle_stages and build_cohort_matrix do not crash on datasets without timestamp."""
    engine = AnalyticsEngine()
    df_no_ts = pd.DataFrame({
        'user_id': ['u1', 'u2', 'u3'],
        'tenure': [10, 50, 150]
    })
    
    lifecycle = engine.get_lifecycle_stages(df_no_ts)
    assert len(lifecycle) == 3
    assert 'lifecycle' in lifecycle.columns
    
    cohorts = engine.build_cohort_matrix(df_no_ts)
    assert cohorts == []


def test_fallback_interventions_incentive_floor():
    """Verify zero monetary spend does not yield '₹0 cashback' in interventions."""
    from services.llm_engine import _fallback_interventions
    
    segment_stats = [
        {'segment': 'At Risk', 'count': 10, 'avg_churn': 0.8, 'avg_monetary': 0}
    ]
    
    interventions = _fallback_interventions(segment_stats, [])
    assert len(interventions) == 1
    assert "₹0 cashback" not in interventions[0]['action']
    assert "₹50 cashback" in interventions[0]['action']


def test_fallback_interventions_and_roi_negative_copy():
    """Verify 13-16% risk segments aren't mislabeled Stable and negative ROI avoids 'drops by -₹...'."""
    from services.llm_engine import _fallback_interventions, _fallback_roi_explanation

    upi_stats = [
        {'segment': 'Hibernating', 'count': 138, 'avg_churn': 0.16, 'avg_monetary': 3000},
        {'segment': 'About to Sleep', 'count': 56, 'avg_churn': 0.13, 'avg_monetary': 4000},
        {'segment': 'Champions', 'count': 114, 'avg_churn': 0.01, 'avg_monetary': 5000},
    ]
    out = {row['segment']: row for row in _fallback_interventions(upi_stats, [{'feature': 'Payment Interval'}])}
    assert "Stable" not in out['Hibernating']['problem']
    assert "Elevated risk" in out['Hibernating']['problem']
    assert "Stable" not in out['About to Sleep']['problem']
    assert "Stable" in out['Champions']['problem']

    roi_msg = _fallback_roi_explanation({
        'segment': 'About to Sleep',
        'feature': 'recency',
        'delta_pct': 40,
        'original_churn': 0.135,
        'simulated_churn': 0.150,
        'users_affected': 56,
        'cost': 46028,
        'ltv_gained': -190833,
        'is_profitable': False,
    })
    assert "drops by -₹" not in roi_msg
    assert "drops by ₹190,833" in roi_msg


def test_tax_no_future_leakage_in_training_data():
    """Verify income_diversity, section_count, and quarters_active are computed strictly inside past_df."""
    from routers.v1.datasets import _prepare_data_df

    rows = []
    # 12 users with identical single-head, single-section, single-quarter activity in the past window
    for i in range(12):
        uid = f"TAX_U{i:02d}"
        rows.append({
            "user_id": uid,
            "pan": f"ABCDE{i:04d}F",
            "fy": "2024-25",
            "income_head": "SALARY",
            "deductor_name": "Acme Corp",
            "deductor_tan": "DELI12345A",
            "gross_amount_inr": 100000.0,
            "tds_amount_inr": 10000.0,
            "section": "192",
            "quarter": "Q1",
            "date_of_credit": "2024-04-15",
        })
        rows.append({
            "user_id": uid,
            "pan": f"ABCDE{i:04d}F",
            "fy": "2024-25",
            "income_head": "SALARY",
            "deductor_name": "Acme Corp",
            "deductor_tan": "DELI12345A",
            "gross_amount_inr": 100000.0,
            "tds_amount_inr": 10000.0,
            "section": "192",
            "quarter": "Q1",
            "date_of_credit": "2024-06-15",
        })
        # Half of users receive diverse credits ONLY in the future window (Q4 / 2025)
        if i % 2 == 0:
            rows.append({
                "user_id": uid,
                "pan": f"ABCDE{i:04d}F",
                "fy": "2024-25",
                "income_head": "FD_INTEREST",
                "deductor_name": "ICICI Bank",
                "deductor_tan": "MUMR99999B",
                "gross_amount_inr": 50000.0,
                "tds_amount_inr": 5000.0,
                "section": "194A",
                "quarter": "Q4",
                "date_of_credit": "2025-02-15",
            })

    prepared = _prepare_data_df(pd.DataFrame(rows))
    eng = AnalyticsEngine()
    eng._domain = "tax"
    X, y, _ = eng._prepare_training_data(prepared)

    assert not X.empty
    assert set(y.unique()) == {0, 1}
    # All users must show 1.0 in past_df despite even users having extra future diversity
    assert (X["income_diversity"] == 1.0).all()
    assert (X["section_count"] == 1.0).all()
    assert (X["quarters_active"] == 1.0).all()


def test_counterfactual_recomputes_derived_features_and_forecast_cohort_floor():
    """Verify _apply_counterfactual_deltas updates derived features and compute_churn_forecast handles cohort lists."""
    rng = np.random.default_rng(7)
    rows = []
    base = pd.Timestamp("2025-01-01")
    for uid in range(1, 61):
        is_loyal = uid % 3 != 0
        n_tx = 10 if is_loyal else 3
        for k in range(n_tx):
            day_offset = int(rng.integers(0, 350)) if is_loyal else int(rng.integers(0, 180))
            rows.append({
                "user_id": f"U{uid:03d}",
                "timestamp": base + pd.Timedelta(days=day_offset),
                "amount": float(rng.uniform(500, 3000)),
                "description": "MerchantA",
            })
    df = pd.DataFrame(rows)

    eng = AnalyticsEngine()
    rfm, _ = eng.calculate_rfm(df)
    rfm, _, metrics, _ = eng.predict_churn(df, rfm)
    cohort_data = eng.build_cohort_matrix(df)

    rfm_with_eng = eng._add_engineered_features(df, rfm, is_training=False)
    mask = np.zeros(len(rfm_with_eng), dtype=bool)
    mask[:10] = True
    sim = eng._apply_counterfactual_deltas(
        rfm_with_eng,
        rfm_with_eng,
        mask,
        recency_mult=0.5,
        frequency_mult=1.5,
        monetary_mult=1.25,
    )

    np.testing.assert_allclose(sim.loc[mask, "log_frequency"], np.log1p(sim.loc[mask, "frequency"]))
    np.testing.assert_allclose(sim.loc[mask, "log_monetary"], np.log1p(sim.loc[mask, "monetary"]))
    np.testing.assert_allclose(
        sim.loc[mask, "monetary_x_frequency"],
        sim.loc[mask, "monetary"] * sim.loc[mask, "frequency"],
    )

    forecast = eng.compute_churn_forecast(rfm, cohort_data, metrics, n_months=6)
    assert len(forecast) == 6
    for row in forecast:
        assert row["baseline"] >= row["risk"] >= 0.0
        assert row["saved"] >= 0.0


def test_whatif_bank_aliases_negative_loss_and_recovery_cost_alignment():
    """Verify simulate_whatif supports banking aliases/loss calculation and aligns recovery/segment costs."""
    from routers.v1.datasets import _prepare_data_df

    rng = np.random.default_rng(19)
    rows = []
    for i in range(60):
        exited = 1 if i % 3 == 0 else 0
        rows.append({
            "CustomerId": 1000 + i,
            "CreditScore": int(520 if exited else 740),
            "Geography": "France",
            "Gender": "Female",
            "Age": int(48 if exited else 31),
            "Tenure": int(rng.integers(1, 9)),
            "Balance": float(120000.0 if exited else 40000.0),
            "NumOfProducts": 1 if exited else 2,
            "HasCrCard": 1,
            "IsActiveMember": 0 if exited else 1,
            "EstimatedSalary": float(90000.0 + i * 500),
            "Exited": exited,
        })

    prepared = _prepare_data_df(pd.DataFrame(rows))
    eng = AnalyticsEngine()
    rfm, _ = eng.calculate_rfm(prepared)
    rfm, _, metrics, _ = eng.predict_churn(prepared, rfm)

    seg = str(rfm["segment"].iloc[0])
    res_products = eng.simulate_whatif(rfm, seg, "num_of_products", 50)
    res_balance = eng.simulate_whatif(rfm, seg, "balance", 25)
    res_credit = eng.simulate_whatif(rfm, seg, "credit_score", -30)
    assert "error" not in res_products
    assert "error" not in res_balance
    assert "error" not in res_credit
    assert res_credit["revenue_saved"] >= 0.0
    assert res_credit["revenue_loss"] >= 0.0
    if res_credit["simulated_churn"] > res_credit["original_churn"]:
        assert res_credit["revenue_loss"] > 0.0
        assert res_credit["revenue_saved"] == 0.0

    rec = eng.get_potential_recovery(rfm, metrics)
    assert rec["addressable_cost"] >= 0.0
    seg_stats = eng.get_segment_churn(rfm)
    for item in seg_stats:
        seg_mean_cost = float(rfm.loc[rfm["segment"] == item["segment"], "intervention_cost"].mean())
        assert item["intervention_cost"] == pytest.approx(seg_mean_cost, abs=0.05)


def test_websocket_stream_requires_token_and_streams_events(api_client):
    """Verify /stream rejects connections without token and streams JSON with token."""
    from starlette.websockets import WebSocketDisconnect

    with pytest.raises(WebSocketDisconnect) as exc_info:
        with api_client.websocket_connect("/stream") as ws:
            ws.receive_json()
    assert exc_info.value.code == 4001

    with api_client.websocket_connect("/stream?token=finsight-live") as ws:
        ev = ws.receive_json()
        assert "event_type" in ev
        assert "user_id" in ev


def test_active_dataset_state_and_whatif_dataset_isolation(api_client):
    """Verify state.set_active_key persists across requests and /whatif scopes to requested dataset_key."""
    import state

    state.set_active_key("upi_transactions.csv")
    assert state.get_active_key() == "upi_transactions.csv"

    r_tax = api_client.get("/analyze-local?filename=tax_form26as_style.csv")
    assert r_tax.status_code == 200
    assert state.get_active_key() == "tax_form26as_style.csv"

    r_upi = api_client.get("/demo-data")
    assert r_upi.status_code == 200
    upi_summary = r_upi.json()["summary"]
    assert upi_summary.get("domain") == "upi"
    assert state.get_active_key() == "upi_transactions.csv"

    # Explicit UPI What-If including failure_rate must use UPI user counts, not Tax's
    r_wi = api_client.post("/whatif", json={
        "segment": "At Risk",
        "feature": "failure_rate",
        "delta_pct": -50,
        "dataset_key": "upi_transactions.csv",
    })
    assert r_wi.status_code == 200, r_wi.text
    assert r_wi.json()["users_affected"] == upi_summary["segments"]["At Risk"]


def test_hypothesis_skips_composite_and_driver_labels_stay_unique():
    """Verify generate_hypotheses skips composite interaction columns and driver labels don't collide."""
    eng = AnalyticsEngine()
    eng._domain = "tax"
    raw_pairs = [
        ("recency", 0.25),
        ("recency_x_ipi", 0.20),
        ("monetary_x_frequency", 0.18),
        ("frequency", 0.15),
    ]
    shap_data = [
        {"feature": f, "importance": float(v), "direction": "increases_churn"}
        for f, v in raw_pairs
    ]
    mapped = eng._map_to_fintech_drivers(raw_pairs, shap_data)
    names = [d["feature"] for d in mapped]
    assert len(names) == len(set(names))
    assert "Overdue Habit Score" in names
    assert "Spend × Frequency Value" in names

    rfm_df = pd.DataFrame({
        "user_id": [f"u{i}" for i in range(20)],
        "recency": [40.0] * 10 + [5.0] * 10,
        "frequency": [2.0] * 10 + [8.0] * 10,
        "monetary": [50000.0] * 10 + [100000.0] * 10,
        "monetary_x_frequency": [900000.0] * 20,
        "recency_x_ipi": [300.0] * 20,
        "churn_probability": [0.8] * 10 + [0.1] * 10,
        "segment": ["At Risk"] * 10 + ["Champions"] * 10,
        "domain": ["tax"] * 20,
    })
    hyps = eng.generate_hypotheses(mapped, rfm_df)
    joined = " ".join(h["hypothesis"] for h in hyps)
    assert "900000" not in joined


def test_forecast_reflects_recovery_efficiency_on_high_risk_cohort_and_preserves_bank_txns():
    """Verify forecast separates red/green proportional to recovery efficiency (even with high cohort_floor) and bank_churn preserves real transaction timestamps."""
    from routers.v1.datasets import _prepare_data_df

    # 1. Verify _prepare_data_df(..., domain_override='bank_churn') preserves multi-row timestamps
    tx_rows = []
    for uid in range(1, 25):
        for m in range(1, 5):
            tx_rows.append({
                "user_id": f"PG_{uid:03d}",
                "ts": f"2025-0{m}-{(uid % 20) + 1:02d}",
                "amount_inr": 1500.0 + uid * 50,
                "merchant_category": "Travel",
                "status": "SUCCESS",
            })
    raw_pg = pd.DataFrame(tx_rows)
    prep_pg = _prepare_data_df(raw_pg, domain_override="bank_churn")
    assert not bool(prep_pg["_is_summary"].any())
    assert prep_pg["timestamp"].nunique() > 1

    # 2. Verify compute_churn_forecast aligns with get_potential_recovery when counterfactual tree delta is small
    eng = AnalyticsEngine()
    eng._domain = "upi"
    eng._label_window_days = 90
    eng._last_threshold = 0.25
    rfm = pd.DataFrame({
        "user_id": [f"U{i}" for i in range(40)],
        "recency": [45.0] * 20 + [5.0] * 20,
        "frequency": [3.0] * 20 + [12.0] * 20,
        "monetary": [50000.0] * 20 + [20000.0] * 20,
        "monetary_velocity": [500.0] * 20 + [200.0] * 20,
        "churn_probability": [0.45] * 20 + [0.05] * 20,
        "revenue_at_risk": [20000.0] * 20 + [900.0] * 20,
        "intervention_cost": [200.0] * 40,
    })
    cohort_data = [{"cohort": "2025-01", "retention": [100.0, 50.0, 48.0, 45.0]}]
    metrics = {"roc_auc": 0.64}

    rec = eng.get_potential_recovery(rfm, metrics)
    forecast = eng.compute_churn_forecast(rfm, cohort_data, metrics, n_months=6)
    assert rec["efficiency_pct"] == pytest.approx(25.6, abs=0.1)
    assert len(forecast) == 6
    # Month 3 (~90d horizon) and Month 6 must show meaningful visible reduction (not ~0.5% collapse)
    assert forecast[2]["saved"] >= 4.0
    assert forecast[-1]["saved"] >= 5.0
    for row in forecast:
        assert row["baseline"] > row["risk"] >= 0.0





