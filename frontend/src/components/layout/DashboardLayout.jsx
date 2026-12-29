import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Users, Activity, RefreshCw,
  Database, Download, Upload, FlaskConical,
  Brain, Zap, FileText, LayoutDashboard, Award, AlertTriangle, Info, ChevronDown, Eye, Menu, X
} from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import confetti from 'canvas-confetti';

import { APP_VERSION } from '../../utils/constants';
import ShapModal from '../dashboard/ShapModal';
import ModelIntelligenceGuide from '../dashboard/ModelIntelligenceGuide';
import ExecutiveDashboard from '../dashboard/ExecutiveDashboard';
import ActiveExperiments from '../dashboard/ActiveExperiments';
import OverviewTab from '../dashboard/OverviewTab';
import ExplainabilityTab from '../dashboard/ExplainabilityTab';
import SimulationTab from '../dashboard/SimulationTab';
import UsersTab from '../dashboard/UsersTab';
import { loadCampaignQueue } from '../dashboard/CampaignDrawer';
import DatasetDrawer from '../dashboard/DatasetDrawer';
import { Section } from '../ui/DashboardComponents';
import InsightBanner from '../ui/InsightBanner';

const NAV_ITEMS = [
  { id: 'executive', label: 'Summary Report', icon: Award, desc: 'Key numbers & actions' },
  { id: 'overview', label: 'Deep Analysis', icon: LayoutDashboard, desc: 'Charts & trends' },
  { id: 'experiments', label: 'A/B Tests', icon: FlaskConical, desc: 'Ideas to test' },
  { id: 'explainability', label: 'Why Customers Leave', icon: Brain, desc: 'Top reasons & trust' },
  { id: 'simulation', label: 'Action Playbook', icon: Zap, desc: 'Recommendations & what-if tests' },
  { id: 'users', label: 'Customer List', icon: Users, desc: 'Priority accounts to contact' }
];

const FALLBACK_DATASET_DESCS = {
  'upi_transactions.csv': '800 users · Daily UPI payment logs',
  'tax_form26as_style.csv': 'Quarterly TDS & income credit records',
};

