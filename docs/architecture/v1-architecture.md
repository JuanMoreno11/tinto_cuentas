# V1 Architecture — "It runs locally"

Two servers running side by side on your machine. No auth, no deployment.

```mermaid
%%{init: {'theme': 'neutral'}}%%
graph LR
    classDef fe fill:#3B82F6,stroke:#1D4ED8,color:#fff
    classDef be fill:#F59E0B,stroke:#B45309,color:#fff
    classDef db fill:#10B981,stroke:#047857,color:#fff
    classDef store fill:#94A3B8,stroke:#475569,color:#fff
    classDef user fill:#8B5CF6,stroke:#6D28D9,color:#fff

    subgraph LEGEND["Legend"]
        L1["⚛️ Frontend"]:::fe
        L2["🐍 Backend"]:::be
        L3[("🗄️ Database")]:::db
        L4[("💾 Browser storage")]:::store
        L5(["👤 User"]):::user
    end

    J(["👤 Juan"]):::user
    E(["👤 Eme"]):::user

    subgraph FE["⚛️  Frontend  ·  React + Vite  ·  :5173"]
        SEL["User Selector\n'I'm Juan' / 'I'm Eme'"]:::fe
        LS[("localStorage\ncurrentUser")]:::store
        PAGES["Dashboard\nAccounts\nSnapshots"]:::fe
        APIJS["api.js  ·  Axios"]:::fe
    end

    subgraph BE["🐍  Backend  ·  FastAPI  ·  :8000"]
        MAIN["main.py\n────────────\n/api/v1/accounts\n/api/v1/snapshots"]:::be
        DBF["database.py\nSQLite session"]:::be
    end

    subgraph DB["🗄️  SQLite  ·  finance.db"]
        T1[("accounts")]:::db
        T2[("balance_snapshots")]:::db
    end

    J & E -->|first visit| SEL
    SEL -->|saves name| LS
    LS -->|user context| PAGES
    PAGES --> APIJS
    APIJS -->|"HTTP /api/v1/"| MAIN
    MAIN --> DBF
    DBF --> T1 & T2
```

## What's in scope
- User selector — no passwords, just `"Juan"` or `"Eme"` in localStorage
- Account CRUD (all types: checking, savings, brokerage, HYSA, credit card)
- Manual balance snapshot entry (enter a balance + date per account)
- Net worth line chart powered by snapshots (Recharts)

## What's intentionally missing
- Transactions
- Budget tracking
- Auth
- Deployment
