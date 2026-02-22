# CLAUDE.md — Tinto y Cuentas

This file is the persistent memory for this project. Read it at the start of every session.

---

## Project Overview

**Tinto y Cuentas** — A self-hosted personal finance web app for two users (me and my wife). We do **not** connect directly to bank accounts. Data enters the app via:
- CSV uploads of bank/credit card statements
- Manual balance snapshots (for HYSA and brokerage accounts)
- Manual transaction entry

The goal is to track spending, monitor our budget, and watch our net worth grow over time.

---

## Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Backend | FastAPI (Python) | REST API, JWT auth |
| Database | SQLite + SQLAlchemy | Single file, no setup. Migrate to PostgreSQL if/when deploying to VPS |
| Frontend | React + Vite | Charting via Recharts |
| Auth | Simple JWT | Two hardcoded users to start (me + wife). No registration flow needed. |
| Deployment target | Railway or Render (future) | Build assuming this from day one |

---

## Project Structure

```
finance-app/
├── backend/
│   ├── main.py               # FastAPI app entry point
│   ├── database.py           # SQLAlchemy setup
│   ├── models.py             # DB models
│   ├── routers/
│   │   ├── auth.py
│   │   ├── accounts.py
│   │   ├── transactions.py
│   │   ├── snapshots.py
│   │   └── budget.py
│   ├── schemas.py            # Pydantic models
│   ├── crud.py               # DB operations
│   ├── pyproject.toml        # uv dependencies (replaces requirements.txt)
│   └── uv.lock               # pinned dependency versions (auto-generated)
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Accounts.jsx
│   │   │   ├── Transactions.jsx
│   │   │   └── Budget.jsx
│   │   ├── components/
│   │   ├── api.js            # Axios calls to backend
│   │   └── App.jsx
│   └── package.json
├── CLAUDE.md                 # This file
└── docker-compose.yml        # For future deployment
```

---

## Data Model (Core Entities)

### Users
- `id`, `name`, `email`, `hashed_password`
- Two users only: owner and spouse

### Accounts
- `id`, `name`, `type` (checking / savings / brokerage / credit_card), `owner` (user_id or "joint"), `currency`
- Examples: "Chase Checking", "Marcus HYSA", "Fidelity Brokerage", "Amex Blue"

### Transactions
- `id`, `date`, `amount`, `description`, `category`, `account_id`, `source` (csv_upload / manual)
- Negative = expense, Positive = income/credit

### BalanceSnapshots
- `id`, `account_id`, `date`, `balance`
- Used for HYSA and brokerage accounts where we enter balance manually each month
- Also used to power the net worth chart

### BudgetTargets
- `id`, `category`, `monthly_target`, `month` (YYYY-MM)

### Categories (predefined list, user can add)
- Housing, Groceries, Dining, Transport, Healthcare, Entertainment, Shopping, Subscriptions, Travel, Income, Savings Transfer, Investment, Other

---

## Feature Roadmap (Build in this order)

1. **Project scaffold** — FastAPI + SQLite + React + Vite + basic JWT auth
2. **Accounts CRUD** — create/edit/delete accounts
3. **Manual balance snapshots** — enter monthly balances for HYSA and brokerage
4. **Net worth dashboard** — chart of total net worth over time using snapshots
5. **CSV upload & parsing** — upload bank statement CSVs, map columns, import transactions
6. **Manual transaction entry** — add individual transactions
7. **Category tagging** — tag/re-tag transactions, bulk edit
8. **Budget tracking** — set monthly targets per category, see actuals vs. targets
9. **Spending dashboard** — pie/bar charts by category, monthly summaries
10. **Mobile responsive polish** — ensure UI works well on phone browsers
11. **Docker + deployment** — Dockerfile, docker-compose, deploy to Railway or Render

---

## Coding Conventions

- **Python**: Follow PEP 8. Use type hints everywhere. Pydantic schemas for all API inputs/outputs.
- **React**: Functional components only. No class components. Keep components small.
- **API**: All routes prefixed with `/api/v1/`. Return consistent JSON shapes.
- **Error handling**: Always return meaningful error messages from the API. Show them in the UI.
- **No over-engineering**: This is a 2-person app. Prefer simple and readable over clever and abstract.
- **Comments**: Add a brief comment when doing something non-obvious. The developer is learning.

---

## Developer Context

- I am comfortable with Python but learning React and frontend development.
- I am also learning deployment (this will be my first deployed app).
- **Always briefly explain architectural decisions** when introducing new patterns.
- **Prefer the simplest solution** that meets the requirement. Don't introduce abstractions prematurely.
- When suggesting libraries or tools, mention why you're choosing them over alternatives.
- When I ask to build a feature, scaffold it fully — don't leave placeholder TODOs unless you flag them explicitly.

---

## Auth Notes

