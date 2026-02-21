import { useState, useEffect } from 'react'
import { getCategories, createCategory, updateCategory, deleteCategory } from '../api'

export default function Categories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Inline edit state
  const [editId, setEditId] = useState(null)
  const [editName, setEditName] = useState('')

  // New category form
  const [newName, setNewName] = useState('')
  const [addError, setAddError] = useState(null)

  const load = () => {
    setLoading(true)
    getCategories()
      .then(setCategories)
      .catch(() => setError('Failed to load categories'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    setAddError(null)
    try {
      await createCategory({ name: newName.trim() })
      setNewName('')
      load()
    } catch (err) {
      setAddError(err.response?.data?.detail || 'Could not create category')
    }
  }

  const startEdit = (cat) => {
    setEditId(cat.id)
    setEditName(cat.name)
  }

  const cancelEdit = () => {
    setEditId(null)
    setEditName('')
  }

  const handleSave = async (id) => {
    try {
      await updateCategory(id, { name: editName.trim() })
      cancelEdit()
      load()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not rename category')
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this category? Transactions using it will become uncategorized.')) return
    try {
      await deleteCategory(id)
      load()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not delete category')
    }
  }

  return (
    <div className="page">
      <h1>Categories</h1>

      {/* ── Add form ── */}
      <div className="card">
        <h2>Add Category</h2>
        {addError && <div className="error">{addError}</div>}
        <form className="form-row" onSubmit={handleAdd}>
          <input
            type="text"
            placeholder="Category name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <button type="submit" className="btn-primary">Add</button>
        </form>
      </div>

      {/* ── List ── */}
      <div className="card">
        <h2>All Categories</h2>
        {error && <div className="error">{error}</div>}
        {loading ? (
          <p className="empty-msg">Loading…</p>
        ) : categories.length === 0 ? (
          <p className="empty-msg">No categories yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) =>
                editId === cat.id ? (
                  <tr key={cat.id}>
                    <td>
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        autoFocus
                      />
                    </td>
                    <td></td>
                    <td style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn-primary" onClick={() => handleSave(cat.id)}>Save</button>
                      <button className="btn-ghost" onClick={cancelEdit}>Cancel</button>
                    </td>
                  </tr>
                ) : (
                  <tr key={cat.id}>
                    <td>{cat.name}</td>
                    <td>
                      {cat.is_custom ? (
                        <span className="badge badge-csv">Custom</span>
                      ) : (
                        <span className="badge badge-builtin">Built-in</span>
                      )}
                    </td>
                    <td style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        className="btn-ghost"
                        onClick={() => startEdit(cat)}
                        disabled={!cat.is_custom}
                        title={!cat.is_custom ? 'Built-in categories cannot be renamed' : ''}
                      >
                        Edit
                      </button>
                      <button
                        className="btn-danger"
                        onClick={() => handleDelete(cat.id)}
                        disabled={!cat.is_custom}
                        title={!cat.is_custom ? 'Built-in categories cannot be deleted' : ''}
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
