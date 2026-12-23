import React from 'react';
import { motion } from 'framer-motion';
import {
  Users, AlertTriangle, Target, DollarSign, Activity, TrendingDown,
  Brain, Zap, ShieldCheck, CheckCircle, Database, BarChart2,
  PieChart as PieChartIcon, Search, Download, Trash2, Sliders, RefreshCw,
  Lightbulb, FlaskConical, Filter, CalendarRange, ChevronRight, Play, ShoppingBag
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, 
  PieChart, Pie, Legend, CartesianGrid, ReferenceLine, ScatterChart, 
  Scatter, ZAxis, AreaChart, Area, ComposedChart, Line
} from 'recharts';
import { COLORS, SEGMENT_COLORS, CHART_COLORS, PERSONA_DEFINITIONS } from '../../utils/constants';
import { formatCurrency, formatMetricPct, getRiskThresholds, segmentToPersona, getPersona, getROIStatus, formatFeatureName } from '../../utils/formatters';
import { CustomTooltip, StatCard, Section } from '../ui/DashboardComponents';
import FormulaTooltip from '../ui/FormulaTooltip';
import LiveTicker from './LiveTicker';
import ActiveExperiments from './ActiveExperiments';
import CohortMatrix from './CohortMatrix';
import WhatIfSandbox from './WhatIfSandbox';

