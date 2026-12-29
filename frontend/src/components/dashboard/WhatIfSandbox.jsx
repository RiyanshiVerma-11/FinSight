import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import confetti from 'canvas-confetti';
import {
  Sliders, Play, DollarSign, TrendingDown, Users, ArrowRight,
  Zap, Gift, Bell, Smartphone, Tag, Trophy, FlaskConical, Info, Sparkles,
  CreditCard, ShieldAlert, CheckCircle2, IndianRupee, Layers, HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import FormulaTooltip from '../ui/FormulaTooltip';
import { PERSONA_DEFINITIONS } from '../../utils/constants';

let API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
if (API_URL && !API_URL.startsWith('http')) {
  API_URL = `https://${API_URL}`;
}

const FEATURE_LABEL_MAP = {
  'frequency': 'Purchase / Transaction Frequency',
  'purchase_frequency': 'Purchase Frequency',
  'recency': 'Recency (Days Idle)',
  'recency_dev': 'Recency Deviation (Days Overdue)',
  'order_delay': 'Recency (Days Overdue)',
  'days_since_last_purchase': 'Recency (Days Idle)',
  'monetary': 'Monetary Spend / Balance (₹)',
  'spending': 'Monetary Wallet Spend',
  'wallet_share': 'Wallet Share',
  'amount': 'Transaction Amount',
  'balance': 'Account Balance (₹)',
  'num_of_products': 'Active Bank Products Count',
  'credit_score': 'Credit Score Rating',
  'tenure_months': 'Customer Tenure (Months)',
  'failure_rate': 'UPI / Tech Failure Rate (%)',
  'technical_failures': 'Technical Failure Rate (%)',
  'gross_amount_inr': 'Gross Income Credit (₹)',
  'section_count': 'Tax Section Diversity',
  'tds_rate': 'TDS Rate Burden (%)',
  'ipi_consistency': 'IPI Purchase Consistency Score',
  'monetary_velocity': 'Daily Spend Velocity (₹/Day)'
};

const DEFAULT_CAMPAIGNS = [
  { id: 'cashback', label: '₹200 Cashback', icon: Gift, feature: 'monetary', delta: 20, description: 'Direct incentive for Fading Stars', costPerUser: 200 },
  { id: 'push', label: 'Push & SMS', icon: Smartphone, feature: 'frequency', delta: 15, description: 'Re-engage Hibernators', costPerUser: 50 },
  { id: 'discount', label: 'Plan Upgrade (20%)', icon: Tag, feature: 'monetary', delta: 25, description: 'Boost Rising Stars', costPerUser: 150 },
  { id: 'loyalty', label: 'Loyalty Program', icon: Trophy, feature: 'frequency', delta: 30, description: 'Reward Steady Pillars', costPerUser: 100 },
  { id: 'email', label: 'VIP Concierge', icon: Bell, feature: 'recency', delta: -30, description: 'Nurture Loyal Giants', costPerUser: 500 },
];

const DOMAIN_STRATEGIC_PRESETS = {
  upi: [
    {
      id: 'strat_upi_failure',
      title: "Early Idle-Gap Recovery",
      segment: "Needs Attention",
      feature: "recency",
      delta: -40,
      description: "Send automated UPI autopay nudges to cut payment idle gaps by 40% for fading users.",
      icon: Zap,
      badge: "Habit Recovery",
      costPerUser: 35
    },
    {
      id: 'strat_upi_fading',
      title: "Direct ₹100 Cashback Nudge",
      segment: "At Risk",
      feature: "monetary",
      delta: 20,
      description: "Send targeted ₹100 cashback rewards to 'At Risk' users to recover wallet spending velocity.",
      icon: Gift,
      badge: "Urgent Recovery",
      costPerUser: 100
    },
    {
      id: 'strat_upi_champions',
      title: "2x UPI Habit Rewards Boost",
      segment: "Promising",
      feature: "frequency",
      delta: 25,
      description: "Reward 'Growing' UPI payers with 2x streaks to boost transaction cadence by 25%.",
      icon: Trophy,
      badge: "Cadence Lift",
      costPerUser: 40
    }
  ],
  banking: [
    {
      id: 'strat_bank_crosssell',
      title: "Cross-Sell 2nd Bank Product",
      segment: "At Risk",
      feature: "num_of_products",
      delta: 30,
      description: "Offer pre-approved credit cards or SIP investment plans to increase active product stickiness.",
      icon: CreditCard,
      badge: "Product Stickiness",
      costPerUser: 80
    },
    {
      id: 'strat_bank_balance',
      title: "Bonus Interest Deposit Perk",
      segment: "At Risk",
      feature: "balance",
      delta: 20,
      description: "Offer 0.5% bonus savings rate to prevent balance depletion among high-risk accounts.",
      icon: IndianRupee,
      badge: "Balance Protection",
      costPerUser: 120
    },
    {
      id: 'strat_bank_champions',
      title: "VIP Wealth Management",
      segment: "Champions",
      feature: "balance",
      delta: 25,
      description: "Provide dedicated relationship manager assistance to expand high-net-worth balances.",
      icon: Trophy,
      badge: "HNW Expansion",
      costPerUser: 300
    }
  ],
  tax: [
    {
      id: 'strat_tax_bundle',
      title: "TDS Reconciliation & Rate Audit",
      segment: "At Risk",
      feature: "tds_rate",
      delta: -25,
      description: "Run automated Form 26AS reconciliation to reduce excess TDS friction by 25% for at-risk filers.",
      icon: Tag,
      badge: "Compliance Audit",
      costPerUser: 120
    },
    {
      id: 'strat_tax_reminders',
      title: "Filing Deadline Reminders",
      segment: "Promising",
      feature: "recency",
      delta: -25,
      description: "Send automated SMS and WhatsApp deadline reminders to cut credit delay by 25%.",
      icon: Bell,
      badge: "Loss Prevention",
      costPerUser: 30
    },
    {
      id: 'strat_tax_champions',
      title: "VIP Tax Advisory Expansion",
      segment: "Champions",
      feature: "monetary",
      delta: 25,
      description: "Offer concierge wealth-tax review to retain high-volume filers.",
      icon: Trophy,
      badge: "High-Value Protection",
      costPerUser: 250
    }
  ],
  retail: [
    {
      id: 'strat_retail_winback',
      title: "₹200 Win-Back Coupon",
      segment: "At Risk",
      feature: "monetary",
      delta: 20,
      description: "Send ₹200 discount coupons to 'At Risk' fading stars to boost average order value.",
      icon: Gift,
      badge: "Win-Back Offer",
      costPerUser: 150
    },
    {
      id: 'strat_retail_reengage',
      title: "Personalized Push Sequence",
      segment: "Hibernating",
      feature: "frequency",
      delta: 15,
      description: "Trigger push notifications based on past browsing history to re-engage dormant buyers.",
      icon: Smartphone,
      badge: "Dormant Recovery",
      costPerUser: 45
    }
  ]
};

const SIMULATABLE_FEATURE_ALIASES = {
  frequency: 'frequency',
  log_frequency: 'frequency',
  frequency_velocity: 'frequency',
  frequency_trend: 'frequency',
  purchase_frequency: 'frequency',
  order_count: 'frequency',
  transaction_count: 'frequency',
  upi_transaction_count: 'frequency',
  transaction_pace: 'frequency',
  num_of_products: 'num_of_products',
  numofproducts: 'num_of_products',
  products: 'num_of_products',
  recency: 'recency',
  order_delay: 'recency',
  days_since_last_purchase: 'recency',
  days_since_last_payment: 'recency',
  recency_deviation: 'recency',
  monetary: 'monetary',
  log_monetary: 'monetary',
  monetary_velocity: 'monetary',
  log_monetary_velocity: 'monetary',
  monetary_trend: 'monetary',
  spending: 'monetary',
  wallet_share: 'monetary',
  amount: 'monetary',
  avg_basket_value: 'monetary',
  log_avg_basket_value: 'monetary',
  gross_amount: 'monetary',
  gross_income_flow: 'monetary',
  daily_transaction_volume: 'monetary',
  total_spent_via_upi: 'monetary',
  daily_income_run_rate: 'monetary',
  total_taxable_income: 'monetary',
  balance: 'balance',
  account_balance: 'balance',
  failure_rate: 'failure_rate',
  is_failure: 'failure_rate',
  technical_failures: 'failure_rate',
  upi_failure_rate: 'failure_rate',
  payment_failure_rate: 'failure_rate',
  tds_rate: 'tds_rate',
  tax_burden: 'tds_rate',
  effective_tds_rate: 'tds_rate',
  section_count: 'section_count',
  tax_diversity: 'section_count',
  tds_section_coverage: 'section_count',
  credit_score: 'credit_score',
  creditscore: 'credit_score',
  credit_rating: 'credit_score',
};

const resolveSimulatableFeatureId = (driverItem, domainName = 'generic') => {
  const raw = typeof driverItem === 'object' && driverItem !== null
    ? (driverItem.raw_feature || driverItem.feature || '')
    : String(driverItem || '');
  const normalized = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const mapped = SIMULATABLE_FEATURE_ALIASES[normalized];
  if (!mapped) return null;
  if (domainName === 'bank_churn' || domainName === 'banking') {
    if (mapped === 'frequency') return 'num_of_products';
    if (mapped === 'monetary') return 'balance';
  }
  return mapped;
};

const parseHypothesisToPreset = (h, domain) => {
  const title = h.title || h.driver || "AI Recommended Action";
  const text = `${h.hypothesis || ''} ${h.action || ''} ${h.expected_impact || ''}`.toLowerCase();

  let targetSegment = "At Risk";
  if (text.includes("champion")) targetSegment = "Champions";
  else if (text.includes("loyalist") || text.includes("steady pillar")) targetSegment = "Loyalists";
  else if (text.includes("promising") || text.includes("rising star")) targetSegment = "Promising";
  else if (text.includes("at risk") || text.includes("fading star")) targetSegment = "At Risk";
  else if (text.includes("hibernating") || text.includes("lost soul") || text.includes("dormant")) targetSegment = "Hibernating";
  else if (text.includes("attention") || text.includes("drifting")) targetSegment = "Needs Attention";

  const isBanking = domain === 'bank_churn' || domain === 'banking';
  let targetFeature = "frequency";
  if (isBanking && text.includes("product")) targetFeature = "num_of_products";
  else if (isBanking && (text.includes("balance") || text.includes("deposit"))) targetFeature = "balance";
  else if (isBanking && text.includes("credit score")) targetFeature = "credit_score";
  else if (text.includes("failure") || text.includes("friction") || text.includes("error")) targetFeature = "failure_rate";
  else if (domain === 'tax' && text.includes("section")) targetFeature = "section_count";
  else if (domain === 'tax' && text.includes("tds")) targetFeature = "tds_rate";
  else if (text.includes("income") || text.includes("monetary") || text.includes("spend") || text.includes("cashback")) targetFeature = "monetary";
  else if (text.includes("recency") || text.includes("idle") || text.includes("delay")) targetFeature = "recency";

  let targetDelta = 20;
  if (targetFeature === 'recency') targetDelta = -25;
  if (targetFeature === 'failure_rate') targetDelta = -50;

  const pctMatch = text.match(/(-?\d+)\s*%/);
  if (pctMatch) {
    const val = parseInt(pctMatch[1]);
    if (val !== 0) targetDelta = val;
  }

  return {
    id: `dynamic_${Math.random().toString(36).substr(2, 9)}`,
    title: title,
    segment: targetSegment,
    feature: targetFeature,
    delta: targetDelta,
    description: h.hypothesis || h.action || "AI generated intervention strategy.",
    icon: Sparkles,
    badge: h.confidence ? `${h.confidence} Confidence` : "AI Suggested",
    costPerUser: 100
  };
};

function AnimatedNumber({ value, prefix = '', suffix = '', decimals = 0 }) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: -8, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      style={{ display: 'inline-block' }}
    >
      {prefix}{typeof value === 'number' ? value.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : value}{suffix}
    </motion.span>
  );
}

