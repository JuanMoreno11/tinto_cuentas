export default function UserSelector({ onSelect }) {
  return (
    <div className="user-selector">
      <div className="user-selector-card">
        <h1>Tinto y Cuentas</h1>
        <p className="subtitle">Who are you?</p>
        <div className="user-buttons">
          <button onClick={() => onSelect('juan')}>I'm Juan</button>
          <button onClick={() => onSelect('eme')}>I'm Eme</button>
        </div>
      </div>
    </div>
  )
}
