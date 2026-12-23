export const APP_VERSION = 'v3.2.0';

export const COLORS = ['#10b981', '#6366f1', '#06b6d4', '#f59e0b', '#f43f5e', '#8b5cf6'];

export const SEGMENT_COLORS = {
  'Champions': '#059669',       // Emerald
  'Loyalists': '#4f46e5',       // Indigo
  'Promising': '#0891b2',       // Cyan
  'About to Sleep': '#d97706',  // Amber (Urgent high-value)
  'At Risk': '#e11d48',         // Rose
  'Hibernating': '#64748b',     // Slate
  'Needs Attention': '#f59e0b', // Amber
  'New': '#7c3aed',             // Violet
};

export const CHART_COLORS = ['#4f46e5', '#059669', '#d97706', '#e11d48', '#0891b2', '#7c3aed'];

export const PERSONA_DEFINITIONS = {
  'Champions': {
    label: 'Top',
    tagline: 'Best spenders · keep happy',
    whatToDo: 'Reward loyalty with early access or VIP perks — avoid unnecessary discounts.',
    description: 'Your highest-spending, most active customers.',
    color: '#059669',
    upi: 'Frequent daily UPI users with high spend. Your best accounts — keep them happy with perks, not discounts.',
    tax: 'High-income individuals with complex filings. High value and sensitive to service quality.',
    retail: 'Big spenders who shop weekly with the highest average order value.',
    bank_churn: 'High-net-worth customers with multiple active products and stable balances.',
    banking: 'High-net-worth customers with multiple active products and stable balances.'
  },
  'Loyalists': {
    label: 'Regular',
    tagline: 'Steady repeat users · grow value',
    whatToDo: 'Keep them engaged with subtle cross-sells and effortless repeat flows.',
    description: 'Consistent repeat customers who form the backbone of revenue.',
    color: '#4f46e5',
    upi: 'Steady users paying via UPI every week. Reliable and predictable.',
    tax: 'Consistent salaried filers returning every season with low friction.',
    retail: 'Repeat shoppers with a steady purchase cadence.',
    bank_churn: 'Long-tenure customers with steady deposits and consistent card usage.',
    banking: 'Long-tenure customers with steady deposits and consistent card usage.'
  },
  'Promising': {
    label: 'Growing',
    tagline: 'Building habit · watch closely',
    whatToDo: 'Run habit-building nudges (e.g. cashback streaks) to turn them into Regular users.',
    description: 'Newer or mid-tier users still forming a habit — often holding major revenue at risk if ignored.',
    color: '#0891b2',
    upi: 'Developing UPI accounts that still need consistent habit loops to stick around.',
    tax: 'Recent users exploring premium filing services.',
    retail: 'Recent buyers who returned for a second order and can become regulars.',
    bank_churn: 'New account holders adding balances or exploring secondary products.',
    banking: 'New account holders adding balances or exploring secondary products.'
  },
  'About to Sleep': {
    label: 'Fading',
    tagline: 'Big spenders dropping · act now',
    whatToDo: 'Trigger an urgent personalized win-back offer before they switch to a competitor.',
    description: 'High-value customers whose recent activity is slowing down quickly.',
    color: '#d97706',
    upi: 'Higher-spend UPI users going quiet between payments. High loss per churned user.',
    tax: 'Valuable prior filers who have not logged in ahead of the deadline.',
    retail: 'Higher-value shoppers overdue for their next order.',
    bank_churn: 'Previously steady accounts showing early signs of disengagement.',
    banking: 'Previously steady accounts showing early signs of disengagement.'
  },
  'At Risk': {
    label: 'Slowing',
    tagline: 'Activity dipping · check trend',
    whatToDo: 'Check ML churn risk first — send a light check-in nudge only to accounts with rising risk.',
    description: 'Previously active users whose recent rhythm dipped by RFM rules — verify against ML risk.',
    color: '#e11d48',
    upi: 'Previously frequent UPI users showing slower cadence; prioritize those with higher ML risk.',
    tax: 'Previous filers lagging behind their usual deadline pattern.',
    retail: 'Frequent shoppers overdue compared to their normal interval.',
    bank_churn: 'Customers with declining balances or reduced card/SIP activity.',
    banking: 'Customers with declining balances or reduced card/SIP activity.'
  },
  'Hibernating': {
    label: 'Inactive',
    tagline: 'Gone quiet · low-cost reminder',
    whatToDo: 'Use low-cost automated Email/WhatsApp reminders rather than expensive incentives.',
    description: 'Dormant, lower-spend accounts that have not transacted recently.',
    color: '#64748b',
    upi: 'Quiet wallets with minimal recent activity. Best suited for cheap automated reactivation.',
    tax: 'Historical users who have not filed in recent cycles.',
    retail: 'Lapsed shoppers from over 6 months ago.',
    bank_churn: 'Minimum-balance accounts with no recent activity.',
    banking: 'Minimum-balance accounts with no recent activity.'
  },
  'Needs Attention': {
    label: 'Irregular',
    tagline: 'Uneven usage · fix friction',
    whatToDo: 'Inspect failed transactions or drop-off points and fix friction before offering discounts.',
    description: 'Users with uneven engagement patterns or payment friction.',
    color: '#f59e0b',
    upi: 'Occasional users hitting payment failures or inconsistent spend.',
    tax: 'Users who started filing but paused midway due to friction.',
    retail: 'Browsers who add to cart frequently but drop off at checkout.',
    bank_churn: 'Customers showing erratic usage or declining credit signals.',
    banking: 'Customers showing erratic usage or declining credit signals.'
  },
  'New': {
    label: 'New',
    tagline: 'Just joined · secure 2nd order',
    whatToDo: 'Send a simple 2nd-transaction welcome perk within 7 days to lock in the habit.',
    description: 'Recently acquired users in their first activation window.',
    color: '#7c3aed',
    upi: 'Newly registered users completing their first UPI transactions.',
    tax: 'First-time filers who need guided onboarding.',
    retail: 'First-time buyers needing a smooth second-purchase prompt.',
    bank_churn: 'New account holders acquired within the last 30 days.',
    banking: 'New account holders acquired within the last 30 days.'
  }
};

