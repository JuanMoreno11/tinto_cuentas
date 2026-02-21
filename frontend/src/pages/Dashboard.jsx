import { useState, useEffect } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { getNetWorth } from '../api'

// Format a dollar amount: $12,345.67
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

export default function Dashboard() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    getNetWorth()
      .then((d) => { setData(d); setLoading(false) })
      .catch(() => { setError('Could not load net worth data.'); setLoading(false) })
  }, [])

  const latest = data.length > 0 ? data[data.length - 1].net_worth : null

  return (
    <div className="page">
      <h1>Dashboard</h1>

      {error && <p className="error">{error}</p>}

      {latest !== null && (
        <div className="stat-card">
          <div className="stat-label">Current Net Worth</div>
          <div className={`stat-value ${latest < 0 ? 'negative' : ''}`}>
            {usd(latest)}
          </div>
        </div>
      )}

      <div className="card">
        <h2>Net Worth Over Time</h2>

        {loading ? (
          <p className="empty-msg">Loading…</p>
        ) : data.length === 0 ? (
          <p className="empty-msg">
            No data yet. Add accounts and record balance snapshots to see your
            net worth chart.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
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
    </div>
  )
}
