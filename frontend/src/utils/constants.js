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
    label: 'VIP Champions',
    tagline: 'Top spenders · protect & reward',
    description: 'Power users with the highest frequency and spend.',
    color: '#059669',
    upi: 'Frequent daily transactions with high wallet share. Your most valuable users — reward, do not over-discount.',
    tax: 'High-income individuals with complex, multi-section filings. High LTV and sensitive to service quality.',
    retail: 'Big spenders who shop weekly with the highest average order value.',
    bank_churn: 'High-net-worth individuals with multiple active products (Savings, Credit, Loan) and stable balances.',
    banking: 'High-net-worth individuals with multiple active products (Savings, Credit, Loan) and stable balances.'
  },
  'Loyalists': {
    label: 'Core Regulars',
    tagline: 'Steady repeat users · upsell & cross-sell',
    description: 'Consistent, regular users who form the backbone of revenue.',
    color: '#4f46e5',
    upi: 'Regular users relying on UPI for daily and weekly payments. Predictable and reliable.',
    tax: 'Consistent salaried filers returning every season with low maintenance.',
    retail: 'Repeat shoppers with a steady purchase cadence who value trust and relevance.',
    bank_churn: 'Long-tenure customers with steady salary deposits and consistent card usage.',
    banking: 'Long-tenure customers with steady salary deposits and consistent card usage.'
  },
  'Promising': {
    label: 'Growing Accounts',
    tagline: 'Watchlist · convert to repeat loyalists',
    description: 'Newer or mid-tier users with strong upside — and meaningful revenue exposure if neglected.',
    color: '#0891b2',
    upi: 'Developing UPI accounts that still need consistent habit loops to lock in retention.',
    tax: 'Recent users who have started exploring premium filing services.',
    retail: 'Recent buyers who returned for a second order and can become regulars.',
    bank_churn: 'New account holders adding balances or exploring secondary products.',
    banking: 'New account holders adding balances or exploring secondary products.'
  },
  'About to Sleep': {
    label: 'Slipping High-Value',
    tagline: 'Urgent win-back · spend dropping fast',
    description: 'High-value customers whose recent activity is slowing down.',
    color: '#d97706',
    upi: 'Active high-spend users going quiet between payments. High revenue loss per churned user.',
    tax: 'Valuable prior filers who have not logged in ahead of the filing window.',
    retail: 'Higher-AOV shoppers overdue for their next order.',
    bank_churn: 'Previously steady accounts showing early signs of disengagement.',
    banking: 'Previously steady accounts showing early signs of disengagement.'
  },
  'At Risk': {
    label: 'Cooling Regulars',
    tagline: 'Previously active · check engagement trend',
    description: 'Historically strong users flagged by RFM recency rules — verify against ML churn risk.',
    color: '#e11d48',
    upi: 'Previously frequent UPI users showing slower cadence; prioritize only if ML risk is elevated.',
    tax: 'Previous filers lagging behind their usual deadline pattern.',
    retail: 'Frequent shoppers overdue relative to their typical order interval.',
    bank_churn: 'Customers with declining balances or reduced card/SIP activity.',
    banking: 'Customers with declining balances or reduced card/SIP activity.'
  },
  'Hibernating': {
    label: 'Dormant Accounts',
    tagline: 'Gone quiet · low-cost automated nudge',
    description: 'Inactive, lower-spend users suited for automated reactivation rather than heavy discounts.',
    color: '#64748b',
    upi: 'Dormant wallets with minimal recent activity. Use low-cost automated re-engagement.',
    tax: 'Historical users who have not filed in recent cycles.',
    retail: 'Lapsed shoppers from over 6 months ago.',
    bank_churn: 'Minimum-balance accounts with no recent activity.',
    banking: 'Minimum-balance accounts with no recent activity.'
  },
  'Needs Attention': {
    label: 'Inconsistent Users',
    tagline: 'Irregular activity · remove UX friction',
    description: 'Users with erratic engagement patterns or payment friction.',
    color: '#f59e0b',
    upi: 'Occasional users experiencing failed payments or inconsistent spend.',
    tax: 'Users who began filing but paused midway due to friction.',
    retail: 'Browsers who add to cart frequently but drop off at checkout.',
    bank_churn: 'Customers showing erratic usage or declining credit signals.',
    banking: 'Customers showing erratic usage or declining credit signals.'
  },
  'New': {
    label: 'New Onboarding',
    tagline: 'First transactions · secure 2nd order',
    description: 'Recently acquired users in their critical activation window.',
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