export const FEATURE_LABELS = {
  'ipi_median': 'Days Between Payments',
  'ipi median': 'Days Between Payments',
  'ipi_std': 'Payment Gap Volatility',
  'ipi std': 'Payment Gap Volatility',
  'ipi_consistency': 'Habit Consistency',
  'ipi consistency': 'Habit Consistency',
  'ipi_ratio': 'Current Gap vs. Usual',
  'ipi ratio': 'Current Gap vs. Usual',
  'recency': 'Days Since Last Payment',
  'recency_deviation': 'Gap vs. Usual Habit',
  'recency deviation': 'Gap vs. Usual Habit',
  'recency_pct': 'Inactivity Percentile',
  'recency pct': 'Inactivity Percentile',
  'recency_x_ipi': 'Overdue Habit Score',
  'recency x ipi': 'Overdue Habit Score',
  'frequency': 'Transaction Count',
  'log_frequency': 'Transaction Frequency',
  'log frequency': 'Transaction Frequency',
  'frequency_velocity': 'Transaction Pace',
  'frequency velocity': 'Transaction Pace',
  'frequency_trend': 'Activity Trend',
  'frequency trend': 'Activity Trend',
  'monetary': 'Total Spend (₹)',
  'log_monetary': 'Spend Scale (₹)',
  'log monetary': 'Spend Scale (₹)',
  'monetary_velocity': 'Daily Spend Pace',
  'monetary velocity': 'Daily Spend Pace',
  'monetary_trend': 'Spend Trend',
  'monetary trend': 'Spend Trend',
  'monetary_ratio': 'Recent vs. Avg Spend',
  'monetary ratio': 'Recent vs. Avg Spend',
  'monetary_per_txn': 'Avg Transaction Size',
  'monetary per txn': 'Avg Transaction Size',
  'monetary_x_frequency': 'Spend × Frequency Value',
  'monetary x frequency': 'Spend × Frequency Value',
  'avg_basket_value': 'Avg Order Value',
  'avg basket value': 'Avg Order Value',
  'log_avg_basket_value': 'Avg Order Value',
  'log avg basket value': 'Avg Order Value',
  'log_monetary_velocity': 'Spend Pace',
  'log monetary velocity': 'Spend Pace',
  'max_spend': 'Peak Transaction (₹)',
  'max spend': 'Peak Transaction (₹)',
  'log_max_spend': 'Peak Transaction (₹)',
  'log max spend': 'Peak Transaction (₹)',
  'min_spend': 'Smallest Transaction (₹)',
  'min spend': 'Smallest Transaction (₹)',
  'monetary_std': 'Spend Volatility',
  'monetary std': 'Spend Volatility',
  'recent_spend_ratio': 'Recent Spend Share',
  'recent spend ratio': 'Recent Spend Share',
  'failure_rate': 'Payment Failure Rate',
  'failure rate': 'Payment Failure Rate',
  'is_failure': 'Recent Failed Payment',
  'is failure': 'Recent Failed Payment',
  'account_age_days': 'Account Tenure (Days)',
  'account age days': 'Account Tenure (Days)',
  'mcc': 'Merchant Category',
  'rfm_score': 'Loyalty Score',
  'rfm score': 'Loyalty Score',
};

