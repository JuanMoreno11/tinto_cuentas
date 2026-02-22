import { NavLink } from 'react-router-dom'

// NavLink automatically adds an "active" class when the route matches,
// which our CSS uses to highlight the current page link.
export default function NavBar({ currentUser, onSwitchUser }) {
  const displayName = currentUser === 'juan' ? 'Juan' : 'Eme'

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <NavLink to="/">Tintos y Cuentas</NavLink>
      </div>

      <div className="navbar-links">
        <NavLink to="/" end>Dashboard</NavLink>
        <NavLink to="/accounts">Add Accounts</NavLink>
        <NavLink to="/snapshots">Snapshots</NavLink>
        <NavLink to="/transactions">Transactions Summary</NavLink>
        <NavLink to="/budget">Budget</NavLink>
        <NavLink to="/categories">Categories</NavLink>
      </div>

      <div className="navbar-user">
        <span className="user-name">{displayName}</span>
        <button className="btn-ghost" onClick={onSwitchUser}>
          Switch
        </button>
      </div>
    </nav>
  )
}
