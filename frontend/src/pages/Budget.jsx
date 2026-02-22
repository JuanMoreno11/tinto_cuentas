import { useState, useEffect } from 'react'
import { getCategories, getSpendingSummary, setBudget, deleteBudget } from '../api'

// Categories that don't make sense to budget for
const EXCLUDED = new Set(['Income', 'Savings Transfer', 'Investment'])

// Returns the current month as "YYYY-MM"
function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function usd(value) {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}

// Progress bar: green < 80%, yellow 80–100%, red > 100%
function ProgressBar({ spent, target }) {
  if (!target) return <span className="text-muted">—</span>
  const pct = Math.min((spent / target) * 100, 100)
  const color = pct < 80 ? '#10B981' : pct < 100 ? '#F59E0B' : '#EF4444'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{ flex: 1, background: '#E5E7EB', borderRadius: '4px', height: '8px' }}>
        <div style={{ width: `${pct}%`, background: color, borderRadius: '4px', height: '100%' }} />
      </div>
      <span style={{ fontSize: '12px', color, minWidth: '36px' }}>{Math.round(pct)}%</span>
    </div>
  )
}

export default function Budget() {
  const [month, setMonth] = useState(currentMonth())
  const [summary, setSummary] = useState([])
  const [allCategories, setAllCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Inline editing state: which row is being edited and what value is typed
  const [editingId, setEditingId] = useState(null) // category_id
  const [editValue, setEditValue] = useState('')

  // "Add budget" form for categories not yet in the table
  const [newCatId, setNewCatId] = useState('')
  const [newTarget, setNewTarget] = useState('')
  const [adding, setAdding] = useState(false)

  const loadData = (m) => {
    setLoading(true)
    Promise.all([getSpendingSummary(m), getCategories()])
      .then(([sum, cats]) => {
        setSummary(sum)
        setAllCategories(cats)
        setLoading(false)
      })
      .catch(() => {
        setError('Failed to load budget data.')
        setLoading(false)
      })
  }

  useEffect(() => { loadData(month) }, [month])

  const reload = () => getSpendingSummary(month).then(setSummary)

  // Save inline-edited budget target
  const handleSaveBudget = async (categoryId) => {
    const val = parseFloat(editValue)
    if (isNaN(val) || val <= 0) { setEditingId(null); return }
    await setBudget({ category_id: categoryId, monthly_target: val, month })
    setEditingId(null)
    reload()
  }

  // Clear a budget target for a row (requires budget_id from summary)
  const handleClearBudget = async (budgetId) => {
    if (!budgetId) return
    await deleteBudget(budgetId)
    reload()
  }

  // Add a budget for a category not in the table yet
  const handleAddBudget = async (e) => {
    e.preventDefault()
    const val = parseFloat(newTarget)
    if (!newCatId || isNaN(val) || val <= 0) return
    setAdding(true)
    await setBudget({ category_id: parseInt(newCatId), monthly_target: val, month })
    setNewCatId('')
    setNewTarget('')
    setAdding(false)
    reload()
  }

  // Categories already shown in the table (so we don't duplicate in the "add" dropdown)
  const shownCategoryIds = new Set(summary.map((s) => s.category_id))

  // Categories eligible for the "add budget" dropdown
  const availableCategories = allCategories.filter(
    (c) => !EXCLUDED.has(c.name) && !shownCategoryIds.has(c.id)
  )

  const totalBudget = summary.reduce((sum, r) => sum + (r.budget_target || 0), 0)
  const totalSpent = summary.reduce((sum, r) => sum + r.total_spent, 0)

  return (
    <div className="page">
      <h1>Budget</h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
        <label style={{ fontWeight: 600 }}>Month</label>
        {/* type="month" gives a native YYYY-MM picker in all modern browsers */}
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="input"
          style={{ width: 'auto' }}
        />
      </div>

      {error && <p className="error">{error}</p>}

      {/* Summary stat cards */}
      {summary.length > 0 && (
        <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
          <div className="stat-card" style={{ flex: 1, minWidth: '140px' }}>
            <div className="stat-label">Total Budgeted</div>
            <div className="stat-value">{usd(totalBudget)}</div>
          </div>
          <div className="stat-card" style={{ flex: 1, minWidth: '140px' }}>
            <div className="stat-label">Total Spent</div>
            <div className={`stat-value ${totalSpent > totalBudget && totalBudget > 0 ? 'negative' : ''}`}>
              {usd(totalSpent)}
            </div>
          </div>
          {totalBudget > 0 && (
            <div className="stat-card" style={{ flex: 1, minWidth: '140px' }}>
              <div className="stat-label">Remaining</div>
              <div className={`stat-value ${totalBudget - totalSpent < 0 ? 'negative' : ''}`}>
                {usd(totalBudget - totalSpent)}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h2>Category Budgets</h2>

        {loading ? (
          <p className="empty-msg">Loading…</p>
        ) : summary.length === 0 ? (
          <p className="empty-msg">
            No spending or budgets for this month. Import transactions or add a budget below.
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Budget</th>
                <th>Spent</th>
                <th>Remaining</th>
                <th>Progress</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {summary.map((row) => {
                const remaining = row.budget_target != null
                  ? row.budget_target - row.total_spent
                  : null
                const isEditing = editingId === row.category_id

                return (
                  <tr key={row.category_id ?? row.category_name}>
                    <td>{row.category_name}</td>

                    {/* Budget target cell — click to edit inline */}
                    <td>
                      {isEditing ? (
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '90px' }}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveBudget(row.category_id)
                              if (e.key === 'Escape') setEditingId(null)
                            }}
                            autoFocus
                          />
                          <button
                            className="btn btn-sm"
                            onClick={() => handleSaveBudget(row.category_id)}
                          >
                            Save
                          </button>
                          <button
                            className="btn-ghost btn-sm"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          className="btn-ghost"
                          style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
                          onClick={() => {
                            setEditingId(row.category_id)
                            setEditValue(row.budget_target ?? '')
                          }}
                          title="Click to edit budget"
                        >
                          {row.budget_target != null ? usd(row.budget_target) : '+ Set budget'}
                        </button>
                      )}
                    </td>

                    <td>{usd(row.total_spent)}</td>

                    <td style={{ color: remaining != null && remaining < 0 ? '#EF4444' : 'inherit' }}>
                      {remaining != null ? usd(remaining) : '—'}
                    </td>

                    <td style={{ minWidth: '140px' }}>
                      <ProgressBar spent={row.total_spent} target={row.budget_target} />
                    </td>

                    <td>
                      {row.budget_id && (
                        <button
                          className="btn-ghost"
                          style={{ color: '#9CA3AF', fontSize: '12px' }}
                          onClick={() => handleClearBudget(row.budget_id)}
                          title="Clear budget target"
                        >
                          Clear
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add a budget for a category not yet in the table */}
      {availableCategories.length > 0 && (
        <div className="card">
          <h2>Add Budget for Another Category</h2>
          <form onSubmit={handleAddBudget} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={newCatId}
                onChange={(e) => setNewCatId(e.target.value)}
                required
              >
                <option value="">Select…</option>
                {availableCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Monthly Target ($)</label>
              <input
                type="number"
                className="input"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                placeholder="e.g. 500"
                min="1"
                step="1"
                required
              />
            </div>
            <button type="submit" className="btn" disabled={adding}>
              {adding ? 'Adding…' : 'Add Budget'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
