# V2 Architecture — "Track spending"

Transactions added. Backend refactored into routers. Still local only.

```mermaid
%%{init: {'theme': 'neutral'}}%%
graph TB
    classDef fe fill:#3B82F6,stroke:#1D4ED8,color:#fff
    classDef be fill:#F59E0B,stroke:#B45309,color:#fff
    classDef db fill:#10B981,stroke:#047857,color:#fff
    classDef store fill:#94A3B8,stroke:#475569,color:#fff
    classDef input fill:#5D6D7E,stroke:#2C3E50,color:#fff
    classDef user fill:#8B5CF6,stroke:#6D28D9,color:#fff

    subgraph LEGEND["Legend"]
        L1["⚛️ Frontend"]:::fe
        L2["🐍 Backend"]:::be
        L3[("🗄️ Database")]:::db
        L4["📥 Data input"]:::input
        L5(["👤 User"]):::user
    end

    J(["👤 Juan"]):::user
    E(["👤 Eme"]):::user

    subgraph LOCAL["💻  Local Machine"]

        subgraph FE["⚛️  Frontend  ·  React + Vite  ·  :5173"]
            PAGES["Dashboard  ·  Accounts  ·  Snapshots  ·  Transactions"]:::fe
            APIJS["api.js  ·  Axios"]:::fe
            PAGES --> APIJS
        end

        subgraph BE["🐍  Backend  ·  FastAPI  ·  :8000"]
            MAIN["main.py\nentry point"]:::be
            subgraph ROUTERS["routers/"]
                R1["accounts.py"]:::be
                R2["snapshots.py"]:::be
                R3["transactions.py"]:::be
            end
            DBF["database.py"]:::be
            MAIN --> R1 & R2 & R3
            R1 & R2 & R3 --> DBF
        end

        subgraph DB["🗄️  SQLite  ·  finance.db"]
            T1[("accounts")]:::db
            T2[("balance_snapshots")]:::db
            T3[("transactions\ndate · amount · description\ncategory · account_id · source")]:::db
            T4[("categories\npredefined + custom")]:::db
        end

        APIJS -->|"HTTP /api/v1/"| MAIN
        DBF --> T1 & T2 & T3 & T4

    end

    subgraph INPUT["📥  Data Entry"]
        CSV["CSV Upload\nChase format\n+ column mapping UI"]:::input
        MAN["Manual\ntransaction form"]:::input
    end

    J & E --> PAGES
    CSV & MAN -->|"POST /api/v1/transactions"| MAIN
```

## What's added vs V1
- Transactions data model
- CSV upload (Chase format) with column-mapping UI so you match "Date" → our field
- Manual transaction entry form
- Transactions page with filters — by account, category, date range
- Predefined categories + ability to add custom ones
- Backend refactored into `routers/` folder (worth it now that we have 3+ entities)

## What's still missing
- Budget tracking
- Spending charts
- Deployment
