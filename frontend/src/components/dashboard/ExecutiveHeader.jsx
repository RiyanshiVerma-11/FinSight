import { ShieldCheck, AlertTriangle, FileText } from 'lucide-react';

export default function ExecutiveHeader({ totalUsers, s, onExportAll }) {
  const auc = s?.metrics?.roc_auc;
  const isHigh = auc > 0.75;
  const isMod = auc > 0.60 && auc <= 0.75;
  const aucColor = isHigh ? '#047857' : isMod ? '#b45309' : '#be123c';
  const aucBg = isHigh ? 'rgba(5,150,105,0.08)' : isMod ? 'rgba(217,119,6,0.1)' : 'rgba(225,29,72,0.08)';
  const aucLabel = isHigh ? 'High Accuracy' : isMod ? 'Fair Accuracy' : 'Low Accuracy';

  return (
    <header
      className="exec-header"
      style={{
        padding: '1.05rem 0 0.85rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '0.75rem',
        flexWrap: 'wrap',
        background: '#ffffff',
        color: '#0f172a',
        borderRadius: 0,
        borderBottom: '1px solid #e2e8f0'
      }}
    >
      <div style={{ minWidth: 0 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, letterSpacing: '-0.03em', margin: 0, color: '#0f172a', lineHeight: 1.2 }}>
          Executive Intelligence Dashboard
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem', fontSize: '0.82rem', color: '#475569', fontWeight: 500, marginTop: '0.45rem' }}>
          <span style={{
            color: '#047857',
            background: 'rgba(5,150,105,0.08)',
            padding: '0.16rem 0.6rem',
            borderRadius: '999px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            fontSize: '0.76rem',
            fontWeight: 700
          }}>
            <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', background: '#059669' }} />
            Live &amp; Ready
          </span>
          <span aria-hidden="true" style={{ color: '#cbd5e1' }}>|</span>
          <span style={{ color: '#334155', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{`${(totalUsers || 0).toLocaleString()} Customers Checked`}</span>
          {auc ? (
            <span
              title={`Technical score (ROC-AUC): ${(auc * 100).toFixed(1)}%`}
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                color: aucColor,
                background: aucBg,
                padding: '0.16rem 0.6rem',
                borderRadius: '999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'help'
              }}
            >
              {isHigh ? <ShieldCheck size={13} aria-hidden="true" /> : <AlertTriangle size={13} aria-hidden="true" />}
              {`${aucLabel} (${(auc * 100).toFixed(1)}%)`}
            </span>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={onExportAll}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          background: '#0f172a',
          color: '#ffffff',
          border: 'none',
          padding: '0.58rem 1rem',
          borderRadius: '8px',
          fontWeight: 700,
          cursor: 'pointer',
          fontSize: '0.82rem',
          whiteSpace: 'nowrap'
        }}
      >
        <FileText size={15} aria-hidden="true" />
        Download PDF Summary
      </button>
    </header>
  );
}
