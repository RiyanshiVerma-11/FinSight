import React from 'react';
import { LayoutDashboard, ShieldCheck, AlertTriangle, FileText } from 'lucide-react';

export default function ExecutiveHeader({ totalUsers, s, onExportAll }) {
  const auc = s?.metrics?.roc_auc;
  const aucColor = auc > 0.75 ? '#34d399' : auc > 0.60 ? '#fbbf24' : '#fb7185';
  const aucBg = auc > 0.75 ? 'rgba(16,185,129,0.14)' : auc > 0.60 ? 'rgba(245,158,11,0.14)' : 'rgba(244,63,94,0.14)';
  const aucBorder = auc > 0.75 ? 'rgba(52,211,153,0.3)' : auc > 0.60 ? 'rgba(251,191,36,0.3)' : 'rgba(251,113,133,0.3)';
  const aucLabel = auc > 0.75 ? 'High Confidence' : auc > 0.60 ? 'Moderate Confidence' : 'Low Confidence';

  return (
    <div
      className="exec-header"
      style={{
        padding: '1rem 1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '1rem',
        flexWrap: 'wrap',
        background: 'linear-gradient(125deg, #0f172a 0%, #1e293b 100%)',
        borderBottom: '1px solid rgba(255,255,255,0.08)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0 }}>
        <div
          style={{
            background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
            width: 40,
            height: 40,
            borderRadius: '11px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            flexShrink: 0
          }}
        >
          <LayoutDashboard size={20} />
        </div>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.025em', margin: 0, color: '#ffffff', lineHeight: 1.2 }}>
            Executive Intelligence Dashboard
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.55rem', fontSize: '0.78rem', color: 'rgba(255,255,255,0.7)', fontWeight: 600, marginTop: '0.25rem' }}>
            <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#34d399' }} />
              Live System Active
            </span>
            <span style={{ color: 'rgba(255,255,255,0.35)' }}>•</span>
            <span style={{ color: 'rgba(255,255,255,0.9)' }}>{`${(totalUsers || 0).toLocaleString()} Profiles Analyzed`}</span>
            {auc ? (
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: aucColor,
                  background: aucBg,
                  padding: '0.16rem 0.55rem',
                  borderRadius: '999px',
                  border: `1px solid ${aucBorder}`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem'
                }}
              >
                {auc > 0.75 ? <ShieldCheck size={11} /> : <AlertTriangle size={11} />}
                {`${aucLabel} (AUC: ${(auc * 100).toFixed(1)}%)`}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <button
        onClick={onExportAll}
        className="btn-export-premium"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          background: '#ffffff',
          color: '#0f172a',
          border: '1px solid #e2e8f0',
          padding: '0.55rem 1.05rem',
          borderRadius: '10px',
          fontWeight: 700,
          cursor: 'pointer',
          fontSize: '0.8rem',
          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
          whiteSpace: 'nowrap'
        }}
      >
        <FileText size={15} color="#4f46e5" />
        Generate Board Briefing
      </button>
    </div>
  );
}
