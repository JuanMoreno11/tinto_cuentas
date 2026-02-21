import { useState, useEffect } from 'react'
import { getAccounts, getSnapshots, createSnapshot, deleteSnapshot } from '../api'

function usd(value) {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  })
}

export default function Snapshots() {
  const [accounts, setAccounts] = useState([])
  const [snapshots, setSnapshots] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Form state
  const [accountId, setAccountId] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0])
  const [balance, setBalance] = useState('')
  const [note, setNote] = useState('')

  const load = async () => {
    try {
      const [accs, snaps] = await Promise.all([getAccounts(), getSnapshots()])
      setAccounts(accs)
      setSnapshots(snaps)
      // Default the dropdown to the first account if nothing is selected yet
      if (accs.length > 0 && !accountId) {
        setAccountId(String(accs[0].id))
      }
    } catch {
      setError('Failed to load data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    setError(null)
    try {
      await createSnapshot({
        account_id: Number(accountId),
        date,
        balance: parseFloat(balance),
        note: note.trim() || null,
      })
      setBalance('')
      setNote('')
      await load()
    } catch {
      setError('Failed to save snapshot.')
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this snapshot?')) return
    setError(null)
    try {
      await deleteSnapshot(id)
      await load()
    } catch {
      setError('Failed to delete snapshot.')
    }
  }

  // Build a map for quick account name lookup
  const accountMap = Object.fromEntries(accounts.map((a) => [a.id, a]))

  return (
    <div className="page">
      <h1>Balance Snapshots</h1>

      {error && <p className="error">{error}</p>}

      {/* ── Record balance ─────────────────────────────── */}
      <div className="card">
        <h2>Record Balance</h2>
        {accounts.length === 0 && !loading ? (
          <p className="empty-msg">
            Add accounts first before recording balances.
          </p>
        ) : (
          <form onSubmit={handleAdd} className="form-row">
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              required
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            <input
              type="number"
              step="0.01"
              placeholder="Balance"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              style={{ width: '130px' }}
              required
            />
            <input
              placeholder="Note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{ flex: '1', minWidth: '150px' }}
            />
            <button type="submit" className="btn-primary">
              Save
            </button>
          </form>
        )}
      </div>

      {/* ── Snapshot history ────────────────────────────── */}
      <div className="card">
        <h2>Snapshot History</h2>
        {loading ? (
          <p className="empty-msg">Loading…</p>
        ) : snapshots.length === 0 ? (
          <p className="empty-msg">No snapshots yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Account</th>
                <th>Type</th>
                <th>Balance</th>
                <th>Note</th>
                <th style={{ width: '80px' }}></th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s) => {
                const acc = accountMap[s.account_id]
                return (
                  <tr key={s.id}>
                    <td>{s.date}</td>
                    <td>{acc?.name ?? '—'}</td>
                    <td>
                      {acc && (
                        <span className={`badge badge-${acc.type}`}>
                          {acc.type.replace('_', ' ')}
                        </span>
                      )}
                    </td>
                    <td>{usd(s.balance)}</td>
                    <td style={{ color: '#6B7280' }}>{s.note || '—'}</td>
                    <td>
                      <button
                        className="btn-danger"
                        onClick={() => handleDelete(s.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