export default function DashboardLayout({
  data, loading, error, isSyncingLive, isUploaded, datasets, datasetDetails = [], selectedDataset, onDatasetChange,
  onFileUpload, uploading, fetchDemoData,
  llmHypotheses, fetchLlmHypothesesMutation, llmLoading,
  onShowLanding
}) {
  const [shapUser, setShapUser] = useState(null);
  const [activeTab, setActiveTab] = useState('executive');
  const [globalSimResult, setGlobalSimResult] = useState(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showInsightBanner, setShowInsightBanner] = useState(false);
  const [segmentFilter, setSegmentFilter] = useState(null);
  const [actionAccountFilter, setActionAccountFilter] = useState(null);
  const [campaignQueueCount, setCampaignQueueCount] = useState(() => loadCampaignQueue().length);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [datasetMenuOpen, setDatasetMenuOpen] = useState(false);
  const [showDatasetDrawer, setShowDatasetDrawer] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const exportMenuRef = useRef(null);
  const datasetMenuRef = useRef(null);

  const datasetContextKey = `${selectedDataset || ''}:${isUploaded ? 'up' : 'local'}:${data?.summary?.domain || ''}:${data?.summary?.total_users || 0}`;
  const activeActionFilter = actionAccountFilter && actionAccountFilter.datasetKey === datasetContextKey
    ? actionAccountFilter
    : null;

  useEffect(() => {
    if (!exportMenuOpen && !datasetMenuOpen) return;
    const handleClickOutside = (e) => {
      if (exportMenuOpen && exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
      if (datasetMenuOpen && datasetMenuRef.current && !datasetMenuRef.current.contains(e.target)) {
        setDatasetMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setExportMenuOpen(false);
        setDatasetMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [exportMenuOpen, datasetMenuOpen]);

  const fetchLlmHypotheses = async () => {
    try {
      await fetchLlmHypothesesMutation(selectedDataset || s?.dataset_key);
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#fbbf24', '#fcd34d']
      });
    } catch (err) {
      console.error(err);
    }
  };

  const exportCSV = () => {
    if (!data?.users?.length) return;
    const keys = Object.keys(data.users[0]);
    const csv = [keys.join(','), ...data.users.map(u => keys.map(k => JSON.stringify(u[k] ?? '')).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'finsight_report.csv'; a.click();
  };

  const exportPDF = async () => {
    const element = document.querySelector('.main-content-wrapper') || document.querySelector('.sidebar-app-layout');
    if (!element) return;
    try {
      const canvas = await html2canvas(element, { scale: 1.5, useCORS: true, logging: false, scrollY: -window.scrollY });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      let heightLeft = pdfHeight;
      let position = 0;
      const pageHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;
      while (heightLeft >= 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }
      pdf.save(`FinSight_Board_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: ['#6366f1', '#10b981', '#f59e0b', '#ec4899'] });
    } catch (error) {
      console.error("PDF Export failed:", error);
      alert("Failed to generate PDF. The dashboard might be too large.");
    }
  };

  if (loading) {
    return (
      <div className="sidebar-app-layout" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="loader-container" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
          <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}>
            <RefreshCw size={60} color="#6366f1" />
          </motion.div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span className="loader-text" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>Initializing Intelligence Engine…</span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>This may take up to 60 seconds on first load.</span>
          </div>
        </div>
      </div>
    );
  }

  const s = data?.summary;
  const segmentData = s?.segments ? Object.entries(s.segments).map(([name, value]) => ({ name, value })) : [];
  const lifecycleData = s?.lifecycle_stages ? Object.entries(s.lifecycle_stages).map(([name, value]) => ({ name, value })) : [];
  const segChurn = s?.segment_churn || [];
  const shapData = s?.shap_data || [];
  const cohorts = s?.cohort_data || [];
  const productMix = s?.product_mix;
  const rar = s?.revenue_at_risk;
  const totalUsers = s?.total_users || 0;

  let currentChurnRisk = s?.baseline_churn_rate || s?.avg_churn_risk || 0;
  if (globalSimResult && totalUsers > 0) {
    const churnDecrease = (globalSimResult.original_churn - globalSimResult.simulated_churn) * globalSimResult.users_affected / totalUsers;
    currentChurnRisk -= churnDecrease;
  }
  const churnPct = (currentChurnRisk * 100).toFixed(1);

  const activeNavItem = NAV_ITEMS.find(item => item.id === activeTab) || NAV_ITEMS[0];

  const activeDatasetLabel = selectedDataset
    ? selectedDataset
    : isUploaded
      ? 'Custom File Upload'
      : `${(s?.domain || 'UPI').toUpperCase()} Demo Dataset`;

  const datasetOptions = (datasets || []).map((name) => {
    const match = datasetDetails.find((d) => d.name === name);
    return {
      name,
      description: match?.description || FALLBACK_DATASET_DESCS[name] || 'Customer transaction dataset',
    };
  });

  return (
    <div className="sidebar-app-layout">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <ShapModal
        userId={shapUser}
        datasetKey={selectedDataset || s?.dataset_key}
        fallbackUser={(data?.users || []).find((u) => String(u.user_id) === String(shapUser))}
        topDrivers={s?.top_drivers}
        onClose={() => setShapUser(null)}
      />
      <ModelIntelligenceGuide isOpen={showGuide} onClose={() => setShowGuide(false)} />
      <DatasetDrawer
        isOpen={showDatasetDrawer}
        onClose={() => setShowDatasetDrawer(false)}
        datasetLabel={activeDatasetLabel}
        data={data}
      />

      {mobileNavOpen && (
        <div
          className="sidebar-mobile-backdrop"
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* ───────── Sidebar ───────── */}
      <aside className={`sidebar-container ${mobileNavOpen ? 'mobile-open' : ''}`} aria-label="Sidebar">
        {/* Brand Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-light)', marginBottom: '0.85rem' }}>
          <button
            type="button"
            className="sidebar-brand"
            style={{ cursor: 'pointer', background: 'transparent', border: 'none', paddingBottom: 0, borderBottom: 'none', marginBottom: 0, flex: 1, minWidth: 0, textAlign: 'left' }}
            onClick={() => {
              setMobileNavOpen(false);
              onShowLanding();
            }}
            aria-label="Go to FinSight landing page"
          >
            <Activity size={24} strokeWidth={2.5} color="#4f46e5" aria-hidden="true" />
            <div className="brand-text-group">
              <span className="brand-title">Fin<span className="logo-gradient">Sight</span></span>
              <span className="version-badge">{APP_VERSION}</span>
            </div>
          </button>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Clickable Dataset Status Pill -> Opens Inspect Dataset Drawer */}
        {data && (
          <button
            type="button"
            className="sidebar-dataset-badge"
            onClick={() => {
              setMobileNavOpen(false);
              setShowDatasetDrawer(true);
            }}
            title="Click to inspect raw data rows, column health & auto-mapping"
            style={{ cursor: 'pointer', width: '100%', justifyContent: 'space-between', textAlign: 'left' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
              <span className="status-dot-pulse" aria-hidden="true" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeDatasetLabel}
              </span>
            </span>
            <Eye size={14} aria-hidden="true" style={{ flexShrink: 0, opacity: 0.85 }} />
          </button>
        )}

        {/* Navigation Section Title */}
        <div className="sidebar-section-title">Navigation Menu</div>

        {/* Nav Items */}
        <nav className="sidebar-nav-list" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                type="button"
                id={`tab-${item.id}`}
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
              >
                <div className={`nav-icon-box ${isActive ? 'active' : ''}`} aria-hidden="true">
                  <Icon size={17} />
                </div>
                <div className="nav-text-group">
                  <span className="nav-title">{item.label}</span>
                  <span className="nav-desc">{item.desc}</span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Controls */}
        <div className="sidebar-footer">
          {campaignQueueCount > 0 && (
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#059669', background: 'rgba(5,150,105,0.09)', border: '1px solid rgba(5,150,105,0.2)', borderRadius: '8px', padding: '0.4rem 0.65rem', textAlign: 'center' }}>
              Saved Campaigns: {campaignQueueCount}
            </div>
          )}
          <button
            className="sidebar-footer-btn"
            onClick={() => {
              setMobileNavOpen(false);
              setShowGuide(true);
            }}
          >
            <Brain size={16} color="#4338ca" aria-hidden="true" />
            <span>Help Guide</span>
          </button>
          <button
            className="sidebar-footer-btn"
            onClick={() => {
              setMobileNavOpen(false);
              onShowLanding();
            }}
          >
            <Info size={16} color="#64748b" />
            <span>About Project</span>
          </button>
        </div>
      </aside>

      {/* ───────── Main Content Area ───────── */}
      <div className="main-content-wrapper">
        {/* Top Control Header */}
        <header className="top-control-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
            <button
              type="button"
              className="mobile-nav-toggle"
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((v) => !v)}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <span className="active-tab-title">{activeNavItem.label}</span>
            {isSyncingLive && (
              <span
                title="Showing instant snapshot while live backend wakes up"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: '#6366f1',
                  background: 'rgba(99, 102, 241, 0.1)',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '999px'
                }}
              >
                <RefreshCw size={12} className="spin" />
                Live engine waking up…
              </span>
            )}
          </div>
          <div className="controls-row tour-dataset">
            {/* Custom Dataset Picker with 1-line descriptions */}
            <div ref={datasetMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setDatasetMenuOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={datasetMenuOpen}
                style={{
                  padding: '0.45rem 0.72rem',
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  maxWidth: '185px',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedDataset || 'Select Dataset'}
                </span>
                <ChevronDown size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
              </button>
              {datasetMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Available datasets"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 'calc(100% + 6px)',
                    width: '290px',
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    boxShadow: '0 12px 32px rgba(15, 23, 42, 0.14)',
                    padding: '0.35rem',
                    zIndex: 220,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem',
                  }}
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={!selectedDataset}
                    onClick={() => {
                      setDatasetMenuOpen(false);
                      onDatasetChange('');
                    }}
                    style={{
                      padding: '0.48rem 0.65rem',
                      borderRadius: '7px',
                      border: 'none',
                      background: !selectedDataset ? 'rgba(67,56,202,0.08)' : 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: '0.79rem', fontWeight: 700, color: '#0f172a' }}>Default Demo Data</div>
                    <div style={{ fontSize: '0.71rem', color: '#596579' }}>Instant pre-loaded UPI dataset</div>
                  </button>
                  {datasetOptions.map((ds) => {
                    const active = selectedDataset === ds.name;
                    return (
                      <button
                        key={ds.name}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setDatasetMenuOpen(false);
                          onDatasetChange(ds.name);
                        }}
                        style={{
                          padding: '0.48rem 0.65rem',
                          borderRadius: '7px',
                          border: 'none',
                          background: active ? 'rgba(67,56,202,0.08)' : 'transparent',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '0.79rem', fontWeight: 700, color: active ? '#4338ca' : '#0f172a' }}>{ds.name}</div>
                        <div style={{ fontSize: '0.71rem', color: '#596579' }}>{ds.description}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <label className="btn-primary" style={{ cursor: 'pointer', padding: '0.45rem 0.75rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
              <Upload size={15} />{uploading ? 'Processing…' : 'Upload'}
              <input type="file" hidden onClick={(e) => { e.target.value = ''; }} onChange={onFileUpload} accept=".csv,.xlsx" />
            </label>
            <button
              className="btn-outline"
              onClick={() => setShowInsightBanner(v => !v)}
              title="Toggle plain-English walkthrough"
              style={{ padding: '0.45rem 0.68rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
            >
              <Info size={14} /> {showInsightBanner ? 'Hide Guide' : 'Guide'}
            </button>
            <button className="btn-outline" onClick={fetchDemoData} style={{ padding: '0.45rem 0.68rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
              <Database size={14} /> Demo Data
            </button>
            {data && (
              <div ref={exportMenuRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={exportMenuOpen}
                  style={{
                    background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                    border: 'none',
                    color: 'white',
                    padding: '0.45rem 0.75rem',
                    fontSize: '0.8rem',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <Download size={14} /> Export <ChevronDown size={14} />
                </button>
                {exportMenuOpen && (
                  <div
                    role="menu"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 'calc(100% + 6px)',
                      minWidth: '155px',
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)',
                      padding: '0.35rem',
                      zIndex: 200,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.2rem'
                    }}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setExportMenuOpen(false); exportCSV(); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        width: '100%',
                        padding: '0.48rem 0.65rem',
                        borderRadius: '7px',
                        border: 'none',
                        background: 'transparent',
                        color: '#0f172a',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <Download size={14} color="#475569" /> Export CSV
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setExportMenuOpen(false); exportPDF(); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        width: '100%',
                        padding: '0.48rem 0.65rem',
                        borderRadius: '7px',
                        border: 'none',
                        background: 'transparent',
                        color: '#0f172a',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <FileText size={14} color="#4f46e5" /> Export PDF
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Content Body */}
        <main id="main-content" className="content-body" tabIndex={-1}>
          {error && !data && (
            <div style={{ margin: '2rem auto', maxWidth: '600px', padding: '2rem', background: 'rgba(244,63,94,0.05)', border: '1px solid #f43f5e', borderRadius: '1rem', textAlign: 'center' }}>
              <AlertTriangle size={48} color="#f43f5e" style={{ marginBottom: '1rem' }} />
              <h2 style={{ color: '#f43f5e', marginBottom: '0.5rem' }}>Engine Warmup in Progress</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>{error}</p>
              <button className="btn-primary" onClick={fetchDemoData}><RefreshCw size={17} /> Retry Initialization</button>
            </div>
          )}

          {data && showInsightBanner && (() => {
            const totalUsersVal = s?.total_users || 0;
            const revAtRiskVal = (() => { const r = s?.revenue_at_risk; return typeof r === 'object' ? Number(r?.total ?? r?.value ?? 0) : Number(r) || 0; })();
            const potentialSavedVal = (() => { const r = s?.potential_recovery; return typeof r === 'object' ? Number(r?.value ?? r?.amount ?? 0) : Number(r) || 0; })();
            const baselineChurn = s?.baseline_churn_rate || s?.avg_churn_risk || 0;
            const churnPctVal = (baselineChurn * 100).toFixed(1);
            return (
              <InsightBanner
                s={s}
                totalUsers={totalUsersVal}
                churnPct={churnPctVal}
                revAtRisk={revAtRiskVal}
                potentialSaved={potentialSavedVal}
                onDismiss={() => setShowInsightBanner(false)}
              />
            );
          })()}

          {data?.summary?.is_synthetic_demo && (
            <div style={{ margin: '0 0 0.75rem 0', padding: '0.5rem 0.85rem', borderRadius: '0.6rem', border: '1px solid rgba(217,119,6,0.28)', background: 'rgba(245,158,11,0.07)', color: '#92400e', fontSize: '0.76rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span>Previewing synthetic demo data — upload or select a real dataset for production metrics.</span>
            </div>
          )}

          {data?.summary?.is_summary_data && (
            <div style={{ margin: '0 0 1rem 0', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid rgba(99,102,241,0.35)', background: 'rgba(99,102,241,0.08)', color: '#4f46e5', fontSize: '0.82rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 6px -1px rgba(99,102,241,0.05)' }}>
              <Database size={16} color="#4f46e5" />
              <span>Summary dataset detected — Inter-Purchase Interval features and transaction expansions are disabled.</span>
            </div>
          )}

          {activeTab === 'overview' && !data && (
            <OverviewTab activeTab={activeTab} data={data} s={s} globalSimResult={globalSimResult} exportPDF={exportPDF} setActiveTab={setActiveTab} setShowGuide={setShowGuide} segmentData={segmentData} lifecycleData={lifecycleData} segChurn={segChurn} shapData={shapData} cohorts={cohorts} productMix={productMix} rar={rar} totalUsers={totalUsers} churnPct={churnPct} />
          )}

          {data && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="dashboard-grid">
              {activeTab === 'overview' && (
                <OverviewTab activeTab={activeTab} data={data} s={s} globalSimResult={globalSimResult} exportPDF={exportPDF} setActiveTab={setActiveTab} setShowGuide={setShowGuide} segmentData={segmentData} lifecycleData={lifecycleData} segChurn={segChurn} shapData={shapData} cohorts={cohorts} productMix={productMix} rar={rar} totalUsers={totalUsers} churnPct={churnPct} />
              )}

              {activeTab === 'executive' && (
                <div style={{ gridColumn: 'span 12' }}>
                  <ExecutiveDashboard
                    data={data}
                    globalSimResult={globalSimResult}
                    onExportAll={exportPDF}
                    onNavigate={(tab, seg) => {
                      if (seg) setSegmentFilter(seg);
                      setActiveTab(tab || 'explainability');
                    }}
                    onInspectUser={(uid) => setShapUser(uid)}
                    onQueueChange={setCampaignQueueCount}
                    onInspectDataset={() => setShowDatasetDrawer(true)}
                  />
                </div>
              )}

              {activeTab === 'explainability' && (
                <ExplainabilityTab data={data} s={s} globalSimResult={globalSimResult} exportPDF={exportPDF} setActiveTab={setActiveTab} setShowGuide={setShowGuide} segmentData={segmentData} lifecycleData={lifecycleData} segChurn={segChurn} shapData={shapData} cohorts={cohorts} productMix={productMix} rar={rar} totalUsers={totalUsers} churnPct={churnPct} />
              )}

              {activeTab === 'simulation' && (
                <SimulationTab
                  s={s}
                  users={data?.users || []}
                  segChurn={segChurn}
                  datasetKey={selectedDataset || s?.dataset_key}
                  setGlobalSimResult={setGlobalSimResult}
                  fetchLlmHypotheses={fetchLlmHypotheses}
                  llmLoading={llmLoading}
                  llmHypotheses={llmHypotheses}
                  onViewAccounts={(filterPayload) => {
                    setSegmentFilter(null);
                    setActionAccountFilter({ ...filterPayload, datasetKey: datasetContextKey });
                    setActiveTab('users');
                  }}
                />
              )}

              {activeTab === 'users' && (
                <UsersTab
                  setShapUser={setShapUser}
                  data={data}
                  s={s}
                  globalSimResult={globalSimResult}
                  exportPDF={exportPDF}
                  setActiveTab={setActiveTab}
                  setShowGuide={setShowGuide}
                  segmentData={segmentData}
                  lifecycleData={lifecycleData}
                  segChurn={segChurn}
                  shapData={shapData}
                  cohorts={cohorts}
                  productMix={productMix}
                  rar={rar}
                  totalUsers={totalUsers}
                  churnPct={churnPct}
                  segmentFilter={segmentFilter}
                  onClearSegmentFilter={() => setSegmentFilter(null)}
                  customAccountFilter={activeActionFilter}
                  onClearCustomFilter={() => setActionAccountFilter(null)}
                />
              )}

              {activeTab === 'experiments' && (
                <div style={{ gridColumn: 'span 12' }}>
                  <Section span={12} delay={0} initial={false}>
                    <ActiveExperiments
                      hypotheses={s?.hypotheses}
                      segments={s?.segments}
                      metrics={s?.metrics}
                      summary={s}
                      users={data?.users}
                      onNavigate={(tab) => setActiveTab(tab)}
                    />
                  </Section>
                </div>
              )}
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
