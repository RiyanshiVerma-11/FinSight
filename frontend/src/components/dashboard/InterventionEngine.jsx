import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Target, Zap, RefreshCw, TrendingUp, ShieldAlert, CheckCircle2, Info } from 'lucide-react';
import FormulaTooltip from '../ui/FormulaTooltip';
import { PERSONA_DEFINITIONS, SEGMENT_COLORS } from '../../utils/constants';

let API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
if (API_URL && !API_URL.startsWith('http')) {
  API_URL = `https://${API_URL}`;
}

export default function InterventionEngine({ segments, segChurn, domain, datasetKey }) {
  const segmentList = segments ? Object.entries(segments) : [];
  const [interventions, setInterventions] = useState(null);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState('');
  const [fetchError, setFetchError] = useState(null);
  const [approvedAll, setApprovedAll] = useState(false);
  const activeDatasetKey = datasetKey || '';

  const fetchInterventions = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const url = activeDatasetKey
        ? `${API_URL}/interventions?dataset=${encodeURIComponent(activeDatasetKey)}`
        : `${API_URL}/interventions`;
      const r = await axios.get(url);
      setInterventions(r.data.interventions || []);
      setSource(r.data.source || 'rule_based');
    } catch (e) {
      console.error('Interventions fetch failed:', e);
      setInterventions(null);
      setFetchError('Using built-in rules (live backend interventions unavailable right now).');
    }
    setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const url = activeDatasetKey
          ? `${API_URL}/interventions?dataset=${encodeURIComponent(activeDatasetKey)}`
          : `${API_URL}/interventions`;
        const r = await axios.get(url);
        if (!cancelled) {
          setInterventions(r.data.interventions || []);
          setSource(r.data.source || 'rule_based');
        }
      } catch (e) {
        console.error('Interventions fetch failed:', e);
        if (!cancelled) {
          setInterventions(null);
          setFetchError('Using built-in rules (live backend interventions unavailable right now).');
        }
      }
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [domain, activeDatasetKey, segments]);

  return (
    <div style={{ padding: '0.25rem 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <div style={{ background: 'rgba(245,158,11,0.1)', padding: '0.4rem', borderRadius: '8px' }}>
          <Zap size={18} style={{ color: '#f59e0b' }} />
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Cost &amp; Return Planner</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '0.64rem', fontWeight: 700,
              background: source === 'llm' ? '#4338ca' : '#f1f5f9',
              color: source === 'llm' ? '#fff' : '#475569', padding: '0.12rem 0.45rem', borderRadius: '999px',
              border: source === 'llm' ? 'none' : '1px solid #cbd5e1'
            }}>{source === 'llm' ? 'AI-Assisted' : 'Auto-Calculated'}</span>
            <span style={{ fontSize: '0.72rem', color: '#596579', fontWeight: 500 }}>Budget adjusts automatically to customer value.</span>
          </div>
        </div>
        <button className="btn-outline" onClick={fetchInterventions} disabled={loading}
          style={{ marginLeft: 'auto', fontSize: '0.72rem', padding: '0.38rem 0.78rem', borderRadius: '8px' }}>
          <RefreshCw size={13} className={loading ? 'spin' : ''} style={{ marginRight: '0.35rem' }} /> {loading ? 'Re-Calibrating...' : 'Refresh AI'}
        </button>
      </div>

      <div className="intervention-table-wrap" style={{ border: '1px solid var(--border)', borderRadius: '12px', overflowX: 'auto', background: '#fff', minWidth: 0 }}>
        {fetchError && (
          <div style={{ padding: '0.5rem 0.85rem', background: 'rgba(245, 158, 11, 0.08)', borderBottom: '1px solid rgba(245, 158, 11, 0.25)', fontSize: '0.74rem', color: '#92400e', fontWeight: 600 }}>
            {fetchError}
          </div>
        )}
        <table className="intervention-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border)' }}>
              <th scope="col" style={{ padding: '0.6rem 0.75rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>Customer Group</th>
              <th scope="col" style={{ padding: '0.6rem 0.75rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>Users</th>
              <th scope="col" style={{ padding: '0.6rem 0.75rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>
                <FormulaTooltip formula="Estimated money at risk for this customer group." color="#b45309">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'help' }}>
                    Money at Risk <Info size={12} />
                  </div>
                </FormulaTooltip>
              </th>
              <th scope="col" style={{ padding: '0.6rem 0.75rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>What to Do</th>
              <th scope="col" style={{ padding: '0.6rem 0.75rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>
                <FormulaTooltip formula="Expected value saved for every ₹1 spent on offers." color="#047857">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'help' }}>
                    Expected Return <Info size={12} />
                  </div>
                </FormulaTooltip>
              </th>
            </tr>
          </thead>
          <tbody>
            {segmentList.map(([seg, count], i) => {
              const segData = segChurn?.find(s => s.segment === seg);
              const dynIntervention = interventions?.find(item => item.segment === seg || item.persona === seg);
              const churnPct = segData ? (segData.avg_churn * 100).toFixed(1) : '—';

              const estLtv = Math.round(segData?.est_ltv ?? 1000);
              const cost = Math.round(segData?.intervention_cost ?? 150);
              const atRiskAmount = segData?.total_revenue_at_risk !== undefined
                ? Number(segData.total_revenue_at_risk)
                : ((segData?.avg_churn || 0) * estLtv * (count || 0));
              const isProfitable = segData?.is_profitable ?? (estLtv > cost);
              const roiColor = isProfitable ? '#10b981' : '#f43f5e';
              const personaName = PERSONA_DEFINITIONS[seg]?.label || seg;

              // Segment-aware fallback problem description
              const SEGMENT_PROBLEM_MAP = {
                'Champions': churnPct !== '—' ? `Stable (${churnPct}%) — protect & grow` : 'Stable — protect & grow',
                'Loyalists': churnPct !== '—' ? `Stable (${churnPct}%) — protect & grow` : 'Stable — protect & grow',
                'Promising': churnPct !== '—' ? `Watch (${churnPct}%) — nurture cadence` : 'Watch — nurture cadence',
                'At Risk': churnPct !== '—' ? `High churn risk (${churnPct}%) — urgent` : 'High churn risk — urgent',
                'Hibernating': churnPct !== '—' ? `Dormant (${churnPct}%) — re-engage needed` : 'Dormant — re-engage needed',
                'Needs Attention': churnPct !== '—' ? `Irregular (${churnPct}%) — friction present` : 'Irregular — friction present',
                'About to Sleep': churnPct !== '—' ? `Fading (${churnPct}%) — early intervention` : 'Fading — early intervention',
                'New': churnPct !== '—' ? `Early (${churnPct}%) — onboarding phase` : 'Early — onboarding phase',
              };
              const SEGMENT_ACTION_MAP = {
                'Champions': 'VIP concierge + exclusive reward tier',
                'Loyalists': 'Loyalty tier upgrade + cross-sell premium products',
                'Promising': 'Onboarding nudge + early loyalty reward',
                'At Risk': 'Urgent win-back offer + personalised outreach',
                'Hibernating': 'High-value re-engagement incentive campaign',
                'Needs Attention': 'Friction audit + targeted UX improvement',
                'About to Sleep': 'Personalized win-back sequence',
                'New': 'Second-purchase incentive + guided onboarding',
              };
              const avgSegChurn = Number(segData?.avg_churn || 0);
              const problem = dynIntervention?.problem
                || (avgSegChurn >= 0.35
                  ? `Urgent: ${churnPct}% may leave`
                  : avgSegChurn >= 0.12
                    ? `Elevated (${churnPct}%) — win-back needed`
                    : avgSegChurn >= 0.04
                      ? `Watch (${churnPct}%) — monitor activity`
                      : (SEGMENT_PROBLEM_MAP[seg] || `Healthy (${churnPct}% risk)`));
              let action = dynIntervention?.action
                || (isProfitable
                  ? (SEGMENT_ACTION_MAP[seg] || 'Targeted retention campaign')
                  : 'Minimize Loss / Debt Recovery');
              const interventionColor = SEGMENT_COLORS[seg] || '#6366f1';

              return (
                <motion.tr
                  key={seg}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  style={{ borderBottom: '1px solid #f1f5f9' }}
                >
                  <td style={{ padding: '0.72rem 0.75rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.84rem' }}>{personaName}</span>
                        <FormulaTooltip formula={PERSONA_DEFINITIONS[seg]?.[domain] || PERSONA_DEFINITIONS[seg]?.description || "Strategic segment based on user behavior."}>
                          <Info size={12} style={{ color: '#596579', cursor: 'help' }} />
                        </FormulaTooltip>
                      </div>
                      <span style={{ fontSize: '0.67rem', color: '#596579', fontWeight: 700, textTransform: 'uppercase' }}>{seg}</span>
                    </div>
                  </td>
                  <td style={{ padding: '0.72rem 0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.84rem' }}>{count?.toLocaleString()}</span>
                      <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600 }}>Profiles</span>
                    </div>
                  </td>
                  <td style={{ padding: '0.72rem 0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
                      <ShieldAlert size={13} style={{ color: segData?.avg_churn > 0.35 ? '#f43f5e' : '#f59e0b', marginTop: '0.18rem', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontSize: '0.77rem', color: '#1e293b', fontWeight: 700 }}>{problem}</div>
                        <div style={{ fontSize: '0.7rem', color: '#596579', fontWeight: 600, marginTop: '0.08rem' }}>
                          At risk: ₹{atRiskAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '0.72rem 0.75rem' }}>
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: '0.4rem',
                      background: `${interventionColor}10`, borderRadius: '8px',
                      padding: '0.36rem 0.65rem', width: 'fit-content',
                      border: `1px solid ${interventionColor}20`
                    }}>
                      <Target size={13} style={{ color: interventionColor, flexShrink: 0 }} />
                      <span style={{ fontSize: '0.76rem', fontWeight: 700, color: interventionColor }}>{action}</span>
                    </div>
                  </td>
                  <td style={{ padding: '0.72rem 0.75rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: '0.28rem',
                        fontSize: '0.66rem', fontWeight: 800,
                        color: roiColor,
                        background: `${roiColor}10`,
                        padding: '0.18rem 0.5rem',
                        borderRadius: '20px',
                        border: `1px solid ${roiColor}20`,
                        marginBottom: '0.28rem'
                      }}>
                        {isProfitable ? <TrendingUp size={11} /> : <CheckCircle2 size={11} />}
                        {isProfitable ? 'Worth Acting' : 'Keep Costs Low'}
                      </div>
                      <span style={{ fontSize: '0.7rem', color: '#475569', fontWeight: 600 }}>
                        {(() => {
                          if (!isProfitable) return 'Low-cost reminders only';
                          const reductionPct = dynIntervention?.expected_churn_reduction || 15;
                          const expectedReturnPerUser = estLtv * (reductionPct / 100);
                          const roiRatio = (cost > 0) ? (expectedReturnPerUser / cost).toFixed(1) : '1.0';
                          return `Est. return: ${roiRatio}x per ₹1`;
                        })()}
                      </span>
                    </div>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: '1rem', padding: '0.85rem 1rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Info size={16} color="#6366f1" style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
            <strong>AI Strategy:</strong> These recommendations are generated dynamically based on real-time model analysis and market sensitivity.
          </div>
        </div>
        <button
          type="button"
          onClick={() => setApprovedAll((prev) => !prev)}
          style={{
            background: approvedAll ? '#047857' : '#1e293b',
            color: '#fff',
            border: 'none',
            padding: '0.48rem 1rem',
            borderRadius: '8px',
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          {approvedAll ? `✓ Approved (${segmentList.length} Groups)` : 'Approve All Actions'}
        </button>
      </div>
    </div>
  );
}