- Two users only: no public registration.
- Users are seeded at startup via an env variable or a simple seed script.
- JWT tokens, 7-day expiry, stored in localStorage on the frontend.
- Both users see all shared data. Per-user filtering is a future nice-to-have.

---

## CSV Parsing Notes

- Common formats to support: Chase (CSV), Bank of America (CSV), Amex (CSV)
- Each bank has different column names — build a column-mapping UI so the user can match "Date", "Amount", "Description" to the right columns on upload.
- Use `pandas` for parsing. Strip whitespace, normalize date formats, handle negative/positive amount conventions per bank.
- Deduplicate on import: check for existing transactions with same date + amount + description before inserting.

---

## Environment Variables

```
SECRET_KEY=        # JWT signing secret
DATABASE_URL=      # sqlite:///./finance.db (local) or postgresql://... (prod)
ALLOWED_ORIGINS=   # e.g. http://localhost:5173 for dev
```

---

## Getting Started — Local Dev Setup

### Prerequisites (install these before first Claude Code session)
- Python 3.11+
- Node.js 18+
- uv (Python package manager): `curl -LsSf https://astral.sh/uv/install.sh | sh`
- VS Code with Python + ESLint + Prettier extensions
- Claude Code: `npm install -g @anthropic/claude-code`
- Run Claude Code from the project root: `claude`

### Local dev — how the two servers run together
- **Backend** runs on `http://localhost:8000` (FastAPI via `uvicorn`)
- **Frontend** runs on `http://localhost:5173` (Vite dev server)
- Both must be running simultaneously during development
- Open two terminal tabs: one for each

### Starting the backend
```bash
cd backend
uv sync                 # first time only — creates .venv/ and installs deps from uv.lock
source .venv/bin/activate
uvicorn main:app --reload
```

### Adding/updating backend dependencies
```bash
cd backend
uv add <package>        # adds to pyproject.toml and updates uv.lock
uv remove <package>     # removes from pyproject.toml and updates uv.lock
uv sync                 # re-syncs the venv after manual pyproject.toml edits
```

### Starting the frontend
```bash
cd frontend
npm install
npm run dev
```

### First Claude Code session — use this as your opening prompt

> "Please read CLAUDE.md fully before we start. I want to build the project described there. Let's begin with Step 1: scaffold the full project structure. Create a FastAPI backend with SQLAlchemy and SQLite, JWT authentication with two hardcoded users (seeded via a script), and a React + Vite frontend with React Router and four pages: Dashboard, Accounts, Transactions, and Budget. Include a requirements.txt for the backend and make sure both servers can run locally at the same time. Follow all conventions in CLAUDE.md."

---

## Current Status

- [x] Roadmap planned (V1–V5) — see `docs/architecture/` for Mermaid diagrams per version
- [x] V1 scaffold — complete (accounts CRUD, balance snapshots, net worth chart, user selector)
- [x] V2 — complete (transactions, CSV upload, categories)
- [x] V3 — complete (budget tracking, spending charts, Railway deploy, CORS env var)
- [~] V4 — in progress (see V4 additions below)

## V4 Additions (in progress)

### Dashboard
- Spending/Income tabbed card: "Spending" tab shows pie by category; "Income" tab shows horizontal bar chart grouped by description, both share a month picker
- Cash Flow line chart: spending (red) vs income (green) over last 6 months, replaces the old monthly spending bar chart
- Income is filtered to non-credit-card accounts only (positive CC amounts are payment credits, not income)

### Transactions filters
- Amount filter: mode selector (Any / Over / Under / Between) + number input(s); filters by absolute value so it applies to both expenses and income
- Type filter: All / Expenses only / Income only
- Category filter now includes "Uncategorized" option (filters WHERE category_id IS NULL)

### Credit card payment double-counting fix
- "Credit Card Payment" added as a predefined category, excluded from all spending charts (same as Income/Savings Transfer/Investment)
- CSV import auto-tags transactions matching "payment ... card ending in" pattern as "Credit Card Payment" — no manual work needed
- Income endpoints exclude credit_card account types at the query level

## Users
- **Juan** (husband)
- **Eme** (wife)
- V1: no auth, just a "who are you?" selector stored in localStorage
- V5: replace with proper JWT login

## Version Roadmap Summary
| Version | Theme | Key additions |
|---|---|---|
| V1 | Local & running | Accounts, balance snapshots, net worth chart, user selector |
| V2 | Track spending | Transactions, CSV upload (Chase + BofA), categories |
| V3 | Budgets + deploy | Budget tracking, spending charts, Railway deploy, CORS env var |
| V4 | Spending intelligence | Active-only categories, spending % by month, merchant insights |
| V5 | Production ready | JWT auth, Docker, WhatsApp (manual + scheduled), PostgreSQL option |

See `docs/architecture/` for detailed Mermaid diagrams of each version.
