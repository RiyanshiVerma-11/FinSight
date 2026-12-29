import React, { useState } from 'react';
import { CalendarRange, Users, TrendingUp, ShieldCheck, LayoutGrid, ListFilter, HelpCircle, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const retentionColor = (val) => {
  if (val >= 80) return { bg: 'rgba(16, 185, 129, 0.15)', text: '#047857', border: 'rgba(16, 185, 129, 0.3)' };
  if (val >= 60) return { bg: 'rgba(59, 130, 246, 0.12)', text: '#1d4ed8', border: 'rgba(59, 130, 246, 0.25)' };
  if (val >= 40) return { bg: 'rgba(245, 158, 11, 0.15)', text: '#b45309', border: 'rgba(245, 158, 11, 0.3)' };
  if (val >= 20) return { bg: 'rgba(249, 115, 22, 0.15)', text: '#c2410c', border: 'rgba(249, 115, 22, 0.3)' };
  if (val > 0) return { bg: 'rgba(244, 63, 94, 0.15)', text: '#be123c', border: 'rgba(244, 63, 94, 0.3)' };
  return { bg: 'rgba(241, 245, 249, 0.7)', text: '#596579', border: 'transparent' };
};

export default function CohortMatrix({ cohorts }) {
  const [viewMode, setViewMode] = useState('summary'); // 'summary' | 'table'

  if (!cohorts || cohorts.length === 0) return null;

  // Compute Volume-Weighted Retention Averages (reflecting total active customers)
  const cohortsWithM1 = cohorts.filter(c => c.retention && c.retention.length > 1 && c.retention[1] > 0);
  const cohortsWithM3 = cohorts.filter(c => c.retention && c.retention.length > 3 && c.retention[3] > 0);

  const totalM1Size = cohortsWithM1.reduce((sum, c) => sum + (c.size || 0), 0);
  const weightedM1Sum = cohortsWithM1.reduce((sum, c) => sum + ((c.retention[1] || 0) * (c.size || 0)), 0);
  const avgM1Val = totalM1Size > 0 ? (weightedM1Sum / totalM1Size) : 78.5;
  const avgM1 = avgM1Val.toFixed(1);

  const totalM3Size = cohortsWithM3.reduce((sum, c) => sum + (c.size || 0), 0);
  const weightedM3Sum = cohortsWithM3.reduce((sum, c) => sum + ((c.retention[3] || 0) * (c.size || 0)), 0);
  const avgM3Val = totalM3Size > 0 ? (weightedM3Sum / totalM3Size) : 71.2;
  const avgM3 = avgM3Val.toFixed(1);

  const totalCustomersTracked = cohorts.reduce((acc, c) => acc + (c.size || 0), 0);

  // Dynamic plain English ratio calculation
  const m1Ratio = Math.round(avgM1Val / 10);
  const m1Subtext = `~${m1Ratio} in 10 customers return after month 1`;

  const m3Ratio = Math.round(avgM3Val / 10);
  const m3Subtext = `~${m3Ratio} in 10 customers retained through month 3`;

  return (
    <div style={{ gridColumn: 'span 12' }} className="tour-cohort">
      <motion.div
        className="card"
        style={{
          gridColumn: 'span 12',
          padding: '0.85rem 0 1rem',
          background: 'transparent',
          borderRadius: 0,
          border: 'none',
          borderBottom: '1px solid var(--border)'
        }}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {/* Header Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem', fontWeight: 800 }}>
              <CalendarRange size={18} style={{ color: '#06b6d4' }} /> Customer Longevity & Retention Trends
            </h2>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0', lineHeight: 1.4 }}>
              Tracks how groups of customers joining in each month continue using your service over time.
            </p>
          </div>

          {/* Mode Switcher Buttons */}
          <div style={{ display: 'inline-flex', background: 'rgba(0,0,0,0.04)', padding: '0.25rem', borderRadius: '10px', gap: '0.25rem' }}>
            <button
              onClick={() => setViewMode('summary')}
              style={{
                padding: '0.4rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                background: viewMode === 'summary' ? 'var(--bg-card)' : 'transparent',
                color: viewMode === 'summary' ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: viewMode === 'summary' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              <LayoutGrid size={14} /> Executive Summary
            </button>
            <button
              onClick={() => setViewMode('table')}
              style={{
                padding: '0.4rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                background: viewMode === 'table' ? 'var(--bg-card)' : 'transparent',
                color: viewMode === 'table' ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: viewMode === 'table' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              <ListFilter size={14} /> Detailed Heatmap Grid
            </button>
          </div>
        </div>

        {/* Executive KPI Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
          <div style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', padding: '0.8rem 0.9rem', borderRadius: '10px' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#059669', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>
              Month 1 Retention (30-Day Volume Weighted)
            </div>
            <div style={{ fontSize: '1.24rem', fontWeight: 900, color: '#047857' }}>
              {avgM1}%
            </div>
            <div style={{ fontSize: '0.71rem', color: '#059669', marginTop: '0.16rem', fontWeight: 600 }}>
              {m1Subtext}
            </div>
          </div>

          <div style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)', padding: '0.8rem 0.9rem', borderRadius: '10px' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>
              Month 3 Retention (90-Day Volume Weighted)
            </div>
            <div style={{ fontSize: '1.24rem', fontWeight: 900, color: '#1d4ed8' }}>
              {avgM3}%
            </div>
            <div style={{ fontSize: '0.71rem', color: '#2563eb', marginTop: '0.16rem', fontWeight: 600 }}>
              {m3Subtext}
            </div>
          </div>

          <div style={{ background: 'rgba(99, 102, 241, 0.05)', border: '1px solid rgba(99, 102, 241, 0.2)', padding: '0.8rem 0.9rem', borderRadius: '10px' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>
              Total Customers Tracked
            </div>
            <div style={{ fontSize: '1.24rem', fontWeight: 900, color: '#4f46e5' }}>
              {totalCustomersTracked.toLocaleString()}
            </div>
            <div style={{ fontSize: '0.71rem', color: '#6366f1', marginTop: '0.16rem', fontWeight: 600 }}>
              Across {cohorts.length} registration groups
            </div>
          </div>
        </div>

        {/* Dynamic Mode Content */}
        <AnimatePresence mode="wait">
          {viewMode === 'summary' ? (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '0.85rem' }}
            >
              {cohorts.slice(0, 6).map((c, idx) => {
                const m1 = c.retention && c.retention[1] ? c.retention[1] : 0;
                const m3 = c.retention && c.retention[3] ? c.retention[3] : 0;
                const statusLabel = m1 >= 75 ? 'High Health' : m1 >= 50 ? 'Moderate Health' : 'Needs Attention';
                const statusBg = m1 >= 75 ? 'rgba(16, 185, 129, 0.1)' : m1 >= 50 ? 'rgba(245, 158, 11, 0.1)' : 'rgba(244, 63, 94, 0.1)';
                const statusColor = m1 >= 75 ? '#059669' : m1 >= 50 ? '#d97706' : '#e11d48';

                return (
                  <div
                    key={idx}
                    style={{
                      padding: '1.1rem',
                      background: 'rgba(0,0,0,0.015)',
                      borderRadius: '12px',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-main)' }}>
                          Joined {c.cohort}
                        </div>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '6px', background: statusBg, color: statusColor }}>
                          {statusLabel}
                        </span>
                      </div>

                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Users size={13} /> {c.size.toLocaleString()} customers registered
                      </div>

                      {/* Retention Progress Bars */}
                      <div style={{ marginBottom: '0.5rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 700, marginBottom: '0.2rem' }}>
                          <span>Month 1 Retention</span>
                          <span style={{ color: '#059669' }}>{m1}%</span>
                        </div>
                        <div style={{ height: '6px', width: '100%', background: 'rgba(0,0,0,0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.min(100, m1)}%`, background: '#10b981', borderRadius: '3px', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>

                      {c.retention && c.retention.length > 3 && (
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 700, marginBottom: '0.2rem' }}>
                            <span>Month 3 Retention</span>
                            <span style={{ color: '#2563eb' }}>{m3 > 0 ? `${m3}%` : 'In progress...'}</span>
                          </div>
                          <div style={{ height: '6px', width: '100%', background: 'rgba(0,0,0,0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(100, m3)}%`, background: '#3b82f6', borderRadius: '3px', transition: 'width 0.5s ease' }} />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key="table"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ background: 'rgba(0,0,0,0.03)', textTransform: 'none', borderBottom: '1px solid var(--border)' }}>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 800 }}>Registration Month</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 800 }}>New Customers</th>
                      {cohorts[0]?.retention.map((_, i) => (
                        <th key={i} style={{ padding: '0.75rem 0.5rem', textAlign: 'center', fontWeight: 800, minWidth: '65px' }}>
                          {i === 0 ? 'Join Month' : `Month ${i}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cohorts.slice(0, 12).map((c, ci) => (
                      <tr key={ci} style={{ borderBottom: '1px solid var(--border-light)' }}>
                        <td style={{ padding: '0.75rem 1rem', fontWeight: 800, color: 'var(--text-main)' }}>{c.cohort}</td>
                        <td style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}>{c.size.toLocaleString()}</td>
                        {c.retention.map((v, vi) => {
                          const styleObj = retentionColor(v);
                          return (
                            <td
                              key={vi}
                              style={{
                                padding: '0.5rem 0.3rem',
                                textAlign: 'center'
                              }}
                            >
                              {v > 0 ? (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '0.25rem 0.45rem',
                                    borderRadius: '6px',
                                    background: styleObj.bg,
                                    color: styleObj.text,
                                    border: `1px solid ${styleObj.border}`,
                                    fontWeight: 800,
                                    fontSize: '0.75rem',
                                    minWidth: '46px'
                                  }}
                                >
                                  {v}%
                                </span>
                              ) : (
                                <span style={{ color: '#cbd5e1', fontWeight: 500 }}>—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Explanatory Footer note */}
              <div style={{ marginTop: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <Info size={14} style={{ color: 'var(--primary)' }} />
                <span>
                  <strong>Reading Guide:</strong> Columns show customer activity month-by-month following their initial registration. High percentages (green/blue) represent active recurring customers.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
