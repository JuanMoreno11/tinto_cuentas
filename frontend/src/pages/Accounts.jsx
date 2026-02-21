import { useState, useEffect } from 'react'
import { getAccounts, createAccount, updateAccount, deleteAccount } from '../api'

const ACCOUNT_TYPES = ['checking', 'savings', 'hysa', 'brokerage', 'credit_card']
const OWNERS = ['juan', 'eme', 'joint']

export default function Accounts() {
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // New account form
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState('checking')
  const [newOwner, setNewOwner] = useState('joint')

  // Which row is currently being edited
  const [editId, setEditId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editType, setEditType] = useState('')
  const [editOwner, setEditOwner] = useState('')

  const load = async () => {
    try {
      setAccounts(await getAccounts())
    } catch {
      setError('Failed to load accounts.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    setError(null)
    try {
      await createAccount({ name: newName, type: newType, owner: newOwner })
      setNewName('')
      await load()
    } catch {
      setError('Failed to create account.')
    }
  }

  const startEdit = (acc) => {
    setEditId(acc.id)
    setEditName(acc.name)
    setEditType(acc.type)
    setEditOwner(acc.owner)
  }

  const handleSave = async () => {
    setError(null)
    try {
      await updateAccount(editId, { name: editName, type: editType, owner: editOwner })
      setEditId(null)
      await load()
    } catch {
      setError('Failed to update account.')
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this account and all its balance snapshots?')) return
    setError(null)
    try {
      await deleteAccount(id)
      await load()
    } catch {
      setError('Failed to delete account.')
    }
  }

  return (
    <div className="page">
      <h1>Accounts</h1>

      {error && <p className="error">{error}</p>}

      {/* ── Add account ─────────────────────────────────── */}
      <div className="card">
        <h2>Add Account</h2>
        <form onSubmit={handleAdd} className="form-row">
          <input
            placeholder="Name (e.g. Chase Checking)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ flex: '1', minWidth: '180px' }}
            required
          />
          <select value={newType} onChange={(e) => setNewType(e.target.value)}>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>
          <select value={newOwner} onChange={(e) => setNewOwner(e.target.value)}>
            {OWNERS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary">
            Add
          </button>
        </form>
      </div>

      {/* ── Account list ─────────────────────────────────── */}
      <div className="card">
        <h2>Your Accounts</h2>
        {loading ? (
          <p className="empty-msg">Loading…</p>
        ) : accounts.length === 0 ? (
          <p className="empty-msg">No accounts yet. Add one above.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Owner</th>
                <th style={{ width: '160px' }}></th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) =>
                editId === acc.id ? (
                  // ── Edit row ──────────────────────────────
                  <tr key={acc.id}>
                    <td>
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    </td>
                    <td>
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value)}
                      >
                        {ACCOUNT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={editOwner}
                        onChange={(e) => setEditOwner(e.target.value)}
                      >
                        {OWNERS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td style={{ display: 'flex', gap: '0.4rem' }}>
                      <button className="btn-primary" onClick={handleSave}>
                        Save
                      </button>
                      <button
                        className="btn-ghost"
                        onClick={() => setEditId(null)}
                      >
                        Cancel
                      </button>
                    </td>
                  </tr>
                ) : (
                  // ── Display row ───────────────────────────
                  <tr key={acc.id}>
                    <td>{acc.name}</td>
                    <td>
                      <span className={`badge badge-${acc.type}`}>
                        {acc.type.replace('_', ' ')}
                      </span>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{acc.owner}</td>
                    <td style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        className="btn-ghost"
                        onClick={() => startEdit(acc)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn-danger"
                        onClick={() => handleDelete(acc.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
