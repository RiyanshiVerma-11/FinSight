import { PERSONA_DEFINITIONS } from './constants';
import { formatCurrency, formatFeatureName, segmentToPersona } from './formatters';

function medianOf(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Derive a concise, data-backed trigger pill and detailed reason for an account.
 */
export function derivePrimaryTrigger(user, thresholds = { high: 0.5, critical: 0.7 }) {
  if (!user) {
    return { pill: 'No signal', detail: 'No behavioral metrics available', kind: 'neutral' };
  }

  const hasRecency = typeof user.recency === 'number' && !Number.isNaN(user.recency);
  const recencyDays = hasRecency ? Math.max(0, Math.round(user.recency)) : 0;
  const ipiMedian = typeof user.ipi_median === 'number' ? Math.round(user.ipi_median) : 0;
  const ipiRatio = Number(user.ipi_ratio ?? 0);
  const monTrend = typeof user.monetary_trend === 'number' ? user.monetary_trend : null;
  const freqTrend = typeof user.frequency_trend === 'number' ? user.frequency_trend : null;
  const failureRate = typeof user.failure_rate === 'number' ? user.failure_rate : 0;
  const freq = Number(user.frequency ?? 0);
  const prob = Number(user.churn_probability ?? 0);

  if (failureRate >= 0.2) {
    const pct = Math.round(failureRate * 100);
    return {
      pill: `${pct}% failed txns`,
      detail: `${pct}% of recent payment attempts failed`,
      kind: 'failure',
    };
  }

  if (monTrend !== null && monTrend <= 0.75) {
    const dropPct = Math.min(99, Math.max(1, Math.round((1 - monTrend) * 100)));
    return {
      pill: `Spend -${dropPct}%`,
      detail: `Recent spend dropped ${dropPct}% compared to earlier activity`,
      kind: 'spend_drop',
    };
  }

  if (hasRecency && ipiMedian > 0 && ipiRatio >= 1.8 && recencyDays >= 14) {
    return {
      pill: 'Missed cycle',
      detail: `${recencyDays}d since last activity vs. ${ipiMedian}d usual cycle`,
      kind: 'missed_cycle',
    };
  }

  if (hasRecency && recencyDays >= 21) {
    return {
      pill: `${recencyDays}d inactive`,
      detail: `No recorded activity for ${recencyDays} days`,
      kind: 'inactive',
    };
  }

  if (freqTrend !== null && freqTrend <= 0.75) {
    const dropPct = Math.min(99, Math.max(1, Math.round((1 - freqTrend) * 100)));
    return {
      pill: `Activity -${dropPct}%`,
      detail: `Transaction cadence slowed by ${dropPct}% vs. earlier period`,
      kind: 'activity_drop',
    };
  }

  if (freq > 0 && freq <= 2) {
    const count = Math.round(freq);
    return {
      pill: `Only ${count} txn${count === 1 ? '' : 's'}`,
      detail: `Low repeat depth (${count} total transaction${count === 1 ? '' : 's'})`,
      kind: 'low_repeat',
    };
  }

  if (prob >= (thresholds?.high ?? 0.5)) {
    return {
      pill: hasRecency ? `${recencyDays}d since active` : 'Risk signals',
      detail: 'Elevated churn risk across combined recency and spend signals',
      kind: 'risk',
    };
  }

  return {
    pill: 'Steady cadence',
    detail: hasRecency ? `Active ${recencyDays}d ago · within normal cycle` : 'Healthy activity pattern',
    kind: 'healthy',
  };
}

/**
 * Build a 4-period spend trajectory consistent with total spend & monetary_trend.
 */
export function buildCustomerSpendTrend(user) {
  const total = Math.max(0, Number(user?.monetary ?? 0));
  const rawTrend = typeof user?.monetary_trend === 'number' && user.monetary_trend > 0
    ? user.monetary_trend
    : 1;
  const recency = Number(user?.recency ?? 0);
  const recentShare = typeof user?.recent_spend_ratio === 'number'
    ? Math.min(0.95, Math.max(0.02, user.recent_spend_ratio))
    : null;

  if (total === 0) {
    return {
      points: [
        { period: 'Early', spend: 0 },
        { period: 'Mid', spend: 0 },
        { period: 'Recent', spend: 0 },
        { period: 'Latest', spend: 0 },
      ],
      trendPct: 0,
    };
  }

  const oldHalf = total / (1 + rawTrend);
  const newHalf = total - oldHalf;
  const p1 = oldHalf * 0.52;
  const p2 = oldHalf * 0.48;

  let p3;
  let p4;
  if (recency >= 45) {
    p3 = newHalf * 0.72;
    p4 = newHalf * 0.28;
  } else if (recentShare !== null) {
    p4 = Math.min(newHalf, total * recentShare);
    p3 = Math.max(0, newHalf - p4);
  } else {
    p3 = newHalf * 0.48;
    p4 = newHalf * 0.52;
  }

  return {
    points: [
      { period: 'Early', spend: Math.round(p1) },
      { period: 'Mid', spend: Math.round(p2) },
      { period: 'Recent', spend: Math.round(p3) },
      { period: 'Latest', spend: Math.round(p4) },
    ],
    trendPct: Math.round((rawTrend - 1) * 100),
  };
}

/**
 * Compute priority ranking score for an account.
 */
export function computePriorityScore(user, maxLtv = 1) {
  if (typeof user?.priority_score === 'number' && !Number.isNaN(user.priority_score)) {
    return user.priority_score;
  }
  const ltv = Number(user?.predicted_ltv ?? user?.monetary ?? 0);
  const freqScore = Number(user?.frequency_score ?? 1);
  return Number(user?.churn_probability ?? 0) * (ltv / Math.max(maxLtv, 1)) * freqScore * 100;
}

/**
 * Filter accounts by quick filter chip, custom action filter, segment filter, and search query.
 */
export function filterPriorityAccounts(
  users = [],
  {
    searchQuery = '',
    quickFilter = 'all',
    customFilter = null,
    segmentFilter = null,
    thresholds = { high: 0.5, critical: 0.7 },
  } = {}
) {
  if (!Array.isArray(users) || users.length === 0) return [];

  const rarValues = users.map((u) => Number(u.revenue_at_risk || 0)).filter((v) => v > 0);
  const monValues = users.map((u) => Number(u.monetary || 0)).filter((v) => v > 0);
  const highRarCutoff = medianOf(rarValues);
  const highMonCutoff = medianOf(monValues);

  const customUserIdSet = customFilter?.userIds ? new Set(customFilter.userIds.map(String)) : null;
  const query = searchQuery.trim().toLowerCase();

  return users.filter((u) => {
    if (segmentFilter && u.segment !== segmentFilter) return false;
    if (customUserIdSet && !customUserIdSet.has(String(u.user_id))) return false;

    const prob = Number(u.churn_probability || 0);
    const rar = Number(u.revenue_at_risk || 0);
    const mon = Number(u.monetary || 0);
    const recency = Number(u.recency || 0);

    if (quickFilter === 'critical' && prob < thresholds.critical) {
      return false;
    }
    if (quickFilter === 'high_value') {
      const isAtRisk = prob >= thresholds.high;
      const isHighValue = highRarCutoff > 0 ? rar >= highRarCutoff : mon >= highMonCutoff;
      if (!isAtRisk || !isHighValue) return false;
    }
    if (quickFilter === 'dormant') {
      const isDormant = recency >= 45 || u.segment === 'Hibernating' || u.segment === 'About to Sleep';
      if (!isDormant) return false;
    }

    if (query) {
      const idMatch = String(u.user_id || '').toLowerCase().includes(query);
      const segMatch = String(u.segment || '').toLowerCase().includes(query);
      const personaMatch = segmentToPersona(u.segment).toLowerCase().includes(query);
      const triggerMatch = derivePrimaryTrigger(u, thresholds).pill.toLowerCase().includes(query);
      if (!idMatch && !segMatch && !personaMatch && !triggerMatch) return false;
    }

    return true;
  });
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildFilteredAccountsCsv(accounts = [], thresholds = { high: 0.5, critical: 0.7 }) {
  const headers = [
    'customer_id',
    'segment',
    'risk_pct',
    'risk_level',
    'total_spend',
    'last_active_days',
    'primary_trigger',
    'revenue_at_risk',
    'rfm_score',
    'rfm_raw',
  ];
  const rows = accounts.map((u) => {
    const prob = Number(u.churn_probability || 0);
    const riskLevel = prob >= thresholds.critical ? 'Critical' : prob >= thresholds.high ? 'Watch' : 'Healthy';
    const trigger = derivePrimaryTrigger(u, thresholds);
    return [
      u.user_id,
      segmentToPersona(u.segment) || u.segment || '',
      `${(prob * 100).toFixed(1)}%`,
      riskLevel,
      Number(u.monetary || 0).toFixed(2),
      typeof u.recency === 'number' ? Math.round(u.recency) : '',
      trigger.pill,
      Number(u.revenue_at_risk || 0).toFixed(2),
      u.rfm_score ?? '',
      u.rfm_raw ?? '',
    ].map(escapeCsvCell).join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export function exportAccountsToCsv(accounts = [], thresholds = { high: 0.5, critical: 0.7 }, filename = 'priority_accounts_filtered.csv') {
  if (!accounts.length) return;
  const csv = buildFilteredAccountsCsv(accounts, thresholds);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function matchAccountsForHypothesis(h, users, thresholds, medians) {
  const theme = `${h?.driver || ''} ${h?.title || ''} ${h?.hypothesis || ''} ${h?.test || ''}`.toLowerCase();

  if (theme.includes('fail') || theme.includes('error')) {
    return users.filter((u) => Number(u.failure_rate || 0) > 0 || u.segment === 'Needs Attention');
  }
  if (theme.includes('onboard') || theme.includes('new') || theme.includes('2nd')) {
    return users.filter((u) => u.lifecycle === 'New' || u.segment === 'New');
  }
  if (
    theme.includes('recency') ||
    theme.includes('inactiv') ||
    theme.includes('delay') ||
    theme.includes('interval') ||
    theme.includes('idle') ||
    theme.includes('turnaround')
  ) {
    return users.filter(
      (u) => Number(u.recency || 0) >= 25 || Number(u.ipi_ratio || 0) >= 1.8 || Number(u.churn_probability || 0) >= thresholds.critical
    );
  }
  if (
    theme.includes('monetary') ||
    theme.includes('spend') ||
    theme.includes('velocity') ||
    theme.includes('wallet') ||
    theme.includes('high-tier') ||
    theme.includes('high-value') ||
    theme.includes('tds')
  ) {
    return users.filter(
      (u) => Number(u.churn_probability || 0) >= thresholds.high && Number(u.monetary || 0) >= medians.monetary
    );
  }
  if (
    theme.includes('frequency') ||
    theme.includes('count') ||
    theme.includes('diversity') ||
    theme.includes('section') ||
    theme.includes('quarter') ||
    theme.includes('engagement')
  ) {
    return users.filter(
      (u) =>
        Number(u.frequency_trend ?? 1) < 0.95 ||
        Number(u.frequency || 0) <= medians.frequency ||
        u.segment === 'Promising' ||
        u.segment === 'Needs Attention'
    );
  }
  return users.filter((u) => Number(u.churn_probability || 0) >= thresholds.high);
}

/**
 * Group backend hypotheses + segment opportunities into Priority Buckets with real account impact.
 */
export function buildActionRecommendations({
  hypotheses = [],
  users = [],
  segChurn = [],
  s = {},
  thresholds = { high: 0.5, critical: 0.7 },
}) {
  const safeUsers = Array.isArray(users) ? users : [];
  const medians = {
    monetary: medianOf(safeUsers.map((u) => Number(u.monetary || 0)).filter((v) => v > 0)),
    frequency: medianOf(safeUsers.map((u) => Number(u.frequency || 0)).filter((v) => v > 0)),
  };

  const items = [];
  const coveredSegments = new Set();

  (hypotheses || []).forEach((h, idx) => {
    let matched = matchAccountsForHypothesis(h, safeUsers, thresholds, medians);
    if (matched.length === 0 && safeUsers.length > 0) {
      matched = safeUsers.filter((u) => Number(u.churn_probability || 0) >= thresholds.high);
    }
    if (matched.length === 0 && safeUsers.length > 0) {
      matched = [...safeUsers].sort((a, b) => (b.churn_probability || 0) - (a.churn_probability || 0)).slice(0, 25);
    }

    const totalRar = matched.reduce((sum, u) => sum + Number(u.revenue_at_risk || 0), 0);
    const rawImpact = String(h.impact || '').toLowerCase();
    let bucket = 'followup';
    if (rawImpact === 'critical' || rawImpact === 'high') {
      bucket = 'immediate';
    } else if (rawImpact === 'low') {
      bucket = 'preventive';
    }

    items.push({
      id: `hyp-${idx}`,
      bucket,
      impact: h.impact || (bucket === 'immediate' ? 'High' : 'Medium'),
      title: h.title || `Recommendation ${idx + 1}`,
      driver: formatFeatureName(h.driver || 'Behavioral Signal'),
      summary: h.test || h.action || 'Launch targeted retention outreach for affected accounts.',
      reasoning: h.hypothesis || 'Model attribution indicates elevated attrition risk across this behavioral cohort.',
      evidence: h.evidence || null,
      stat: h.stat || null,
      expectedLiftPct: h.expected_lift_pct || null,
      accountsCount: matched.length || Number(s?.metrics?.total_high_risk_users || 0),
      revenueAtRisk: totalRar,
      userIds: matched.map((u) => String(u.user_id)),
      filterLabel: `${h.title || formatFeatureName(h.driver)} (${matched.length})`,
    });
  });

  // Ensure Follow-up / Preventive buckets have real segment-driven actions when hypotheses only cover Immediate
  const hasFollowup = items.some((it) => it.bucket === 'followup');
  const candidateSegments = ['Promising', 'Needs Attention', 'Hibernating', 'New', 'About to Sleep', 'At Risk'];

  for (const segKey of candidateSegments) {
    const segUsers = safeUsers.filter((u) => u.segment === segKey);
    const segStats = (segChurn || []).find((x) => x.segment === segKey);
    const count = segUsers.length || Number(segStats?.count || 0);
    if (count === 0 || coveredSegments.has(segKey)) continue;

    const alreadyHasImmediate = items.some((it) => it.bucket === 'immediate');
    if (alreadyHasImmediate && hasFollowup && items.length >= 4) break;

    const persona = PERSONA_DEFINITIONS[segKey] || {};
    const label = persona.label || segKey;
    const isUrgentSeg = segKey === 'About to Sleep' || segKey === 'At Risk';
    const bucket = !alreadyHasImmediate && isUrgentSeg ? 'immediate' : 'followup';

    if (bucket === 'followup' && hasFollowup) continue;

    const rar = segUsers.reduce((sum, u) => sum + Number(u.revenue_at_risk || 0), 0)
      || Number(segStats?.total_revenue_at_risk ?? segStats?.revenue_at_risk ?? 0);
    const avgChurnPct = segStats
      ? (Number(segStats.avg_churn || 0) * 100).toFixed(1)
      : (segUsers.length
        ? ((segUsers.reduce((acc, u) => acc + Number(u.churn_probability || 0), 0) / segUsers.length) * 100).toFixed(1)
        : '0.0');

    coveredSegments.add(segKey);
    items.push({
      id: `seg-${segKey}`,
      bucket,
      impact: bucket === 'immediate' ? 'High' : 'Medium',
      title: `${label} (${segKey}) Retention Playbook`,
      driver: `${label} Segment`,
      summary: persona.whatToDo || 'Run targeted retention outreach for this customer group.',
      reasoning: `${persona.description || `${label} segment`} Currently ${count.toLocaleString()} profiles show ${avgChurnPct}% average leaving risk with ${formatCurrency(rar)} exposed.`,
      evidence: `Cohort avg risk: ${avgChurnPct}% across ${count.toLocaleString()} accounts`,
      stat: `${count.toLocaleString()} Profiles`,
      expectedLiftPct: bucket === 'immediate' ? 12 : 8,
      accountsCount: count,
      revenueAtRisk: rar,
      userIds: segUsers.map((u) => String(u.user_id)),
      filterLabel: `${label} (${count})`,
    });

    if (items.some((it) => it.bucket === 'followup') && items.some((it) => it.bucket === 'immediate')) {
      break;
    }
  }

  return {
    immediate: items.filter((it) => it.bucket === 'immediate'),
    followup: items.filter((it) => it.bucket === 'followup'),
    preventive: items.filter((it) => it.bucket === 'preventive'),
  };
}

/**
 * Build a ready-to-paste WhatsApp or Email retention message for a recommendation.
 */
export function buildPlaybookCopyText(rec, domain = 'generic', channel = 'whatsapp') {
  const title = rec?.title || 'Retention Playbook';
  const action = rec?.summary || 'a personalized retention offer';
  const driver = rec?.driver || 'recent activity';
  const domainTag = domain === 'tax'
    ? 'Tax Compliance Support'
    : domain === 'upi'
      ? 'FinSight Pay'
      : 'Customer Success Team';

  if (channel === 'email') {
    return [
      `Subject: ${title} — Quick Check-In`,
      '',
      'Hi [Customer Name],',
      '',
      `We noticed a change in your ${driver.toLowerCase()} and wanted to make sure everything is running smoothly.`,
      `Recommended Action: ${action}`,
      '',
      `Reply to this email or open your app to activate this benefit within 7 days.`,
      '',
      `Best regards,`,
      domainTag,
    ].join('\n');
  }

  return `Hi [Customer Name], we noticed a shift in your ${driver.toLowerCase()}. ${action} — valid for the next 7 days. Reply YES if you'd like us to activate this for you! (${domainTag})`;
}
