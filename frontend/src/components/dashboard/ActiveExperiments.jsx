import React, { useState } from 'react';
import { FlaskConical, Beaker, Play, CheckCircle, Clock, Zap, TrendingUp, Users, ExternalLink, Check, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ActiveExperiments({ hypotheses, segments, metrics, onNavigate }) {
  const [deploying, setDeploying] = useState(false);
  const [deployed, setDeployed] = useState(false);
  const [activeExperiment, setActiveExperiment] = useState(null);
  const activeHypotheses = hypotheses || [];

  const getDynamicMetrics = (h) => {
    // Attempt to extract lift from hypothesis text or direct expected_lift_pct
    const liftMatch = h.hypothesis?.match(/([\d.]+)%/);
    const predictedLift = h.expected_lift_pct ? String(h.expected_lift_pct) : (liftMatch ? liftMatch[1] : '5.0');
    
    // Scale test group dynamically based on actual risk population
    const totalUsers = metrics?.user_volume || metrics?.total_users || 500;
    const highRiskUsers = metrics?.total_high_risk_users || Math.floor(totalUsers * 0.25);
    const testGroupSize = Math.max(20, Math.floor(highRiskUsers * 0.20));
    
    // Standard A/B testing sprint window (14 days)
    const duration = 14;
    
    // Financial impact based on actual LTV and predicted lift over test cohort
    const avgLtv = metrics?.avg_ltv || (metrics?.total_revenue ? metrics.total_revenue / (metrics.user_volume || 1) : 1200);
    const revImpact = (testGroupSize * (Number(predictedLift) / 100)) * avgLtv;
    const revLakhs = Math.max(0.1, revImpact / 100000).toFixed(1);
    
    return { predictedLift, testGroupSize, duration, revLakhs };
  };

  // Pre-calculate aggregates for the top stat headers
  const totalTests = activeHypotheses.length;
  const avgTargetLift = totalTests > 0 
    ? (activeHypotheses.reduce((acc, h) => acc + Number(getDynamicMetrics(h).predictedLift), 0) / totalTests).toFixed(1) 
    : '0.0';
  const totalSampleSize = activeHypotheses.reduce((acc, h) => acc + getDynamicMetrics(h).testGroupSize, 0);

  const handleDeploy = () => {
    setDeploying(true);
    setTimeout(() => {
      setDeploying(false);
      setDeployed(true);
      setTimeout(() => setDeployed(false), 3000);
    }, 1500);
  };

  const handleViewAnalytics = (h) => {
    setActiveExperiment(h);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <AnimatePresence>
        {activeExperiment && (() => {
          const m = getDynamicMetrics(activeExperiment);
          return (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15,23,42,0.85)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
              onClick={() => setActiveExperiment(null)}
            >
              <motion.div 
                initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }}
                style={{ background: 'var(--bg-card)', padding: '2.5rem', borderRadius: '24px', maxWidth: '600px', width: '100%', maxHeight: '90vh', overflowY: 'auto', border: '1px solid var(--border)', boxShadow: '0 25px 50px rgba(0,0,0,0.5)' }}
                onClick={e => e.stopPropagation()}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#6366f1', background: 'rgba(99,102,241,0.1)', padding: '0.3rem 0.75rem', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {activeExperiment.driver || 'Behavioral Target'}
                    </span>
                    <h2 style={{ margin: '1rem 0 0 0', fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-primary)' }}>{activeExperiment.title || 'Experimental Hypothesis'}</h2>
                  </div>
                  <button onClick={() => setActiveExperiment(null)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.5rem', width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>&times;</button>
                </div>

                <div style={{ background: 'var(--bg-input)', padding: '1.5rem', borderRadius: '16px', border: '1px dashed var(--border)', marginBottom: '2rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.75rem', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Beaker size={14} /> The Hypothesis
                  </div>
                  <p style={{ margin: 0, fontSize: '1rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{activeExperiment.hypothesis || 'Executing this intervention is expected to alter user behavior.'}</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
                  <div style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)', padding: '1.5rem', borderRadius: '20px' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#10b981', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Projected Retention Lift</div>
                    <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#10b981', lineHeight: 1 }}>+{m.predictedLift}%</div>
                    <div style={{ fontSize: '0.75rem', color: '#059669', marginTop: '0.5rem', fontWeight: 600 }}>vs. Control Group</div>
                  </div>
                  <div style={{ background: 'rgba(99,102,241,0.05)', border: '1px solid rgba(99,102,241,0.2)', padding: '1.5rem', borderRadius: '20px' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Revenue Protection</div>
                    <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#6366f1', lineHeight: 1 }}>+₹{m.revLakhs}L</div>
                    <div style={{ fontSize: '0.75rem', color: '#4f46e5', marginTop: '0.5rem', fontWeight: 600 }}>Over 90 Days</div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                    <div style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981', padding: '0.5rem', borderRadius: '8px' }}><Users size={18} /></div>
                    <div style={{ flex: 1 }}>Target Audience: <strong style={{ color: '#e2e8f0' }}>{m.testGroupSize} High-Risk Users</strong></div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                    <div style={{ background: 'rgba(245,158,11,0.1)', color: '#f59e0b', padding: '0.5rem', borderRadius: '8px' }}><Clock size={18} /></div>
                    <div style={{ flex: 1 }}>Minimum Duration: <strong style={{ color: '#e2e8f0' }}>{m.duration} Days</strong></div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                    <div style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1', padding: '0.5rem', borderRadius: '8px' }}><Zap size={18} /></div>
                    <div style={{ flex: 1 }}>Intervention Trigger: <strong style={{ color: '#e2e8f0' }}>{activeExperiment.test || activeExperiment.action || 'Deploy automated retention flow'}</strong></div>
                  </div>
                </div>

                <div style={{ marginTop: '2.5rem', display: 'flex', gap: '1rem' }}>
                  <button className="btn-primary" style={{ flex: 2, padding: '1rem', fontSize: '1rem' }} onClick={() => { handleDeploy(); setActiveExperiment(null); }}>
                    <Play size={18} /> Deploy to Production
                  </button>
                  <button className="btn-outline" style={{ flex: 1, padding: '1rem', fontSize: '1rem' }} onClick={() => { setActiveExperiment(null); document.getElementById('tab-simulation')?.click(); }}>
                    <Beaker size={18} /> Tune in Engine
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
      <AnimatePresence>
        {deployed && (
          <motion.div 
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            style={{ 
              position: 'fixed', top: '2rem', right: '2rem', zIndex: 1000,
              background: '#10b981', color: '#fff', padding: '1rem 2rem',
              borderRadius: '12px', boxShadow: '0 10px 25px rgba(16,185,129,0.3)',
              display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 700
            }}
          >
            <Check size={20} /> Experiment Pipeline Updated Successfully!
          </motion.div>
        )}
      </AnimatePresence>

      {/* Open 3-Column KPI Strip */}
      <div className="open-split-3" style={{ padding: '0.5rem 0 1rem', borderBottom: '1px solid #e2e8f0' }}>
        <div style={{ borderLeft: '3px solid #4338ca', paddingLeft: '0.85rem' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#596579' }}>Active Experiments</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{totalTests}</div>
        </div>
        <div style={{ borderLeft: '3px solid #047857', paddingLeft: '0.85rem' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#596579' }}>Target Avg. Lift</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>{avgTargetLift}%</div>
        </div>
        <div style={{ borderLeft: '3px solid #b45309', paddingLeft: '0.85rem' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#596579' }}>Total Sample Size</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{totalSampleSize.toLocaleString()}</div>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>Experiment Pipeline</h2>
          <button
            type="button"
            className="btn-primary"
            onClick={handleDeploy}
            disabled={deploying}
            style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}
          >
            {deploying ? <><RefreshCw className="animate-spin" size={15} /> Deploying...</> : <><Zap size={15} /> Deploy New Experiment</>}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {activeHypotheses.map((h, i) => {
            const m = getDynamicMetrics(h);
            return (
              <div
                key={i}
                style={{
                  padding: '0.95rem 0 0.95rem 0.95rem',
                  borderBottom: '1px solid #e2e8f0',
                  borderLeft: `3px solid ${i === 0 ? '#047857' : '#4338ca'}`,
                  marginBottom: '0.75rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '240px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4338ca', background: 'rgba(67,56,202,0.08)', padding: '0.14rem 0.5rem', borderRadius: '999px' }}>
                        {h.driver || 'Behavioral'}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: '#596579', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Clock size={13} aria-hidden="true" /> Created 2 days ago
                      </span>
                    </div>
                    <h3 style={{ margin: '0 0 0.3rem', fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>{h.title || `Experiment ${i + 1}`}</h3>
                    <p style={{ margin: '0 0 0.65rem', fontSize: '0.82rem', color: '#334155', lineHeight: 1.48, maxWidth: '75ch' }}>
                      {h.hypothesis}
                    </p>
                    <dl style={{ display: 'flex', gap: '1.75rem', margin: 0, flexWrap: 'wrap' }}>
                      <div>
                        <dt style={{ fontSize: '0.7rem', fontWeight: 700, color: '#596579' }}>Test Group Size</dt>
                        <dd style={{ margin: '0.1rem 0 0', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{m.testGroupSize} Users</dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: '0.7rem', fontWeight: 700, color: '#596579' }}>Est. Duration</dt>
                        <dd style={{ margin: '0.1rem 0 0', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{m.duration} Days</dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: '0.7rem', fontWeight: 700, color: '#596579' }}>Predicted Lift</dt>
                        <dd style={{ margin: '0.1rem 0 0', fontSize: '0.88rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>+{m.predictedLift}%</dd>
                      </div>
                    </dl>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', alignItems: 'flex-end' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem', fontWeight: 700, color: i === 0 ? '#047857' : '#4338ca', background: i === 0 ? 'rgba(4,120,87,0.09)' : 'rgba(67,56,202,0.09)', padding: '0.24rem 0.6rem', borderRadius: '999px' }}>
                      {i === 0 ? <><Play size={13} aria-hidden="true" /> Running</> : <><CheckCircle size={13} aria-hidden="true" /> Proposed</>}
                    </span>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: '0.34rem 0.72rem', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                      onClick={() => handleViewAnalytics(h)}
                    >
                      <ExternalLink size={12} aria-hidden="true" /> View Analytics
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ padding: '0.9rem 0 0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>Need more statistical confidence?</h3>
          <p style={{ margin: '0.15rem 0 0', color: '#475569', fontSize: '0.8rem' }}>Simulate interventions before launching an A/B test.</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}
          onClick={() => (onNavigate ? onNavigate('simulation') : document.getElementById('tab-simulation')?.click())}
        >
          Open Action Playbook
        </button>
      </div>
    </div>
  );
}
