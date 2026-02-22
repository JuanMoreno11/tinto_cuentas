import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import UserSelector from './components/UserSelector'
import NavBar from './components/NavBar'
import Dashboard from './pages/Dashboard'
import Accounts from './pages/Accounts'
import Snapshots from './pages/Snapshots'
import Transactions from './pages/Transactions'
import Categories from './pages/Categories'
import Budget from './pages/Budget'

export default function App() {
  // Lazy initializer: reads localStorage once on mount instead of every render
  const [currentUser, setCurrentUser] = useState(
    () => localStorage.getItem('currentUser')
  )

  const handleSelectUser = (name) => {
    localStorage.setItem('currentUser', name)
    setCurrentUser(name)
  }

  const handleSwitchUser = () => {
    localStorage.removeItem('currentUser')
    setCurrentUser(null)
  }

  // If no user is selected, show the full-screen selector before anything else
  if (!currentUser) {
    return <UserSelector onSelect={handleSelectUser} />
  }

  return (
    <BrowserRouter>
      <NavBar currentUser={currentUser} onSwitchUser={handleSwitchUser} />
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/snapshots" element={<Snapshots />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/budget" element={<Budget />} />
          {/* Catch-all: redirect unknown URLs to dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  )
}
