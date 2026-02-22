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
import { getNetWorth, getSpendingSummary, getMonthlySpending } from '../api'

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
  const [spendingSummary, setSpendingSummary] = useState([])
  const [spendingLoading, setSpendingLoading] = useState(true)

  const [monthlyData, setMonthlyData] = useState([])
  const [monthlyLoading, setMonthlyLoading] = useState(true)

  // Fetch net worth once on mount
  useEffect(() => {
    getNetWorth()
      .then((d) => { setNetWorthData(d); setNetWorthLoading(false) })
      .catch(() => { setNetWorthError('Could not load net worth data.'); setNetWorthLoading(false) })
  }, [])

  // Fetch spending summary whenever month changes
  useEffect(() => {
    setSpendingLoading(true)
    getSpendingSummary(spendingMonth)
      .then((d) => { setSpendingSummary(d); setSpendingLoading(false) })
      .catch(() => setSpendingLoading(false))
  }, [spendingMonth])

  // Fetch monthly spending totals once on mount
  useEffect(() => {
    getMonthlySpending(6)
      .then((d) => { setMonthlyData(d); setMonthlyLoading(false) })
      .catch(() => setMonthlyLoading(false))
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

      {/* ── Spending by Category (pie) ── */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <h2 style={{ margin: 0 }}>Spending by Category</h2>
          <input
            type="month"
            value={spendingMonth}
            onChange={(e) => setSpendingMonth(e.target.value)}
            className="input"
            style={{ width: 'auto' }}
          />
        </div>

        {spendingLoading ? (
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
        )}
      </div>

      {/* ── Monthly Spending Trend (bar) ── */}
      <div className="card">
        <h2>Monthly Spending (Last 6 Months)</h2>

        {monthlyLoading ? (
          <p className="empty-msg">Loading…</p>
        ) : monthlyData.length === 0 ? (
          <p className="empty-msg">No transaction data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthlyData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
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
              <Tooltip
                formatter={(value) => [usd(value), 'Spent']}
                labelFormatter={shortMonth}
              />
              <Bar dataKey="total_spent" fill="#3B82F6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
