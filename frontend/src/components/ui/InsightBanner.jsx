import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, X, ChevronRight, Users, AlertTriangle,
  DollarSign, Target, CheckCircle2
} from 'lucide-react';

/**
 * InsightBanner — Plain-English "What does this mean?" slideshow
 * Shown right after the user uploads data.
 * Designed for non-technical decision-makers.
 */
export default function InsightBanner({ s, totalUsers, churnPct, revAtRisk, potentialSaved, onDismiss }) {
  const [step, setStep] = useState(0);

  const fmtCurrency = (val) => {
    const num = typeof val === 'object' ? Number(val?.value ?? val?.total ?? 0) : Number(val || 0);
    if (isNaN(num) || !isFinite(num)) return '0';
    if (num >= 10000000) return `${(num / 10000000).toFixed(1)} Crore`;
    if (num >= 100000) return `${(num / 100000).toFixed(1)} Lakh`;
    if (num >= 1000) return `${(num / 1000).toFixed(0)}K`;
    return Math.round(num).toLocaleString('en-IN');
  };

  const topRiskSeg = [...(s?.segment_churn || [])].sort((a, b) => b.avg_churn - a.avg_churn)[0];

  const slides = [
    {
      icon: Sparkles,
      color: '#6366f1',
      bg: 'rgba(99,102,241,0.08)',
      title: 'Your data has been analysed!',
      headline: `We scanned ${Number(totalUsers || 0).toLocaleString()} customer records for you.`,
      body: `FinSight read your uploaded data and worked out which customers are happy, which ones are about to leave, and how much money you can save by acting now. Keep reading for a quick plain-English summary — no tech knowledge needed!`,
      cta: 'Next: Who are my customers?',
    },
    {
      icon: Users,
      color: '#06b6d4',
      bg: 'rgba(6,182,212,0.08)',
      title: 'Who are your customers?',
      headline: `Your customers are grouped into 5 behaviour types.`,
      body: `FinSight automatically sorted every customer into a group:\n\n- Champions — your best, most loyal customers\n- Loyalists — reliable, regular users\n- Promising — new users showing great potential\n- At Risk — were active but going quiet lately\n- Hibernating — haven't engaged in a long time\n\nThe charts below show how many customers are in each group.`,
      cta: 'Next: Who is leaving?',
    },
    {
      icon: AlertTriangle,
      color: '#f43f5e',
      bg: 'rgba(244,63,94,0.08)',
      title: `${churnPct}% of customers are at risk of leaving`,
      headline: `About ${churnPct} out of every 100 customers might stop using your product soon.`,
      body: topRiskSeg
        ? `The group most at risk is "${topRiskSeg.segment}" — about ${(topRiskSeg.avg_churn * 100).toFixed(0)}% of them are flagged as likely to leave. These are customers whose activity has recently dropped. The good news: you can contact them now before they go.`
        : `Our AI scanned every customer's past behaviour and flagged those most likely to stop using your product in the next 1–3 months.`,
      cta: 'Next: How much money is at stake?',
    },
    {
      icon: DollarSign,
      color: '#f59e0b',
      bg: 'rgba(245,158,11,0.08)',
      title: 'Here is how much money is at stake',
      headline: `Up to ₹${fmtCurrency(revAtRisk)} in revenue could be lost.`,
      body: `This is the amount your business could lose over the next 3 months if the at-risk customers leave without any action.\n\nBut here is the exciting part: FinSight estimates you can recover up to ₹${fmtCurrency(potentialSaved)} of that by running targeted outreach campaigns to bring them back.`,
      cta: 'Next: What should I do?',
    },
    {
      icon: Target,
      color: '#10b981',
      bg: 'rgba(16,185,129,0.08)',
      title: 'Here is your action plan',
      headline: 'Your dashboard shows exactly who to contact and what to say.',
      body: `Go to "Simulation & Interventions" (tab at the top) to see your ready-made playbook:\n\n• Which customers to reach out to first\n• What kind of offer or message works best per group\n• How much revenue each action can save\n\nYou do not need to understand AI or statistics — just follow the recommendations!`,
      cta: 'Got it — show me my dashboard!',
    },
  ];

  const slide = slides[step];
  const Icon = slide.icon;
  const isLast = step === slides.length - 1;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -16 }}
        style={{
          margin: '0 0 1.5rem 0',
          borderRadius: '20px',
          border: `1.5px solid ${slide.color}30`,
          background: `linear-gradient(135deg, ${slide.bg}, #ffffff 75%)`,
          boxShadow: `0 8px 32px ${slide.color}12`,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* top gradient line */}
        <div style={{ height: 4, background: `linear-gradient(90deg, ${slide.color}, ${slide.color}50)` }} />

        <div style={{ padding: '1.75rem 2rem' }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
              <div style={{
                width: 48, height: 48, borderRadius: '14px',
                background: slide.bg,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: `1px solid ${slide.color}25`,
              }}>
                <Icon size={24} style={{ color: slide.color }} />
              </div>
              <div>
                <div style={{ fontSize: '0.65rem', fontWeight: 900, color: slide.color, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.15rem' }}>
                  Plain English Guide &nbsp;·&nbsp; Step {step + 1} of {slides.length}
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 900, color: '#1e293b' }}>{slide.title}</div>
              </div>
            </div>
            <button
              onClick={onDismiss}
              style={{ background: 'rgba(100,116,139,0.1)', border: 'none', borderRadius: '8px', padding: '0.4rem 0.45rem', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center' }}
              title="Dismiss this guide"
            >
              <X size={15} />
            </button>
          </div>

          {/* Slide content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.18 }}
            >
              <h3 style={{ margin: '0 0 0.65rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.4 }}>
                {slide.headline}
              </h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: 1.75, fontWeight: 500, whiteSpace: 'pre-line' }}>
                {slide.body}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Progress + CTA */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.5rem' }}>
            <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setStep(i)}
                  aria-label={`Go to step ${i + 1}`}
                  style={{
                    width: i === step ? 22 : 7, height: 7, borderRadius: 4,
                    border: 'none', cursor: 'pointer', padding: 0,
                    background: i === step ? slide.color : '#e2e8f0',
                    transition: 'all 0.3s',
                  }}
                />
              ))}
            </div>
            <button
              onClick={() => isLast ? onDismiss() : setStep(prev => prev + 1)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.45rem',
                background: slide.color, color: '#fff',
                border: 'none', borderRadius: '12px',
                padding: '0.6rem 1.15rem',
                fontWeight: 800, fontSize: '0.82rem',
                cursor: 'pointer',
                boxShadow: `0 4px 12px ${slide.color}35`,
              }}
            >
              {isLast
                ? <><CheckCircle2 size={15} /> {slide.cta}</>
                : <>{slide.cta} <ChevronRight size={15} /></>
              }
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
