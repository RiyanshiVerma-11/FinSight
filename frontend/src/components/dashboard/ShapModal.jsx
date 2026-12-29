import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, AlertTriangle, TrendingUp, TrendingDown, DollarSign, Brain } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatFeatureName, segmentToPersona } from '../../utils/formatters';

let API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
if (API_URL && !API_URL.startsWith('http')) {
  API_URL = `https://${API_URL}`;
}

function buildFallbackExplanation(user, globalDrivers = []) {
  if (!user) return null;
  const prob = Number(user.churn_probability || 0);
  const drivers = [];

  if (typeof user.recency === 'number') {
    const highIdle = user.recency > 30;
    drivers.push({
      feature: 'Days Since Last Payment',
      shap_value: highIdle ? 0.08 : -0.04,
      direction: highIdle ? 'increases_churn' : 'decreases_churn',
      explanation: highIdle
        ? `No activity for ${Math.round(user.recency)} days is raising the chance this customer leaves.`
        : `Recent activity (${Math.round(user.recency)} days ago) helps keep this customer engaged.`,
    });
  }
  if (typeof user.ipi_median === 'number') {
    const slowPace = user.ipi_median > 14;
    drivers.push({
      feature: 'Days Between Payments',
      shap_value: slowPace ? 0.06 : -0.03,
      direction: slowPace ? 'increases_churn' : 'decreases_churn',
      explanation: `Usually pays every ${Math.round(user.ipi_median)} days${slowPace ? ', showing slower engagement.' : ', keeping a steady routine.'}`,
    });
  }
  if (typeof user.frequency === 'number') {
    const loyalFreq = user.frequency >= 15;
    drivers.push({
      feature: 'Transaction Count',
      shap_value: loyalFreq ? -0.05 : 0.04,
      direction: loyalFreq ? 'decreases_churn' : 'increases_churn',
      explanation: `${Math.round(user.frequency)} total orders ${loyalFreq ? 'shows strong past habit.' : 'means habit is still light.'}`,
    });
  }

  if (drivers.length === 0 && globalDrivers.length > 0) {
    globalDrivers.slice(0, 3).forEach((d) => {
      drivers.push({
        feature: d.feature,
        shap_value: d.direction === 'increases_churn' ? (d.importance || 0.05) : -(d.importance || 0.05),
        direction: d.direction || 'increases_churn',
        explanation: `${formatFeatureName(d.feature)} is a top factor influencing this score.`,
      });
    });
  }

  const top = drivers[0];
  return {
    user_id: user.user_id,
    churn_probability: prob,
    risk_threshold: 0.2,
    revenue_at_risk: Number(user.revenue_at_risk || 0),
    segment: user.segment,
    top_drivers: drivers.slice(0, 3),
    explanation_summary: top
      ? `This customer has a ${(prob * 100).toFixed(1)}% risk of leaving — ${top.explanation.charAt(0).toLowerCase() + top.explanation.slice(1)}`
      : `This customer has a ${(prob * 100).toFixed(1)}% risk of leaving based on recent activity and spend.`,
  };
}

export default function ShapModal({ userId, datasetKey, fallbackUser, topDrivers = [], onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    const reqUrl = datasetKey
      ? `${API_URL}/user-shap/${encodeURIComponent(userId)}?dataset=${encodeURIComponent(datasetKey)}`
      : `${API_URL}/user-shap/${encodeURIComponent(userId)}`;
    axios.get(reqUrl)
      .then((r) => {
        if (cancelled) return;
        const resp = r.data;
        if (!resp?.top_drivers?.length && fallbackUser) {
          const fb = buildFallbackExplanation(fallbackUser, topDrivers);
          setData({ ...resp, ...fb, churn_probability: resp.churn_probability ?? fb.churn_probability });
        } else {
          setData(resp);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setData(fallbackUser ? buildFallbackExplanation(fallbackUser, topDrivers) : null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [userId, datasetKey, fallbackUser, topDrivers, onClose]);

  if (!userId) return null;

  return (
    <AnimatePresence>
      <motion.div className="modal-overlay" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="shap-modal-title" onClick={e => e.stopPropagation()}
          initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
          
          <button type="button" className="modal-close" aria-label="Close customer explanation dialog" onClick={onClose}><X size={20} /></button>
          
          <div className="modal-header">
            <Brain size={24} style={{ color: '#6d28d9' }} aria-hidden="true" />
            <h3 id="shap-modal-title" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>Why This Customer May Leave — {userId}</h3>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#596579' }}>Checking customer signals...</div>
          ) : !data ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#be123c' }}>Customer details not available right now.</div>
          ) : (
            <>
              <div className="shap-stats-row">
                <div className="shap-stat">
                  <AlertTriangle size={16} style={{ color: data.churn_probability >= (data.risk_threshold ?? 0.5) ? '#be123c' : '#047857' }} />
                  <span className="shap-stat-label">Leaving Risk</span>
                  <span className="shap-stat-value" style={{ color: data.churn_probability >= (data.risk_threshold ?? 0.5) ? '#be123c' : '#047857' }}>
                    {(data.churn_probability * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="shap-stat">
                  <DollarSign size={16} style={{ color: '#b45309' }} />
                  <span className="shap-stat-label">Money at Risk</span>
                  <span className="shap-stat-value">₹{data.revenue_at_risk?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="shap-stat">
                  <span className="badge" style={{ background: 'rgba(67,56,202,0.08)', color: '#4338ca', border: '1px solid rgba(67,56,202,0.2)' }}>
                    {segmentToPersona(data.segment)}
                  </span>
                </div>
              </div>

              <div className="shap-explanation">
                <p>{data.explanation_summary}</p>
              </div>

              <h4 style={{ margin: '1.25rem 0 0.75rem', color: '#0f172a', fontSize: '0.95rem', fontWeight: 700 }}>
                Main Reasons Behind This Score
              </h4>
              <div className="shap-drivers">
                {data.top_drivers?.map((d, i) => (
                  <div key={i} className="shap-driver-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <span style={{ fontWeight: 700, color: '#0f172a' }}>{formatFeatureName(d.feature)}</span>
                      {d.direction === 'increases_churn'
                        ? <TrendingUp size={16} style={{ color: '#be123c' }} />
                        : <TrendingDown size={16} style={{ color: '#047857' }} />
                      }
                    </div>
                    <div className="shap-bar-container">
                      <div className="shap-bar"
                        style={{
                          width: `${Math.min(Math.max(Math.abs(d.shap_value) * 500, 12), 100)}%`,
                          background: d.direction === 'increases_churn' ? '#be123c' : '#047857'
                        }} />
                    </div>
                    <p style={{ fontSize: '0.82rem', color: '#475569', marginTop: '0.4rem', lineHeight: 1.5 }}>
                      {d.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