export default function WhatIfSandbox({
  segments, segChurn, domain, topDrivers, s, datasetKey,
  onSimulationResult, hypotheses
}) {
  const [segment, setSegment] = useState('');
  const [feature, setFeature] = useState('frequency');
  const [delta, setDelta] = useState(20);
  const [result, setResult] = useState(null);
  const [simError, setSimError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activePreset, setActivePreset] = useState(null);
  const [activeCampaign, setActiveCampaign] = useState(null);
  const [mode, setMode] = useState('presets'); // 'presets' | 'campaign' | 'manual'
  const [abTest, setAbTest] = useState(null);
  const [roiExplanation, setRoiExplanation] = useState(null);
  const simRequestIdRef = useRef(0);
  const sliderDebounceRef = useRef(null);

  const segmentNames = useMemo(() => segments ? Object.keys(segments) : [], [segments]);
  const currentDomain = (domain || s?.domain || 'generic').toLowerCase();
  const activeDatasetKey = datasetKey || s?.dataset_key || '';

  const invalidatePendingSimulation = () => {
    if (sliderDebounceRef.current) {
      clearTimeout(sliderDebounceRef.current);
      sliderDebounceRef.current = null;
    }
    simRequestIdRef.current += 1;
    setLoading(false);
  };

  useEffect(() => () => {
    if (sliderDebounceRef.current) {
      clearTimeout(sliderDebounceRef.current);
      sliderDebounceRef.current = null;
    }
    simRequestIdRef.current += 1;
  }, []);

  useEffect(() => {
    invalidatePendingSimulation();
    setResult(null);
    setSimError(null);
    setRoiExplanation(null);
    setAbTest(null);
    setActivePreset(null);
    setActiveCampaign(null);
    setSegment('');
  }, [activeDatasetKey, currentDomain]);

  // Dynamic Dataset-Aware Feature Extraction (strictly mapped to simulatable levers)
  const datasetFeatures = useMemo(() => {
    const byId = new Map();
    const drivers = topDrivers || s?.top_drivers || [];

    drivers.forEach((d) => {
      const canonicalId = resolveSimulatableFeatureId(d, currentDomain);
      if (!canonicalId) return;
      const imp = typeof d === 'object' && d !== null && typeof d.importance === 'number' ? d.importance : 0;
      const prev = byId.get(canonicalId);
      if (!prev || imp > prev.importance) {
        byId.set(canonicalId, {
          id: canonicalId,
          label: FEATURE_LABEL_MAP[canonicalId] || canonicalId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          importance: imp,
          importancePct: imp > 0 ? `${Math.round(imp * 100)}% SHAP` : null,
        });
      }
    });

    const domainDefaults = {
      upi: [{ id: 'failure_rate', label: FEATURE_LABEL_MAP.failure_rate }],
      tax: [
        { id: 'tds_rate', label: FEATURE_LABEL_MAP.tds_rate },
        { id: 'section_count', label: FEATURE_LABEL_MAP.section_count },
      ],
      bank_churn: [
        { id: 'num_of_products', label: FEATURE_LABEL_MAP.num_of_products },
        { id: 'balance', label: FEATURE_LABEL_MAP.balance },
        { id: 'credit_score', label: FEATURE_LABEL_MAP.credit_score },
      ],
      banking: [
        { id: 'num_of_products', label: FEATURE_LABEL_MAP.num_of_products },
        { id: 'balance', label: FEATURE_LABEL_MAP.balance },
        { id: 'credit_score', label: FEATURE_LABEL_MAP.credit_score },
      ],
    };

    const standardDefaults = [
      ...(domainDefaults[currentDomain] || []),
      { id: 'frequency', label: 'Transaction / Purchase Frequency' },
      { id: 'recency', label: 'Recency (Days Idle)' },
      { id: 'monetary', label: 'Monetary Spend / Balance (₹)' },
    ];

    standardDefaults.forEach((def) => {
      if (!byId.has(def.id)) {
        byId.set(def.id, { ...def, importance: 0, importancePct: null });
      }
    });

    return Array.from(byId.values());
  }, [topDrivers, s, currentDomain]);

  const staticPresets = DOMAIN_STRATEGIC_PRESETS[currentDomain] || DOMAIN_STRATEGIC_PRESETS['upi'];

  const dynamicPresets = useMemo(() => {
    if (!hypotheses || !Array.isArray(hypotheses)) return [];
    return hypotheses.map(h => parseHypothesisToPreset(h, currentDomain));
  }, [hypotheses, currentDomain]);

  const allPresets = useMemo(() => {
    let combined = [...dynamicPresets, ...staticPresets];
    const ltvTier = { 'At Risk': 10, 'Needs Attention': 9, 'Champions': 8, 'Loyalists': 7, 'Hibernating': 5, 'Promising': 4, 'New': 3 };
    combined.sort((a, b) => (ltvTier[b.segment] || 0) - (ltvTier[a.segment] || 0));
    return combined.slice(0, 5);
  }, [dynamicPresets, staticPresets]);

  const campaigns = DEFAULT_CAMPAIGNS;

  const targetSegmentOrSegment = (pSeg) => {
    if (segmentNames.includes(pSeg)) return pSeg;
    if (segment && segmentNames.includes(segment)) return segment;
    if (pSeg === 'Needs Attention' && segmentNames.includes('About to Sleep')) return 'About to Sleep';
    if (pSeg === 'Needs Attention' && segmentNames.includes('At Risk')) return 'At Risk';
    return segmentNames[0] || '';
  };

  const selectPreset = (preset) => {
    setActivePreset(preset);
    setActiveCampaign(null);
    const targetSeg = targetSegmentOrSegment(preset.segment);
    if (targetSeg) setSegment(targetSeg);
    setFeature(preset.feature);
    setDelta(preset.delta);
    runSimulation(preset.feature, preset.delta, targetSeg, preset);
  };

  const selectCampaign = (campaign) => {
    setActiveCampaign(campaign);
    setActivePreset(null);
    setFeature(campaign.feature);
    setDelta(campaign.delta);
  };

  const runSimulation = async (overrideFeature, overrideDelta, overrideSegment, overrideAction) => {
    const sName = overrideSegment !== undefined ? overrideSegment : segment;
    if (!sName) return;
    if (sliderDebounceRef.current) {
      clearTimeout(sliderDebounceRef.current);
      sliderDebounceRef.current = null;
    }
    const requestId = ++simRequestIdRef.current;
    setLoading(true);
    setSimError(null);
    setRoiExplanation(null);
    const f = overrideFeature || feature;
    const d = overrideDelta !== undefined ? overrideDelta : delta;

    try {
      const payload = { segment: sName, feature: f, delta_pct: d };
      if (activeDatasetKey) payload.dataset_key = activeDatasetKey;
      const r = await axios.post(`${API_URL}/whatif`, payload);
      if (simRequestIdRef.current !== requestId) return;
      const resData = r.data;
      setResult(resData);
      if (onSimulationResult) onSimulationResult(resData);
      setAbTest(null);

      // Compute ROI metrics using the exact action context active for this simulation
      const churnImprov = (resData.original_churn - resData.simulated_churn) * 100;
      const sData = segChurn?.find(s => s.segment === sName);
      const ltv = Math.round(sData?.est_ltv || (sData?.avg_monetary ? sData.avg_monetary * 3 : 0));
      const backendCost = sData?.intervention_cost || 150;

      const activeC = overrideAction !== undefined ? overrideAction : (activeCampaign || activePreset);
      const cost = Math.round(
        activeC ? activeC.costPerUser * resData.users_affected : backendCost * resData.users_affected
      );
      const rawLtvGained = resData.simulated_churn > resData.original_churn && resData.ltv_loss !== undefined
        ? -resData.ltv_loss
        : (resData.ltv_saved !== undefined
          ? resData.ltv_saved
          : ltv * (churnImprov / 100) * resData.users_affected);
      const roundedLtv = Math.round(rawLtvGained);
      const ltvGained = Object.is(roundedLtv, -0) || roundedLtv === 0 ? 0 : roundedLtv;
      const profitable = ltvGained >= cost;

      try {
        const explainR = await axios.post(`${API_URL}/explain-roi`, {
          segment: sName,
          feature: f,
          delta_pct: d,
          original_churn: resData.original_churn,
          simulated_churn: resData.simulated_churn,
          users_affected: resData.users_affected,
          cost: cost,
          ltv_gained: ltvGained,
          is_profitable: profitable
        });
        if (simRequestIdRef.current !== requestId) return;
        setRoiExplanation(explainR.data.explanation);
        if (profitable) {
          confetti({
            particleCount: 80,
            spread: 50,
            origin: { y: 0.65 },
            colors: ['#10b981', '#34d399', '#6366f1']
          });
        }
      } catch (ex) {
        if (simRequestIdRef.current !== requestId) return;
        console.error('LLM Explanation error', ex);
      }

    } catch (e) {
      if (simRequestIdRef.current !== requestId) return;
      console.error('Simulation error', e);
      const detail = e?.response?.data?.detail;
      setSimError(
        typeof detail === 'string' && detail.trim()
          ? detail
          : 'Could not run What-If simulation right now. Ensure the backend server is awake and retry.'
      );
    } finally {
      if (simRequestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  };

  const generateAbTest = () => {
    if (!result) return;
    const sampleSize = Math.max(100, Math.ceil(result.users_affected * 0.2));
    const duration = result.recommended_duration_days || 14;
    setAbTest({
      sampleSize,
      duration,
      confidence: result.recommended_confidence_pct || 95
    });
  };

  const churnImprovement = result ? (result.original_churn - result.simulated_churn) * 100 : 0;
  const churnOutcome = Math.abs(churnImprovement) < 0.001
    ? 'neutral'
    : (churnImprovement > 0 ? 'positive' : 'negative');

  const segData = segChurn?.find(s => s.segment === segment);
  const avgLTV = Math.round(segData?.est_ltv || (segData?.avg_monetary ? segData.avg_monetary * 3 : 0));
  const backendCostPerUser = segData?.intervention_cost || 150;

  const activePresetOrCampaign = activeCampaign || activePreset;
  // Math.round prevents floating-point artefacts like ₹5,27,567.29 in display
  const interventionCost = Math.round(
    activePresetOrCampaign
      ? activePresetOrCampaign.costPerUser * (result?.users_affected || 0)
      : backendCostPerUser * (result?.users_affected || 0)
  );
  const heroRevenueAmount = result
    ? (churnOutcome === 'negative'
      ? Math.round(result.revenue_loss || 0)
      : Math.round(result.revenue_saved || 0))
    : 0;
  const rawPredictedLtv = result
    ? (churnOutcome === 'negative' && result.ltv_loss !== undefined
      ? -Math.round(result.ltv_loss)
      : (result.ltv_saved !== undefined
        ? Math.round(result.ltv_saved)
        : Math.round(avgLTV * (churnImprovement / 100) * result.users_affected)))
    : 0;
  const predictedLTVGained = Object.is(rawPredictedLtv, -0) || rawPredictedLtv === 0 ? 0 : rawPredictedLtv;
  const netReturnAfterCost = predictedLTVGained - interventionCost;
  const isProfitable = predictedLTVGained >= interventionCost;

  const rawAbsImpact = result ? Math.abs(result.absolute_reduction || churnImprovement) : 0;
  const impactDecimals = rawAbsImpact > 0 && rawAbsImpact < 0.1 ? 2 : 1;

  return (
    <div>
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Sliders size={17} style={{ color: '#8b5cf6' }} />
          <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Test What Happens</h2>
        </div>
        <div className="whatif-mode-toggle">
          <button
            className={`whatif-mode-btn ${mode === 'presets' ? 'active' : ''}`}
            onClick={() => {
              invalidatePendingSimulation();
              setMode('presets');
              setResult(null);
              setRoiExplanation(null);
              setAbTest(null);
              setSimError(null);
            }}
          >
            AI Strategic Presets
          </button>
          <button
            className={`whatif-mode-btn ${mode === 'campaign' ? 'active' : ''}`}
            onClick={() => {
              invalidatePendingSimulation();
              setMode('campaign');
              setResult(null);
              setRoiExplanation(null);
              setAbTest(null);
              setSimError(null);
            }}
          >
            Campaigns
          </button>
          <button
            className={`whatif-mode-btn ${mode === 'manual' ? 'active' : ''}`}
            onClick={() => {
              invalidatePendingSimulation();
              setMode('manual');
              setActivePreset(null);
              setActiveCampaign(null);
              setResult(null);
              setRoiExplanation(null);
              setAbTest(null);
              setSimError(null);
            }}
          >
            Manual
          </button>
        </div>
      </div>
      <p style={{ fontSize: '0.76rem', color: '#64748b', marginBottom: '0.8rem', marginTop: '-0.15rem' }}>
        Simulate business interventions and see predicted churn impact in real-time
      </p>

      {/* Target Segment Selector */}
      <div style={{ marginBottom: '0.8rem' }}>
        <label style={{ display: 'block', fontSize: '0.69rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.3rem' }}>
          Customer Group
        </label>
        <select
          value={segment}
          onChange={e => {
            const newSeg = e.target.value;
            invalidatePendingSimulation();
            setSegment(newSeg);
            // Clear stale result immediately so old segment's insight isn't shown
            setResult(null);
            setSimError(null);
            setRoiExplanation(null);
            setAbTest(null);
            if (newSeg) runSimulation(feature, delta, newSeg);
          }}
          className="select-dataset"
          style={{ minWidth: 'min(100%, 210px)', fontSize: '0.8rem', padding: '0.45rem 2.1rem 0.45rem 0.75rem' }}
        >
          <option value="">Select Persona...</option>
          {segmentNames.map(sName => (
            <option key={sName} value={sName}>
              {PERSONA_DEFINITIONS[sName]?.label || sName} ({sName})
            </option>
          ))}
        </select>
      </div>

      {/* Persona Description Box */}
      {segment && PERSONA_DEFINITIONS[segment] && (
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          style={{
            marginBottom: '0.9rem',
            padding: '0.62rem 0.78rem',
            background: 'rgba(99,102,241,0.04)',
            borderLeft: '3px solid var(--primary)',
            borderRadius: '0 8px 8px 0',
            fontSize: '0.77rem'
          }}
        >
          <div style={{ fontWeight: 800, color: 'var(--primary)', marginBottom: '0.15rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem' }}>
            <Users size={13} /> {PERSONA_DEFINITIONS[segment].label}
          </div>
          <div style={{ color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            {PERSONA_DEFINITIONS[segment][currentDomain] || PERSONA_DEFINITIONS[segment].description}
          </div>
        </motion.div>
      )}

      {/* Mode Views */}
      <AnimatePresence mode="wait">
        {mode === 'presets' ? (
          <motion.div key="presets" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <p style={{ fontSize: '0.74rem', color: '#64748b', marginBottom: '0.75rem', marginTop: '-0.25rem', lineHeight: 1.4 }}>
              <Sparkles size={12} style={{ color: 'var(--primary)', display: 'inline', verticalAlign: 'middle', marginRight: '0.25rem' }} />
              <strong>AI Strategic Recommendations:</strong> Pre-configured business interventions aligned with Finsight's active churn hypotheses. Click any card to simulate predicted recovery.
            </p>
            <div className="campaign-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 205px), 1fr))', gap: '0.7rem' }}>
              {allPresets.map((p) => {
                const Icon = p.icon || Sparkles;
                const isActive = activePreset?.id === p.id;
                return (
                  <motion.button
                    key={p.id}
                    className={`campaign-card ${isActive ? 'campaign-card--active' : ''}`}
                    onClick={() => selectPreset(p)}
                    whileHover={{ scale: 1.01, y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    style={{
                      textAlign: 'left',
                      alignItems: 'flex-start',
                      padding: '0.85rem 0.9rem',
                      minHeight: '126px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      borderWidth: '1.5px',
                      borderColor: isActive ? 'var(--primary)' : 'var(--border)',
                      background: isActive ? 'rgba(99, 102, 241, 0.03)' : 'var(--bg-card)'
                    }}
                  >
                    <div style={{ width: '100%' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', width: '100%', marginBottom: '0.4rem' }}>
                        <div className="campaign-card-icon" style={{ margin: 0, width: 30, height: 30, flexShrink: 0 }}><Icon size={14} /></div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                          <span className="badge" style={{
                            background: isActive ? 'rgba(99,102,241,0.1)' : 'rgba(99,102,241,0.06)',
                            color: 'var(--primary)',
                            fontSize: '0.58rem',
                            padding: '0.12rem 0.4rem',
                            textTransform: 'uppercase',
                            fontWeight: 800
                          }}>
                            {p.badge}
                          </span>
                          {isActive && (
                            <span
                              className="campaign-card-check"
                              style={{ position: 'static', lineHeight: 1 }}
                              aria-label="Selected preset"
                            >
                              ✓
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="campaign-card-label" style={{ fontSize: '0.8rem', fontWeight: 800, marginBottom: '0.2rem' }}>{p.title}</div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', margin: '0.3rem 0 0.4rem' }}>
                        {(() => {
                          const resolvedSeg = targetSegmentOrSegment(p.segment) || p.segment;
                          return (
                            <span style={{ fontSize: '0.64rem', fontWeight: 700, padding: '0.08rem 0.32rem', borderRadius: '4px', background: 'rgba(245,158,11,0.08)', color: '#d97706', border: '1px solid rgba(245,158,11,0.15)' }}>
                              Target: {PERSONA_DEFINITIONS[resolvedSeg]?.label || resolvedSeg}
                            </span>
                          );
                        })()}
                        <span style={{ fontSize: '0.64rem', fontWeight: 700, padding: '0.08rem 0.32rem', borderRadius: '4px', background: 'rgba(16,185,129,0.08)', color: '#059669', border: '1px solid rgba(16,185,129,0.15)' }}>
                          {FEATURE_LABEL_MAP[p.feature] || p.feature} {p.delta > 0 ? '+' : ''}{p.delta}%
                        </span>
                      </div>

                      <div className="campaign-card-desc" style={{ fontSize: '0.69rem', color: 'var(--text-secondary)', lineHeight: 1.38, marginTop: '0.2rem' }}>
                        {p.description}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
            {activePreset && (
              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.85rem', alignItems: 'center' }}>
                <button
                  className="btn-primary"
                  onClick={() => selectPreset(activePreset)}
                  disabled={loading}
                  style={{ flex: 1, justifyContent: 'center', padding: '0.48rem 0.9rem', fontSize: '0.78rem' }}
                >
                  <Play size={14} />{loading ? 'Running Simulation...' : `Re-run "${activePreset.title}" Preset`}
                </button>
              </div>
            )}
          </motion.div>
        ) : mode === 'campaign' ? (
          <motion.div key="campaign" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <div className="campaign-grid">
              {campaigns.map((c) => {
                const Icon = c.icon;
                const isActive = activeCampaign?.id === c.id;
                return (
                  <motion.button
                    key={c.id}
                    className={`campaign-card ${isActive ? 'campaign-card--active' : ''}`}
                    onClick={() => selectCampaign(c)}
                    whileHover={{ scale: 1.01, y: -1 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="campaign-card-icon"><Icon size={16} /></div>
                    <div className="campaign-card-label">{c.label}</div>
                    <div className="campaign-card-desc">{c.description}</div>
                    {isActive && <div className="campaign-card-check">✓</div>}
                  </motion.button>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.8rem', alignItems: 'center' }}>
              <button
                className="btn-primary"
                onClick={() => activeCampaign && runSimulation(activeCampaign.feature, activeCampaign.delta, undefined, activeCampaign)}
                disabled={loading || !segment || !activeCampaign}
                style={{ flex: 1, justifyContent: 'center', padding: '0.48rem 0.9rem', fontSize: '0.78rem' }}
              >
                <Play size={14} />{loading ? 'Simulating...' : `Run "${activeCampaign?.label || 'Campaign'}"`}
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="manual" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <div className="whatif-controls">
              <div className="whatif-control-group">
                <label>What to Change</label>
                <select
                  value={feature}
                  onChange={e => {
                    setFeature(e.target.value);
                    setActivePreset(null);
                    setActiveCampaign(null);
                    if (segment) runSimulation(e.target.value, delta, segment, null);
                  }}
                  className="select-dataset"
                  style={{ fontSize: '0.8rem', padding: '0.45rem 2.1rem 0.45rem 0.75rem', width: '100%' }}
                >
                  {datasetFeatures.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.label} {f.importancePct ? `(${f.importancePct})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="whatif-control-group">
                <label>Change: <strong>{delta > 0 ? '+' : ''}{delta}%</strong></label>
                <input
                  type="range" min={-50} max={100} value={delta}
                  onChange={e => {
                    const nextDelta = Number(e.target.value);
                    setDelta(nextDelta);
                    setActivePreset(null);
                    setActiveCampaign(null);
                    if (segment) {
                      if (sliderDebounceRef.current) clearTimeout(sliderDebounceRef.current);
                      sliderDebounceRef.current = setTimeout(() => {
                        sliderDebounceRef.current = null;
                        runSimulation(feature, nextDelta, segment, null);
                      }, 140);
                    }
                  }}
                  style={{ width: '100%', accentColor: '#6366f1' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#596579' }}>
                  <span>-50%</span><span>0%</span><span>+100%</span>
                </div>
              </div>
              <button
                className="btn-primary"
                onClick={() => {
                  setActivePreset(null);
                  setActiveCampaign(null);
                  runSimulation(feature, delta, segment, null);
                }}
                disabled={loading || !segment}
                style={{ height: 'fit-content', alignSelf: 'flex-end', padding: '0.48rem 0.9rem', fontSize: '0.78rem' }}
              >
                <Play size={14} />{loading ? 'Checking...' : 'See Result'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Outcome Cards */}
      {simError && (
        <div
          role="alert"
          style={{
            marginTop: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '0.5rem',
            background: 'rgba(190, 18, 60, 0.08)',
            border: '1px solid rgba(190, 18, 60, 0.28)',
            color: '#9f1239',
            fontSize: '0.82rem',
            fontWeight: 600,
          }}
        >
          {simError}
        </div>
      )}

      <AnimatePresence>
        {result && (
          <motion.div
            className="whatif-results"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <FormulaTooltip
              formula="(Original Churn - Simulated Churn) × Segment Exposure (Monetary Velocity × Risk Window, capped at Total Spend)"
              color="#ffffff"
              title="Revenue Computation"
            >
              <motion.div
                className="impact-hero-card"
                initial={{ scale: 0.88, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                style={{
                  background: churnOutcome === 'positive'
                    ? 'linear-gradient(135deg, #10b981, #059669)'
                    : (churnOutcome === 'negative'
                      ? 'linear-gradient(135deg, #f43f5e, #e11d48)'
                      : 'linear-gradient(135deg, #64748b, #475569)'),
                  boxShadow: churnOutcome === 'positive'
                    ? '0 8px 32px rgba(16, 185, 129, 0.35)'
                    : (churnOutcome === 'negative'
                      ? '0 8px 32px rgba(244, 63, 94, 0.35)'
                      : '0 8px 32px rgba(100, 116, 139, 0.35)'),
                  cursor: 'help'
                }}
              >
                <div className="impact-hero-icon">₹</div>
                <div className="impact-hero-label">
                  {churnOutcome === 'positive'
                    ? 'Estimated Money Saved'
                    : (churnOutcome === 'negative'
                      ? (heroRevenueAmount > 0 ? 'Potential Revenue Loss' : 'Spend-Weighted Exposure Flat')
                      : 'No Revenue Impact')}
                </div>
                <div className="impact-hero-value">
                  <AnimatedNumber value={heroRevenueAmount} prefix="₹" decimals={0} />
                </div>
                <div className="impact-hero-sub">
                  {churnOutcome === 'positive'
                    ? `with this intervention · ${result.users_affected} users protected`
                    : (churnOutcome === 'negative'
                      ? (heroRevenueAmount > 0
                        ? `due to churn increase · ${result.users_affected} users at higher risk`
                        : `high-spend accounts held steady despite +${Math.abs(churnImprovement).toFixed(1)}% avg risk`)
                      : `no predicted change in churn for ${result.users_affected} users`
                    )}
                </div>
              </motion.div>
            </FormulaTooltip>

            {/* Metric Cards Row */}
            <div className="whatif-metrics-grid">
              <FormulaTooltip formula="Base churn rate for this segment before any modification.">
                <div className="whatif-card" style={{ cursor: 'help', height: '100%' }}>
                  <div className="whatif-card-label">Original Churn</div>
                  <div className="whatif-card-value" style={{ color: '#f43f5e' }}>
                    <AnimatedNumber value={(result.original_churn * 100)} suffix="%" decimals={1} />
                  </div>
                </div>
              </FormulaTooltip>
              <ArrowRight className="whatif-metrics-arrow" size={17} style={{ color: '#596579', alignSelf: 'center' }} aria-hidden="true" />
              <FormulaTooltip formula="New churn rate predicted after applying the feature delta.">
                <div className="whatif-card" style={{ cursor: 'help', height: '100%' }}>
                  <div className="whatif-card-label">Simulated Churn</div>
                  <div className="whatif-card-value" style={{ color: result.simulated_churn < result.original_churn ? '#10b981' : '#f43f5e' }}>
                    <AnimatedNumber value={(result.simulated_churn * 100)} suffix="%" decimals={1} />
                  </div>
                </div>
              </FormulaTooltip>

              <FormulaTooltip
                formula="Absolute difference between Original and Simulated churn rates."
                color={churnOutcome === 'positive' ? '#10b981' : (churnOutcome === 'negative' ? '#f43f5e' : '#64748b')}
              >
                <div
                  className={`whatif-card whatif-card--highlight ${churnOutcome === 'positive'
                    ? 'whatif-card--green'
                    : (churnOutcome === 'negative' ? 'whatif-card--red' : '')
                    }`}
                  style={{
                    cursor: 'help',
                    height: '100%',
                    border: churnOutcome === 'neutral' ? '1px solid rgba(100, 116, 139, 0.2)' : undefined,
                    background: churnOutcome === 'neutral' ? 'rgba(100, 116, 139, 0.05)' : undefined
                  }}
                >
                  <div className="whatif-card-label">
                    <TrendingDown size={13} /> Absolute Churn Impact
                  </div>
                  <div className="whatif-card-value" style={{ color: churnOutcome === 'positive' ? '#10b981' : (churnOutcome === 'negative' ? '#f43f5e' : '#64748b') }}>
                    <AnimatedNumber value={rawAbsImpact} suffix="%" decimals={impactDecimals} />
                  </div>
                  <div style={{
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    color: churnOutcome === 'positive' ? '#10b981' : (churnOutcome === 'negative' ? '#f43f5e' : '#64748b'),
                    marginTop: '0.18rem',
                    textTransform: 'uppercase'
                  }}>
                    {churnOutcome === 'positive'
                      ? '▼ Drop (Improved)'
                      : (churnOutcome === 'negative' ? '▲ Increase (Worsened)' : '▶ No Change (Neutral)')}
                  </div>
                </div>
              </FormulaTooltip>

              <FormulaTooltip formula="Total unique users belonging to the selected segment.">
                <div className="whatif-card" style={{ cursor: 'help', height: '100%' }}>
                  <div className="whatif-card-label"><Users size={13} /> Users Affected</div>
                  <div className="whatif-card-value">
                    <AnimatedNumber value={result.users_affected} decimals={0} />
                  </div>
                </div>
              </FormulaTooltip>
            </div>

            {/* Retention ROI CAC vs LTV */}
            <FormulaTooltip
              formula="Net ROI = 365-Day LTV Impact - Campaign Cost. LTV Impact = Σ (Churn Delta × Monetary Velocity × 365)"
              color={isProfitable ? '#10b981' : '#f43f5e'}
            >
              <div style={{ marginTop: '0.75rem', background: 'var(--bg-input)', padding: '0.75rem 0.9rem', borderRadius: '0.5rem', border: `1px solid ${isProfitable ? 'rgba(16,185,129,0.3)' : 'rgba(244,63,94,0.3)'}`, cursor: 'help' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem' }}>
                    <DollarSign size={14} style={{ color: isProfitable ? '#10b981' : '#f43f5e' }} /> Retention ROI (CAC vs LTV)
                  </strong>
                  <span style={{ fontSize: '0.64rem', fontWeight: 800, color: isProfitable ? '#10b981' : '#f43f5e', background: isProfitable ? 'rgba(16,185,129,0.1)' : 'rgba(244,63,94,0.1)', padding: '0.16rem 0.45rem', borderRadius: '1rem' }}>
                    {isProfitable ? 'HIGH ROI' : 'LOW ROI / NON-PROFITABLE'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.45rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  <span>Total Campaign Cost: <strong style={{ color: '#f43f5e' }}>₹{interventionCost.toLocaleString('en-IN')}</strong></span>
                  <span>
                    {predictedLTVGained < 0 ? '365d LTV Impact: ' : '365d LTV Saved: '}
                    <strong style={{ color: predictedLTVGained >= 0 ? '#10b981' : '#f43f5e' }}>
                      {predictedLTVGained < 0 ? `-₹${Math.abs(predictedLTVGained).toLocaleString('en-IN')}` : `₹${predictedLTVGained.toLocaleString('en-IN')}`}
                    </strong>
                  </span>
                  <span>
                    Net Return: <strong style={{ color: netReturnAfterCost >= 0 ? '#10b981' : '#f43f5e' }}>
                      {netReturnAfterCost < 0 ? `-₹${Math.abs(netReturnAfterCost).toLocaleString('en-IN')}` : `₹${netReturnAfterCost.toLocaleString('en-IN')}`}
                    </strong>
                  </span>
                </div>
                <div style={{ marginTop: '0.4rem', fontSize: '0.71rem', fontWeight: 600, color: isProfitable ? '#059669' : '#e11d48' }}>
                  {isProfitable
                    ? 'System Action: Profitable to retain. The value of users saved exceeds intervention cost.'
                    : 'System Action: Flagged. The cost of this intervention is higher than the expected LTV recovery.'}
                </div>
              </div>
            </FormulaTooltip>

            {roiExplanation && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                style={{ marginTop: '0.75rem', background: 'rgba(99,102,241,0.05)', border: '1px dashed rgba(99,102,241,0.3)', padding: '0.7rem 0.85rem', borderRadius: '0.5rem', display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}
              >
                <div style={{ background: 'var(--primary)', padding: '0.22rem', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Zap size={12} color="#fff" />
                </div>
                <div>
                  <div style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.18rem' }}>AI Strategic Analysis</div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', lineHeight: 1.45, fontWeight: 500 }}>
                    {roiExplanation}
                  </div>
                </div>
              </motion.div>
            )}

            <div className="whatif-recommendation" style={{ marginTop: '0.75rem', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.35rem' }}>
                <strong style={{ fontSize: '0.76rem' }}>What We Recommend:</strong>
                <span style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--primary)', background: 'rgba(99,102,241,0.1)', padding: '0.12rem 0.45rem', borderRadius: '1rem' }}>
                  MODEL EVIDENCE: {(result.feature_importance * 100).toFixed(1)}%
                </span>
              </div>
              {result.recommendation}
              <div style={{ marginTop: '0.55rem', height: '4px', background: 'rgba(0,0,0,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${result.feature_importance * 100}%` }}
                  style={{ height: '100%', background: 'var(--primary)', borderRadius: '2px' }}
                />
              </div>
              <div style={{ fontSize: '0.67rem', color: '#596579', marginTop: '0.28rem', fontStyle: 'italic' }}>
                *This simulation is grounded in features that contribute {(result.feature_importance * 100).toFixed(1)}% to the model's decision-making logic.
              </div>
            </div>

            {/* Model Transparency Note */}
            {result.model_limitation_note && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  marginTop: '0.65rem',
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  gap: '0.45rem',
                  alignItems: 'flex-start'
                }}
              >
                <span style={{ fontSize: '0.9rem', flexShrink: 0 }}>⚠️</span>
                <div>
                  <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#b45309', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.15rem' }}>
                    Model Transparency Note
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {result.model_limitation_note}
                  </div>
                </div>
              </motion.div>
            )}

            {/* A/B Test Simulator */}
            <div style={{ marginTop: '0.9rem' }}>
              {!abTest ? (
                <button className="btn-outline" onClick={generateAbTest} style={{ width: '100%', justifyContent: 'center', borderStyle: 'dashed', fontSize: '0.78rem', padding: '0.48rem 0.85rem' }}>
                  <FlaskConical size={14} /> Design A/B Test for this Hypothesis
                </button>
              ) : (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.05), rgba(16,185,129,0.05))', border: '1px solid rgba(99,102,241,0.2)', padding: '0.8rem', borderRadius: '0.5rem' }}>
                  <h4 style={{ margin: '0 0 0.35rem 0', display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#6366f1', fontSize: '0.82rem' }}>
                    <FlaskConical size={14} /> Recommended A/B Test Design
                  </h4>
                  <p style={{ fontSize: '0.75rem', margin: 0, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    To achieve <strong>{abTest.confidence}% statistical significance</strong>, test this intervention on a random holdout group of <strong>{abTest.sampleSize.toLocaleString('en-IN')} users</strong> (Control) vs <strong>{abTest.sampleSize.toLocaleString('en-IN')} users</strong> (Variant). Run the experiment for <strong>{abTest.duration} days</strong> to account for weekly seasonality.
                  </p>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