export default function ExplainabilityTab({ data, s, globalSimResult, exportPDF, setActiveTab, setShowGuide, segmentData, lifecycleData, segChurn, shapData, cohorts, productMix, rar, totalUsers, churnPct }) {
  return (
    <>

              <div style={{ gridColumn: 'span 6' }}>
                <Section span={12} delay={0} className="tour-shap" initial={false}>
                  <h2><Brain size={20} style={{ color: '#8b5cf6' }} /> SHAP Feature Impact</h2>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                    <strong>How to read this:</strong> This chart reveals the hidden factors driving churn. Red bars pushing right increase the risk of a user leaving, while green bars pushing left indicate factors keeping them loyal. The longer the bar, the stronger the impact!
                  </p>
                  <div className="chart-wrapper">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart 
                        data={shapData.slice(0, 15).map(s => {
                          const isIncrease = s.direction === 'increases_churn';
                          return { 
                            ...s, 
                            shap_val: isIncrease ? Math.abs(s.importance || 0) : -Math.abs(s.importance || 0) 
                          };
                        })} 
                        layout="vertical"
                        margin={{ left: 20, right: 30 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} vertical={true} />
                        <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} />
                        <YAxis type="category" dataKey="feature" width={160} tickFormatter={formatFeatureName} tick={{ fontSize: 11, fill: '#334155', fontWeight: 700 }} axisLine={false} tickLine={false} />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="shap_val" radius={[0, 4, 4, 0]}>
                          {shapData.slice(0, 15).map((s, i) => (
                            <Cell 
                              key={i} 
                              fill={s.direction === 'increases_churn' ? '#f43f5e' : '#10b981'} 
                            />
                          ))}
                        </Bar>
                        <ReferenceLine x={0} stroke="#64748b" strokeWidth={2} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Section>
              </div>




              {/* ── Top 3 Global Churn Drivers ── */}
              <Section span={6} delay={0.3}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem' }}>
                  <AlertTriangle size={20} style={{ color: '#f43f5e' }} />
                  <h2 style={{ margin: 0 }}>Top 3 Churn Drivers (Global)</h2>
                  <span style={{ fontSize: '0.65rem', fontWeight: 700, background: 'linear-gradient(135deg,#f43f5e,#f59e0b)', color: '#fff', padding: '0.15rem 0.5rem', borderRadius: '1rem' }}>SHAP</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {(() => {
                    const topDrivers = (s?.top_drivers || []).slice(0, 3);
                    const maxImportance = Math.max(...topDrivers.map(d => d.importance || 0), 0.01);
                    const domain = s?.domain || 'generic';
                    return topDrivers.map((d, i) => {
                      const isIncrease = d.direction === 'increases_churn';
                      const pct = ((d.importance || 0) * 100).toFixed(1);
                      const barPct = Math.round(((d.importance || 0) / maxImportance) * 100);
                      const barColor = isIncrease ? '#be123c' : '#047857';
                      
                      // Domain-aware strategic insights
                      const getInsight = () => {
                        const feat = d.feature;
                        const raw = (d.raw_feature || '').toLowerCase();
                        if (domain === 'tax') {
                          if (raw.includes('frequency') || raw.includes('payment'))
                            return isIncrease 
                              ? `Higher filing/payment frequency correlates with multi-deductor complexity. Users with many TDS entries may be facing compliance fatigue, increasing churn risk.`
                              : `Declining payment frequency signals reduced tax activity through the platform. Users may be switching to competitors or direct filing.`;
                          if (raw.includes('monetary') || raw.includes('income') || raw.includes('amount'))
                            return isIncrease
                              ? `High-income users are paradoxically more likely to churn — they have more options and higher expectations. Premium retention strategies are needed.`
                              : `Declining taxable income flow through the platform indicates users are diverting income reporting elsewhere.`;
                          if (raw.includes('recency'))
                            return `Time since last tax credit/filing is a strong churn predictor. Users who haven't engaged recently during the filing season are at high risk of permanent attrition.`;
                        }
                        if (domain === 'upi') {
                          if (raw.includes('frequency'))
                            return isIncrease
                              ? `Unusually high transaction frequency can indicate fraud-testing patterns or account-sharing, both of which precede account abandonment.`
                              : `Declining UPI usage frequency is the #1 churn signal. Users are likely switching to competing payment apps (GPay, PhonePe, Paytm).`;
                          if (raw.includes('monetary') || raw.includes('amount') || raw.includes('spent'))
                            return isIncrease
                              ? `Higher spending via UPI correlates with churn when combined with service issues — high-value users have lower tolerance for failures.`
                              : `Declining transaction value signals users are routing larger payments through alternative channels.`;
                          if (raw.includes('ipi') || raw.includes('cycle'))
                            return `Purchase cycle irregularity indicates behavioral disruption. Consistent users who suddenly change their payment timing are showing early churn signals.`;
                        }
                        // Generic fallback
                        return isIncrease
                          ? `Elevated ${feat} shows statistical correlation with churn in the model. This feature contributes ${pct}% to the AI's churn prediction decision.`
                          : `Declining ${feat} is an early-warning signal. This behavioral trend contributes ${pct}% to the model's risk assessment.`;
                      };

                      return (
                        <motion.div key={i} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}
                          style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a', maxWidth: '60%' }}>
                              {formatFeatureName(d.feature)}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <span style={{ fontSize: '0.73rem', color: barColor, fontWeight: 700, whiteSpace: 'nowrap' }}>
                                {isIncrease ? 'High → churn' : 'Drop → churn'}
                              </span>
                              <div style={{ textAlign: 'right', minWidth: '58px' }}>
                                <div style={{ fontSize: '0.68rem', color: '#596579', fontWeight: 700 }}>
                                  Weight
                                </div>
                                <div style={{ fontWeight: 800, color: barColor, fontSize: '1.05rem', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                                  {pct}%
                                </div>
                              </div>
                            </div>
                          </div>
                          <div style={{ height: 10, background: 'var(--bg-input)', borderRadius: 5, overflow: 'hidden', marginBottom: '0.2rem' }}>
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${barPct}%` }}
                              transition={{ delay: 0.2 + i * 0.1, duration: 0.9, ease: 'easeOut' }}
                              style={{ height: '100%', background: `linear-gradient(90deg, ${barColor}88, ${barColor})`, borderRadius: 5, boxShadow: `0 0 10px ${barColor}40` }}
                            />
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, background: 'rgba(0,0,0,0.02)', padding: '0.5rem 0.75rem', borderRadius: '0.4rem', borderLeft: `3px solid ${barColor}`, lineHeight: 1.4 }}>
                            <span><strong>Strategic Insight:</strong> {getInsight()}</span>
                          </div>
                        </motion.div>
                      );
                    });
                  })()}
                </div>
              </Section>

              {productMix?.overall && (
                <>
                  <Section span={12} delay={0.34}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                      <h2 style={{ margin: 0 }}><ShoppingBag size={20} style={{ color: '#f59e0b' }} /> Top Products Correlated with Churn</h2>
                      <span className="version-badge" style={{ background: '#f59e0b' }}>AI INSIGHTS</span>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                      <strong>How to read this:</strong> This table ranks products by transaction volume and maps their statistical correlation to user churn. Identify which platforms are associated with high-risk behavior patterns.
                    </p>
                    
                    <div className="intervention-table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th style={{ width: '40%' }}>Product Name</th>
                            <th style={{ width: '20%' }}>Orders</th>
                            <th style={{ width: '40%' }}>Risk Correlation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(productMix.overall || []).map((p, i) => (
                            <tr key={i}>
                              <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{p.product}</td>
                              <td style={{ fontWeight: 600 }}>{p.count.toLocaleString()}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <div style={{ 
                                    width: 8, height: 8, borderRadius: '50%', 
                                    background: p.risk_level === 'High' ? '#be123c' : p.risk_level === 'Low' ? '#047857' : '#596579' 
                                  }} />
                                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                    {p.risk_insight || 'Neutral behavioral footprint.'}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Section>
                </>
              )}

              <Section span={12} delay={0.34}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem' }}>
                  <ShieldCheck size={20} style={{ color: '#10b981' }} />
                  <h2 style={{ margin: 0 }}>Model Health & Data Drift Monitor</h2>
                  <span className="version-badge" style={{ background: '#10b981' }}>LIVE MONITOR</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                  <strong>How to read this:</strong> The ROC-AUC score measures the AI's accuracy in predicting churn (closer to 100% is better). Data drift alerts you if user behavior has changed so much that the AI might need retraining.
                </p>

                {/* Main open 3-column layout */}
                <div className="open-split-3" style={{ padding: '0.5rem 0 0', borderBottom: 'none' }}>
                  {/* Column 1: Performance & Accuracy */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', borderTop: '2px solid #047857', paddingTop: '0.65rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                      Performance &amp; Accuracy
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                      <div style={{ width: 56, height: 56 }} role="img" aria-label={`ROC-AUC ${formatMetricPct(s?.metrics?.roc_auc)}`}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={[{ value: s?.metrics?.roc_auc || 0 }, { value: 1 - (s?.metrics?.roc_auc || 0) }]}
                              cx="50%" cy="50%" innerRadius={19} outerRadius={26} startAngle={90} endAngle={-270}
                              dataKey="value" stroke="none">
                              <Cell fill="#059669" />
                              <Cell fill="#e2e8f0" />
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                          {formatMetricPct(s?.metrics?.roc_auc)}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600, marginTop: '0.2rem' }}>ROC-AUC Score</div>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid #eef2f6', paddingTop: '0.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: '0.76rem', color: '#475569', fontWeight: 600 }}>Cross-Validation AUC</span>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: '#4338ca', fontVariantNumeric: 'tabular-nums' }}>
                        {s?.metrics?.cv_auc_mean ? `${(s.metrics.cv_auc_mean * 100).toFixed(1)}%` : 'N/A'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.76rem' }}>
                      <span style={{ color: '#475569', fontWeight: 600 }}>F1-Score</span>
                      <span style={{ fontWeight: 700, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{s?.metrics?.f1 ? `${(s.metrics.f1 * 100).toFixed(1)}%` : 'N/A'}</span>
                    </div>

                    <div style={{ borderTop: '1px solid #eef2f6', paddingTop: '0.6rem' }}>
                      <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 700, marginBottom: '0.45rem' }}>Confusion Matrix</div>
                      <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.55rem 0.75rem', margin: 0 }}>
                        {(() => {
                          const cm = s?.metrics?.confusion_matrix;
                          return [
                            { label: 'Correct Churn', val: cm ? `${cm.tp_rate}%` : '—', sub: 'TP', color: '#047857' },
                            { label: 'False Alarms', val: cm ? `${cm.fp_rate}%` : '—', sub: 'FP', color: '#b45309' },
                            { label: 'Missed Churn', val: cm ? `${cm.fn_rate}%` : '—', sub: 'FN', color: '#be123c' },
                            { label: 'Correct Retain', val: cm ? `${cm.tn_rate}%` : '—', sub: 'TN', color: '#4338ca' }
                          ];
                        })().map((m, i) => (
                          <div key={i} style={{ borderLeft: `3px solid ${m.color}`, paddingLeft: '0.55rem' }}>
                            <dd style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: m.color, fontVariantNumeric: 'tabular-nums' }}>{m.val}</dd>
                            <dt style={{ fontSize: '0.72rem', fontWeight: 600, color: '#334155' }}>{m.label} ({m.sub})</dt>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>

                  {/* Column 2: Data Drift Status & Diagnosis */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '2px solid #4338ca', paddingTop: '0.65rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                      Drift Diagnostics
                    </div>

                    <div>
                      <div style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600 }}>Data Drift Status</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: s?.metrics?.drift?.status === 'STABLE' ? '#047857' : s?.metrics?.drift?.status === 'LOW DRIFT' ? '#b45309' : '#be123c' }}>
                        {s?.metrics?.drift?.status || 'N/A'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '0.15rem' }}>
                        {s?.metrics?.drift?.drifted_count != null
                          ? `${s.metrics.drift.drifted_count}/${s.metrics.drift.total_features} features shifted (${s.metrics.drift.drifted_pct}%)`
                          : `p-value: ${(s?.metrics?.drift?.avg_p_value ?? 0).toFixed(4)}`
                        }
                      </div>
                    </div>

                    {s?.metrics?.drift?.severity_reason && (
                      <div style={{ borderLeft: `3px solid ${s?.metrics?.drift?.status === 'STABLE' ? '#047857' : '#b45309'}`, paddingLeft: '0.75rem' }}>
                        <p style={{ fontSize: '0.78rem', color: '#334155', margin: 0, lineHeight: 1.45 }}>
                          {s.metrics.drift.severity_reason}
                        </p>
                        {(s?.metrics?.drift?.top_drifted || []).length > 0 && (
                          <div style={{ marginTop: '0.45rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            {s.metrics.drift.top_drifted.map((f, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>{formatFeatureName(f.feature)}</span>
                                <span style={{ color: '#be123c', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>KS: {f.ks_statistic}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Column 3: Recommended Actions & Strategy */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '2px solid #b45309', paddingTop: '0.65rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                      Actions &amp; Strategy
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {(s?.metrics?.drift?.recommended_actions || []).length > 0 ? (
                        s.metrics.drift.recommended_actions.map((action, i) => (
                          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '0.78rem', color: '#334155', lineHeight: 1.4 }}>
                            <CheckCircle size={14} style={{ color: '#047857', marginTop: '0.12rem', flexShrink: 0 }} aria-hidden="true" />
                            <span>{action}</span>
                          </div>
                        ))
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '0.78rem', color: '#334155', lineHeight: 1.4 }}>
                          <CheckCircle size={14} style={{ color: '#047857', marginTop: '0.12rem', flexShrink: 0 }} aria-hidden="true" />
                          <span>No immediate retraining actions needed.</span>
                        </div>
                      )}
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.45, borderTop: '1px solid #eef2f6', paddingTop: '0.55rem' }}>
                      <strong>ROC-AUC:</strong> Predictor grade (100% is ideal).<br />
                      <strong>Data Drift:</strong> KS test comparing current vs. training patterns.
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#047857', fontWeight: 700, marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <CheckCircle size={14} aria-hidden="true" />
                      <span>Model: <strong>{s?.model_info?.name || 'Random Forest'}</strong> · {s?.model_info?.features_used?.length || 0} features</span>
                    </div>
                  </div>
                </div>
              </Section>


            
    </>
  );
}