export const DOMAIN_UI_CONFIG = {
  upi: {
    label: 'UPI & Payment Logs',
    breakdownTitle: 'Top Payees & Merchants by Risk',
    breakdownBadge: 'PAYEE INSIGHTS',
    breakdownDesc: 'Ranks the most frequent payees and merchants and highlights which ones attract higher-risk or loyal payers.',
    entityColumn: 'Payee / Merchant',
    countColumn: 'Payers',
    avgActivityLabel: 'Avg Payments',
    customerSingular: 'payer',
    customerPlural: 'payers',
  },
  tax: {
    label: 'Tax / Form 26AS Records',
    breakdownTitle: 'Top Deductors & Income Sources',
    breakdownBadge: 'DEDUCTOR INSIGHTS',
    breakdownDesc: 'Ranks top TDS deductors and income sources and shows which ones associate with higher or lower retention risk.',
    entityColumn: 'Deductor / Source',
    countColumn: 'Taxpayers',
    avgActivityLabel: 'Avg Credits',
    customerSingular: 'taxpayer',
    customerPlural: 'taxpayers',
  },
  retail: {
    label: 'Retail Transactional Data',
    breakdownTitle: 'Top Products Correlated with Churn',
    breakdownBadge: 'AI INSIGHTS',
    breakdownDesc: 'Ranks top products by unique shoppers and highlights which items attract higher-risk or repeat buyers.',
    entityColumn: 'Product Name',
    countColumn: 'Buyers',
    avgActivityLabel: 'Avg Orders',
    customerSingular: 'shopper',
    customerPlural: 'shoppers',
  },
  bank_churn: {
    label: 'Banking Customer Accounts',
    breakdownTitle: 'Top Account Types by Risk',
    breakdownBadge: 'ACCOUNT INSIGHTS',
    breakdownDesc: 'Highlights key account categories and how strongly each correlates with customer attrition.',
    entityColumn: 'Account Category',
    countColumn: 'Accounts',
    avgActivityLabel: 'Avg Products',
    customerSingular: 'account holder',
    customerPlural: 'account holders',
  },
  generic: {
    label: 'Customer Activity Logs',
    breakdownTitle: 'Top Categories & Items by Risk',
    breakdownBadge: 'CATEGORY INSIGHTS',
    breakdownDesc: 'Ranks your top categories or items by unique customers and highlights which ones link to higher leaving risk.',
    entityColumn: 'Category / Item',
    countColumn: 'Customers',
    avgActivityLabel: 'Avg Activity',
    customerSingular: 'customer',
    customerPlural: 'customers',
  },
};

export function getDomainUi(domain) {
  const key = String(domain || 'generic').toLowerCase();
  if (key === 'banking') return DOMAIN_UI_CONFIG.bank_churn;
  return DOMAIN_UI_CONFIG[key] || DOMAIN_UI_CONFIG.generic;
}
