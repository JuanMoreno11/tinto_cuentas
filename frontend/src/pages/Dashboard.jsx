import { useState, useEffect } from 'react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import {
  getNetWorth,
  getSpendingSummary,
  getIncomeSummary,
  getMonthlyCashFlow,
} from '../api'

// Format a dollar amount: $12,345
function usd(value) {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}

// Format a YYYY-MM-DD date string as "Jan '25" for chart axis labels
function shortDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
}

// Format a YYYY-MM string as "Jan '25"
function shortMonth(monthStr) {
  const [year, mon] = monthStr.split('-')
  const d = new Date(parseInt(year), parseInt(mon) - 1, 1)
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
}

// Returns the current month as "YYYY-MM"
function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

// Color palette for pie chart slices
const PIE_COLORS = [
  '#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#14B8A6', '#F97316', '#6366F1', '#84CC16',
]

export default function Dashboard() {
  const [netWorthData, setNetWorthData] = useState([])
  const [netWorthLoading, setNetWorthLoading] = useState(true)
  const [netWorthError, setNetWorthError] = useState(null)

  const [spendingMonth, setSpendingMonth] = useState(currentMonth())
  // activeTab controls which view is shown: 'spending' or 'income'
  const [activeTab, setActiveTab] = useState('spending')
  const [spendingSummary, setSpendingSummary] = useState([])
  const [spendingLoading, setSpendingLoading] = useState(true)
  const [incomeSummary, setIncomeSummary] = useState([])
  const [incomeLoading, setIncomeLoading] = useState(true)

  const [cashFlowData, setCashFlowData] = useState([])
  const [cashFlowLoading, setCashFlowLoading] = useState(true)

  // Fetch net worth once on mount
  useEffect(() => {
    getNetWorth()
      .then((d) => { setNetWorthData(d); setNetWorthLoading(false) })
      .catch(() => { setNetWorthError('Could not load net worth data.'); setNetWorthLoading(false) })
  }, [])

  // Fetch spending + income summaries whenever month changes
  useEffect(() => {
    setSpendingLoading(true)
    setIncomeLoading(true)
    getSpendingSummary(spendingMonth)
      .then((d) => { setSpendingSummary(d); setSpendingLoading(false) })
      .catch(() => setSpendingLoading(false))
    getIncomeSummary(spendingMonth)
      .then((d) => { setIncomeSummary(d); setIncomeLoading(false) })
      .catch(() => setIncomeLoading(false))
  }, [spendingMonth])

  // Fetch cashflow (spending + income over time) once on mount
  useEffect(() => {
    getMonthlyCashFlow(6)
      .then((d) => { setCashFlowData(d); setCashFlowLoading(false) })
      .catch(() => setCashFlowLoading(false))
  }, [])

  const latest = netWorthData.length > 0 ? netWorthData[netWorthData.length - 1].net_worth : null

  // Pie chart only shows categories with actual spending
  const pieData = spendingSummary.filter((r) => r.total_spent > 0)

  // Custom tooltip for the pie chart
  const PieTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null
    const { name, value } = payload[0]
    const total = pieData.reduce((s, r) => s + r.total_spent, 0)
    const pct = total > 0 ? Math.round((value / total) * 100) : 0
    return (
      <div className="card" style={{ padding: '8px 12px', margin: 0 }}>
        <strong>{name}</strong><br />
        {usd(value)} ({pct}%)
      </div>
    )
  }

  // Custom tooltip for the cashflow line chart
  const CashFlowTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="card" style={{ padding: '8px 12px', margin: 0 }}>
        <strong>{shortMonth(label)}</strong><br />
        {payload.map((p) => (
          <div key={p.dataKey} style={{ color: p.color }}>
            {p.name}: {usd(p.value)}
          </div>
        ))}
      </div>
    )
  }

  // Tab button style helper — avoids inline style repetition
  const tabStyle = (tab) => ({
    padding: '6px 16px',
    borderRadius: '6px',
    border: 'none',
    cursor: 'pointer',
    fontWeight: activeTab === tab ? 600 : 400,
    background: activeTab === tab ? 'var(--primary)' : 'transparent',
    color: activeTab === tab ? '#fff' : 'var(--text-light)',
    transition: 'all 0.15s',
  })

  return (
    <div className="page">
      <h1>Dashboard</h1>

      {netWorthError && <p className="error">{netWorthError}</p>}

      {/* ── Net Worth stat card ── */}
      {latest !== null && (
        <div className="stat-card">
          <div className="stat-label">Current Net Worth</div>
          <div className={`stat-value ${latest < 0 ? 'negative' : ''}`}>
            {usd(latest)}
          </div>
        </div>
      )}

      {/* ── Net Worth Over Time ── */}
      <div className="card">
        <h2>Net Worth Over Time</h2>

        {netWorthLoading ? (
          <p className="empty-msg">Loading…</p>
        ) : netWorthData.length === 0 ? (
          <p className="empty-msg">
            No data yet. Add accounts and record balance snapshots to see your net worth chart.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={netWorthData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis
                dataKey="date"
                tickFormatter={shortDate}
                tick={{ fontSize: 12, fill: '#6B7280' }}
              />
              <YAxis
                tickFormatter={(v) => usd(v)}
                tick={{ fontSize: 12, fill: '#6B7280' }}
                width={90}
              />
              <Tooltip
                formatter={(value) => [usd(value), 'Net Worth']}
                labelFormatter={shortDate}
              />
              <Line
                type="monotone"
                dataKey="net_worth"
                stroke="#10B981"
                strokeWidth={2}
                dot={{ r: 4, fill: '#10B981' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Spending / Income by Month (tabbed) ── */}
      <div className="card">
        {/* Header row: tabs on the left, month picker on the right */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', gap: '4px', background: 'var(--surface-alt, #F3F4F6)', borderRadius: '8px', padding: '4px' }}>
            <button style={tabStyle('spending')} onClick={() => setActiveTab('spending')}>
              Spending
            </button>
            <button style={tabStyle('income')} onClick={() => setActiveTab('income')}>
              Income
            </button>
          </div>
          <input
            type="month"
            value={spendingMonth}
            onChange={(e) => setSpendingMonth(e.target.value)}
            className="input"
            style={{ width: 'auto' }}
          />
        </div>

        {/* ── Spending tab: pie chart by category ── */}
        {activeTab === 'spending' && (
          spendingLoading ? (
            <p className="empty-msg">Loading…</p>
          ) : pieData.length === 0 ? (
            <p className="empty-msg">No expenses recorded for this month.</p>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="total_spent"
                  nameKey="category_name"
                  cx="50%"
                  cy="50%"
                  outerRadius={110}
                  label={({ name, percent }) =>
                    percent > 0.04 ? `${name} ${Math.round(percent * 100)}%` : ''
                  }
                  labelLine={false}
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
                <Legend
                  formatter={(value, entry) =>
                    `${value}: ${usd(entry.payload.total_spent)}`
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          )
        )}

        {/* ── Income tab: bar chart by description ── */}
        {activeTab === 'income' && (
          incomeLoading ? (
            <p className="empty-msg">Loading…</p>
          ) : incomeSummary.length === 0 ? (
            <p className="empty-msg">No income recorded for this month.</p>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={incomeSummary}
                layout="vertical"
                margin={{ top: 4, right: 80, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => usd(v)}
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                />
                {/* Truncate long descriptions so they don't overflow */}
                <YAxis
                  type="category"
                  dataKey="description"
                  width={180}
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  tickFormatter={(v) => v.length > 24 ? v.slice(0, 22) + '…' : v}
                />
                <Tooltip
                  formatter={(value) => [usd(value), 'Income']}
                  labelFormatter={(label) => label}
                />
                <Bar dataKey="total_income" fill="#10B981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )
        )}
      </div>

      {/* ── Cash Flow Over Time (spending vs income, last 6 months) ── */}
      <div className="card">
        <h2>Cash Flow — Last 6 Months</h2>

        {cashFlowLoading ? (
          <p className="empty-msg">Loading…</p>
        ) : cashFlowData.length === 0 ? (
          <p className="empty-msg">No transaction data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={cashFlowData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis
                dataKey="month"
                tickFormatter={shortMonth}
                tick={{ fontSize: 12, fill: '#6B7280' }}
              />
              <YAxis
                tickFormatter={(v) => usd(v)}
                tick={{ fontSize: 12, fill: '#6B7280' }}
                width={90}
              />
              <Tooltip content={<CashFlowTooltip />} labelFormatter={shortMonth} />
              <Legend />
              <Line
                type="monotone"
                dataKey="total_spent"
                name="Spending"
                stroke="#EF4444"
                strokeWidth={2}
                dot={{ r: 4, fill: '#EF4444' }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="total_income"
                name="Income"
                stroke="#10B981"
                strokeWidth={2}
                dot={{ r: 4, fill: '#10B981' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
