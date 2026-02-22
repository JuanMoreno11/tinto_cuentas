import { useState, useEffect } from 'react'
import {
  getTransactions,
  deleteTransaction,
  bulkDeleteTransactions,
  getCsvBatches,
  deleteCsvBatch,
  getAccounts,
  getCategories,
  parseCsv,
  importCsv,
} from '../api'

// Format a number as USD currency, e.g. -67.42 → "$67.42"
const usd = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(n))

// For each field, try candidate column names in order and pick the first one present.
// This handles Chase credit card ("Transaction Date") vs Chase checking ("Posting Date").
const CANDIDATES = {
  date:        ['Transaction Date', 'Posting Date', 'Date'],
  amount:      ['Amount'],
  description: ['Description'],
  category:    ['Category'],   // Chase credit card has this; checking does not
}

function suggestMapping(headers) {
  const pick = (candidates) => candidates.find((c) => headers.includes(c)) ?? ''
  return {
    date:        pick(CANDIDATES.date),
    amount:      pick(CANDIDATES.amount),
    description: pick(CANDIDATES.description),
    category:    pick(CANDIDATES.category),
  }
}

export default function Transactions() {
  // ── Data ──────────────────────────────────────────────────────────────────
  const [transactions, setTransactions] = useState([])
  const [accounts, setAccounts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // ── Filters ───────────────────────────────────────────────────────────────
  const [filterAccount, setFilterAccount] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo] = useState('')
  // Amount filter: mode is '' (any) | 'over' | 'under' | 'between'
  const [filterAmountMode, setFilterAmountMode] = useState('')
  const [filterAmountMin, setFilterAmountMin] = useState('')
  const [filterAmountMax, setFilterAmountMax] = useState('')
  // Type filter: '' (all) | 'income' | 'expenses'
  const [filterType, setFilterType] = useState('')

  // ── CSV batch history ─────────────────────────────────────────────────────
  const [batches, setBatches] = useState([])

  // ── CSV upload state ──────────────────────────────────────────────────────
  // step: null | 'mapping' | 'done'
  const [csvStep, setCsvStep] = useState(null)
  const [csvAccount, setCsvAccount] = useState('')
  const [csvFile, setCsvFile] = useState(null)
  const [csvParsed, setCsvParsed] = useState(null)   // { headers, preview, all_rows, detected_format }
  const [csvMap, setCsvMap] = useState({ date: '', amount: '', description: '', category: '' })
  const [csvLoading, setCsvLoading] = useState(false)
  const [csvError, setCsvError] = useState(null)
  const [csvResult, setCsvResult] = useState(null)   // { imported, skipped_duplicates, errors }

  // ── Load data ─────────────────────────────────────────────────────────────
  const loadTransactions = (filters = {}) => {
    setLoading(true)
    setError(null)
    const params = {}
    if (filters.account)                         params.account_id    = filters.account
    if (filters.category === 'uncategorized')   params.uncategorized = true
    else if (filters.category)                  params.category_id   = filters.category
    if (filters.from)             params.date_from         = filters.from
    if (filters.to)               params.date_to           = filters.to
    if (filters.type)             params.transaction_type  = filters.type
    // Amount min/max depend on mode
    if (filters.amountMode === 'over'  && filters.amountMin) params.amount_min = filters.amountMin
    if (filters.amountMode === 'under' && filters.amountMax) params.amount_max = filters.amountMax
    if (filters.amountMode === 'between') {
      if (filters.amountMin) params.amount_min = filters.amountMin
      if (filters.amountMax) params.amount_max = filters.amountMax
    }
    getTransactions(params)
      .then(setTransactions)
      .catch(() => setError('Failed to load transactions'))
      .finally(() => setLoading(false))
  }

  const loadBatches = () => getCsvBatches().then(setBatches).catch(() => {})

  useEffect(() => {
    Promise.all([getAccounts(), getCategories()])
      .then(([accs, cats]) => {
        setAccounts(accs)
        setCategories(cats)
        if (accs.length > 0) setCsvAccount(String(accs[0].id))
      })
      .catch(() => setError('Failed to load reference data'))
    loadTransactions()
    loadBatches()
  }, [])

  // Look-up helpers for display
  const accountName = (id) => accounts.find((a) => a.id === id)?.name ?? '—'
  const categoryName = (id) => id ? (categories.find((c) => c.id === id)?.name ?? '—') : '—'

  // ── Filters ───────────────────────────────────────────────────────────────
  const applyFilters = () =>
    loadTransactions({
      account: filterAccount,
      category: filterCategory,
      from: filterFrom,
      to: filterTo,
      type: filterType,
      amountMode: filterAmountMode,
      amountMin: filterAmountMin,
      amountMax: filterAmountMax,
    })

  const clearFilters = () => {
    setFilterAccount('')
    setFilterCategory('')
    setFilterFrom('')
    setFilterTo('')
    setFilterType('')
    setFilterAmountMode('')
    setFilterAmountMin('')
    setFilterAmountMax('')
    loadTransactions()
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this transaction?')) return
    try {
      await deleteTransaction(id)
      loadTransactions({ account: filterAccount, category: filterCategory, from: filterFrom, to: filterTo })
    } catch {
      setError('Could not delete transaction')
    }
  }

  // ── CSV — Step 1: parse ───────────────────────────────────────────────────
  const handleParseCsv = async (e) => {
    e.preventDefault()
    if (!csvFile || !csvAccount) {
      setCsvError('Choose a file and select an account first')
      return
    }
    setCsvError(null)
    setCsvLoading(true)
    try {
      const result = await parseCsv(csvFile, parseInt(csvAccount))
      setCsvParsed(result)
      setCsvMap(suggestMapping(result.headers))
      setCsvStep('mapping')
    } catch (err) {
      setCsvError(err.response?.data?.detail || 'Could not parse CSV')
    } finally {
      setCsvLoading(false)
    }
  }

  // ── CSV — Step 2: import ──────────────────────────────────────────────────
  const handleImportCsv = async () => {
    if (!csvMap.date || !csvMap.amount || !csvMap.description) {
      setCsvError('Date, Amount, and Description columns are required')
      return
    }
    setCsvError(null)
    setCsvLoading(true)
    try {
      const result = await importCsv({
        account_id: parseInt(csvAccount),
        column_map: {
          date:        csvMap.date,
          amount:      csvMap.amount,
          description: csvMap.description,
          ...(csvMap.category ? { category: csvMap.category } : {}),
        },
        all_rows: csvParsed.all_rows,
        filename: csvFile?.name ?? '',
      })
      setCsvResult(result)
      setCsvStep('done')
      loadTransactions({ account: filterAccount, category: filterCategory, from: filterFrom, to: filterTo })
      loadBatches()
    } catch (err) {
      setCsvError(err.response?.data?.detail || 'Could not import CSV')
    } finally {
      setCsvLoading(false)
    }
  }

  // ── Bulk delete ───────────────────────────────────────────────────────────
  const handleBulkDelete = async ({ label, params }) => {
    const count = transactions.length
    const msg = label === 'filtered'
      ? `Delete ${count} transaction${count !== 1 ? 's' : ''} matching current filters? This cannot be undone.`
      : label === 'csv'
      ? `Delete ALL CSV-imported transactions? Manually entered transactions will be kept. This cannot be undone.`
      : `Delete ALL transactions? This cannot be undone.`

    if (!window.confirm(msg)) return
    try {
      const result = await bulkDeleteTransactions(params)
      loadTransactions({ account: filterAccount, category: filterCategory, from: filterFrom, to: filterTo })
      window.alert(`Deleted ${result.deleted} transaction${result.deleted !== 1 ? 's' : ''}.`)
    } catch {
      setError('Bulk delete failed')
    }
  }

  const handleDeleteBatch = async (batch) => {
    if (!window.confirm(
      `Delete "${batch.filename}" (${batch.transaction_count} transaction${batch.transaction_count !== 1 ? 's' : ''})? This cannot be undone.`
    )) return
    try {
      await deleteCsvBatch(batch.id)
      loadBatches()
      loadTransactions({ account: filterAccount, category: filterCategory, from: filterFrom, to: filterTo })
    } catch {
      setError('Could not delete batch')
    }
  }

  const resetCsv = () => {
    setCsvStep(null)
    setCsvFile(null)
    setCsvParsed(null)
    setCsvMap({ date: '', amount: '', description: '', category: '' })
    setCsvError(null)
    setCsvResult(null)
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="page">
      <h1>Transactions Summary</h1>

      {/* ── CSV upload ── */}
      <div className="card">
        <h2>Upload CSV</h2>

        {/* Step indicator */}
        <div className="csv-steps">
          <span className={!csvStep || csvStep === null ? 'step-active' : ''}>1. Upload file</span>
          <span>→</span>
          <span className={csvStep === 'mapping' ? 'step-active' : ''}>2. Map columns</span>
          <span>→</span>
          <span className={csvStep === 'done' ? 'step-active' : ''}>3. Done</span>
        </div>

        {csvError && <div className="error">{csvError}</div>}

        {/* Step 1 */}
        {(!csvStep || csvStep === null) && (
          <form className="form-row" onSubmit={handleParseCsv}>
            <select
              value={csvAccount}
              onChange={(e) => setCsvAccount(e.target.value)}
              required
            >
              <option value="">Select account…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setCsvFile(e.target.files[0])}
              required
            />
            <button type="submit" className="btn-primary" disabled={csvLoading}>
              {csvLoading ? 'Reading…' : 'Preview CSV'}
            </button>
          </form>
        )}

        {/* Step 2: column mapping */}
        {csvStep === 'mapping' && csvParsed && (
          <div>
            <p style={{ marginBottom: '0.75rem', fontSize: '0.9rem', color: 'var(--text-light)' }}>
              Detected format: <strong>{csvParsed.detected_format}</strong>.
              Match each required field to the correct CSV column, then click Import.
            </p>

            {/* 5-row preview */}
            <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
              <table className="preview-table">
                <thead>
                  <tr>{csvParsed.headers.map((h) => <th key={h}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {csvParsed.preview.map((row, i) => (
                    <tr key={i}>
                      {csvParsed.headers.map((h) => <td key={h}>{row[h] ?? ''}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Column mapping dropdowns */}
            <div className="col-map-grid">
              <label>Date column <span style={{ color: 'var(--danger)' }}>*</span></label>
              <select value={csvMap.date} onChange={(e) => setCsvMap({ ...csvMap, date: e.target.value })} required>
                <option value="">— select —</option>
                {csvParsed.headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>

              <label>Amount column <span style={{ color: 'var(--danger)' }}>*</span></label>
              <select value={csvMap.amount} onChange={(e) => setCsvMap({ ...csvMap, amount: e.target.value })} required>
                <option value="">— select —</option>
                {csvParsed.headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>

              <label>Description column <span style={{ color: 'var(--danger)' }}>*</span></label>
              <select value={csvMap.description} onChange={(e) => setCsvMap({ ...csvMap, description: e.target.value })} required>
                <option value="">— select —</option>
                {csvParsed.headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>

              <label>Category column <span style={{ color: 'var(--text-light)', fontWeight: 400 }}>(optional)</span></label>
              <select value={csvMap.category} onChange={(e) => setCsvMap({ ...csvMap, category: e.target.value })}>
                <option value="">— skip —</option>
                {csvParsed.headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </div>

            <div className="form-row">
              <button className="btn-ghost" onClick={resetCsv}>Cancel</button>
              <button className="btn-primary" onClick={handleImportCsv} disabled={csvLoading}>
                {csvLoading ? 'Importing…' : `Import ${csvParsed.all_rows.length} rows`}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: result */}
        {csvStep === 'done' && csvResult && (
          <div>
            <div className="import-result">
              Imported <strong>{csvResult.imported}</strong> transaction{csvResult.imported !== 1 ? 's' : ''}.
              {csvResult.skipped_duplicates > 0 && ` ${csvResult.skipped_duplicates} duplicate${csvResult.skipped_duplicates !== 1 ? 's' : ''} skipped.`}
            </div>
            {csvResult.errors.length > 0 && (
              <div className="error">
                {csvResult.errors.length} row{csvResult.errors.length !== 1 ? 's' : ''} had errors:
                <ul style={{ marginTop: '0.4rem', paddingLeft: '1.2rem' }}>
                  {csvResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </div>
            )}
            <button className="btn-ghost" onClick={resetCsv}>Upload another file</button>
          </div>
        )}
      </div>

      {/* ── CSV Upload History ── */}
      <div className="card">
        <h2>CSV Upload History</h2>
        {batches.length === 0 ? (
          <p className="empty-msg">No CSV files uploaded yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>File</th>
                <th>Account</th>
                <th>Uploaded</th>
                <th>Transactions</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td>{b.filename}</td>
                  <td>{b.account_name}</td>
                  <td>{new Date(b.uploaded_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
                  <td>{b.transaction_count}</td>
                  <td>
                    <button className="btn-danger" onClick={() => handleDeleteBatch(b)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Filters ── */}
      <div className="card">
        <h2>Filters</h2>

        {/* Row 1: account, category, date range */}
        <div className="form-row" style={{ marginBottom: '8px' }}>
          <select value={filterAccount} onChange={(e) => setFilterAccount(e.target.value)}>
            <option value="">All accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="">All categories</option>
            <option value="uncategorized">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} />
          <input type="date" value={filterTo}   onChange={(e) => setFilterTo(e.target.value)} />
        </div>

        {/* Row 2: type filter + amount filter */}
        <div className="form-row">
          {/* Income vs expenses */}
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">All types</option>
            <option value="expenses">Expenses only</option>
            <option value="income">Income only</option>
          </select>

          {/* Amount filter — absolute value, so it applies to both income and expenses */}
          <select value={filterAmountMode} onChange={(e) => setFilterAmountMode(e.target.value)}>
            <option value="">Any amount</option>
            <option value="over">Over</option>
            <option value="under">Under</option>
            <option value="between">Between</option>
          </select>

          {/* Show relevant number inputs based on mode */}
          {filterAmountMode === 'over' && (
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Min $"
              value={filterAmountMin}
              onChange={(e) => setFilterAmountMin(e.target.value)}
              style={{ width: '100px' }}
            />
          )}
          {filterAmountMode === 'under' && (
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Max $"
              value={filterAmountMax}
              onChange={(e) => setFilterAmountMax(e.target.value)}
              style={{ width: '100px' }}
            />
          )}
          {filterAmountMode === 'between' && (
            <>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Min $"
                value={filterAmountMin}
                onChange={(e) => setFilterAmountMin(e.target.value)}
                style={{ width: '90px' }}
              />
              <span style={{ alignSelf: 'center', color: 'var(--text-light)' }}>–</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Max $"
                value={filterAmountMax}
                onChange={(e) => setFilterAmountMax(e.target.value)}
                style={{ width: '90px' }}
              />
            </>
          )}

          <button className="btn-primary" onClick={applyFilters}>Apply</button>
          <button className="btn-ghost"   onClick={clearFilters}>Clear</button>
        </div>
      </div>

      {/* ── Transaction table ── */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h2 style={{ margin: 0 }}>Transactions {transactions.length > 0 && `(${transactions.length})`}</h2>

          {/* Bulk delete buttons — only shown when there's something to delete */}
          {transactions.length > 0 && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="btn-danger"
                onClick={() => handleBulkDelete({
                  label: 'filtered',
                  params: {
                    ...(filterAccount  && { account_id:  filterAccount }),
                    ...(filterCategory && { category_id: filterCategory }),
                    ...(filterFrom     && { date_from:   filterFrom }),
                    ...(filterTo       && { date_to:     filterTo }),
                  },
                })}
              >
                Delete filtered ({transactions.length})
              </button>
              <button
                className="btn-danger"
                onClick={() => handleBulkDelete({ label: 'csv', params: { source: 'csv_upload' } })}
              >
                Delete all CSV imports
              </button>
              <button
                className="btn-danger"
                onClick={() => handleBulkDelete({ label: 'all', params: {} })}
              >
                Delete all
              </button>
            </div>
          )}
        </div>
        {error && <div className="error">{error}</div>}
        {loading ? (
          <p className="empty-msg">Loading…</p>
        ) : transactions.length === 0 ? (
          <p className="empty-msg">No transactions found. Upload a CSV to get started.</p>
        ) : (
          <div style={{ maxHeight: '420px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '6px' }}>
            <table className="table" style={{ marginBottom: 0 }}>
              <thead style={{ position: 'sticky', top: 0, background: 'var(--surface)', zIndex: 1 }}>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Category</th>
                  <th>Account</th>
                  <th>Source</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>{tx.date}</td>
                    <td>{tx.description}</td>
                    <td>
                      <span className={tx.amount < 0 ? 'amount-expense' : 'amount-income'}>
                        {tx.amount < 0 ? '−' : '+'}{usd(tx.amount)}
                      </span>
                    </td>
                    <td>
                      {tx.category_id ? (
                        <span className="badge badge-category">{categoryName(tx.category_id)}</span>
                      ) : (
                        <span style={{ color: 'var(--text-light)', fontSize: '0.85rem' }}>—</span>
                      )}
                    </td>
                    <td>{accountName(tx.account_id)}</td>
                    <td>
                      <span className={`badge badge-${tx.source === 'csv_upload' ? 'csv' : 'manual'}`}>
                        {tx.source === 'csv_upload' ? 'CSV' : 'manual'}
                      </span>
                    </td>
                    <td>
                      <button className="btn-danger" onClick={() => handleDelete(tx.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
