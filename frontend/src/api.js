import axios from 'axios'

// All requests go to /api/v1/... — Vite proxies these to localhost:8000 in dev.
const api = axios.create({ baseURL: '/api/v1' })

// ── Accounts ──────────────────────────────────────────────────────────────────

export const getAccounts = () =>
  api.get('/accounts').then((r) => r.data)

export const createAccount = (data) =>
  api.post('/accounts', data).then((r) => r.data)

export const updateAccount = (id, data) =>
  api.put(`/accounts/${id}`, data).then((r) => r.data)

export const deleteAccount = (id) =>
  api.delete(`/accounts/${id}`)

// ── Snapshots ─────────────────────────────────────────────────────────────────

export const getSnapshots = (accountId) => {
  const params = accountId != null ? { account_id: accountId } : {}
  return api.get('/snapshots', { params }).then((r) => r.data)
}

export const createSnapshot = (data) =>
  api.post('/snapshots', data).then((r) => r.data)

export const deleteSnapshot = (id) =>
  api.delete(`/snapshots/${id}`)

// ── Net Worth ─────────────────────────────────────────────────────────────────

export const getNetWorth = () =>
  api.get('/networth').then((r) => r.data)

// ── Categories ────────────────────────────────────────────────────────────────

export const getCategories = () =>
  api.get('/categories').then((r) => r.data)

export const createCategory = (data) =>
  api.post('/categories', data).then((r) => r.data)

export const updateCategory = (id, data) =>
  api.put(`/categories/${id}`, data).then((r) => r.data)

export const deleteCategory = (id) =>
  api.delete(`/categories/${id}`)

// ── Transactions ──────────────────────────────────────────────────────────────

export const getTransactions = (params = {}) =>
  api.get('/transactions', { params }).then((r) => r.data)

export const createTransaction = (data) =>
  api.post('/transactions', data).then((r) => r.data)

export const deleteTransaction = (id) =>
  api.delete(`/transactions/${id}`)

// Bulk delete — pass the same filter params as getTransactions.
// No params = delete everything. Returns { deleted: N }.
export const bulkDeleteTransactions = (params = {}) =>
  api.delete('/transactions', { params }).then((r) => r.data)

// CSV batches — list all uploads and delete a specific one
export const getCsvBatches = () =>
  api.get('/transactions/csv/batches').then((r) => r.data)

export const deleteCsvBatch = (id) =>
  api.delete(`/transactions/csv/batches/${id}`)

// CSV: parse uses multipart (file upload), import uses JSON
export const parseCsv = (file, accountId) => {
  const form = new FormData()
  form.append('file', file)
  form.append('account_id', accountId)
  return api.post('/transactions/csv/parse', form).then((r) => r.data)
}

export const importCsv = (data) =>
  api.post('/transactions/csv/import', data).then((r) => r.data)

// ── Budgets ────────────────────────────────────────────────────────────────────

export const getBudgets = (month) =>
  api.get('/budgets', { params: { month } }).then((r) => r.data)

// Creates or updates (upserts) a budget target for a category + month
export const setBudget = (data) =>
  api.post('/budgets', data).then((r) => r.data)

export const deleteBudget = (id) =>
  api.delete(`/budgets/${id}`)

// ── Spending ───────────────────────────────────────────────────────────────────

// Returns spending by category for a month, with budget targets overlaid
export const getSpendingSummary = (month) =>
  api.get('/spending/summary', { params: { month } }).then((r) => r.data)

// Returns total expense spending per month for the last N months
export const getMonthlySpending = (months = 6) =>
  api.get('/spending/monthly', { params: { months } }).then((r) => r.data)

// Returns income grouped by description for a given month
export const getIncomeSummary = (month) =>
  api.get('/spending/income-summary', { params: { month } }).then((r) => r.data)

// Returns monthly spending + income totals for the last N months (for time series chart)
export const getMonthlyCashFlow = (months = 6) =>
  api.get('/spending/monthly-cashflow', { params: { months } }).then((r) => r.data)
