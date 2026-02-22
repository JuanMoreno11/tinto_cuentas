# V3 Architecture — "Budgets & first deployment"

App goes live on Railway. Budget tracking and spending charts added.

```mermaid
%%{init: {'theme': 'neutral'}}%%
graph TB
    classDef fe fill:#3B82F6,stroke:#1D4ED8,color:#fff
    classDef be fill:#F59E0B,stroke:#B45309,color:#fff
    classDef db fill:#10B981,stroke:#047857,color:#fff
    classDef input fill:#5D6D7E,stroke:#2C3E50,color:#fff
    classDef user fill:#8B5CF6,stroke:#6D28D9,color:#fff

    subgraph RAILWAY["🚂  Railway  ·  deployed  ·  public URL"]

        subgraph FE["⚛️  Frontend  ·  React (static build)"]
            PAGES["Dashboard  ·  Accounts  ·  Snapshots\nTransactions  ·  Budget"]:::fe
            APIJS["api.js  ·  Axios"]:::fe
            PAGES --> APIJS
        end

        subgraph BE["🐍  Backend  ·  FastAPI"]
            MAIN["main.py\n(ALLOWED_ORIGINS from env)"]:::be
            subgraph ROUTERS["routers/"]
                R1["accounts.py"]:::be
                R2["snapshots.py"]:::be
                R3["transactions.py"]:::be
                R4["budget.py"]:::be
            end
            MAIN --> R1 & R2 & R3 & R4
        end

        subgraph DB["🗄️  SQLite  ·  finance.db"]
            T1[("accounts")]:::db
            T2[("balance_snapshots")]:::db
            T3[("transactions")]:::db
            T4[("categories")]:::db
            T5[("budget_targets\ncategory · monthly_target · month")]:::db
        end

        APIJS -->|"HTTPS /api/v1/"| MAIN
        ROUTERS -->|read / write| DB

    end

    CSV1["Chase CSV"]:::input
    CSV2["BofA CSV"]:::input
    J(["👤 Juan"]):::user
    EME(["👤 Eme"]):::user

    J & EME -->|browser| FE
    CSV1 & CSV2 -->|upload| BE
```

## What's added vs V2
- Budget targets per category per month (`budget_targets` table)
- Budget vs actuals view — how much spent vs target per category
- Spending charts: pie (by category) + bar (month-over-month) on Dashboard
- Mobile responsive layout polish
- BofA CSV format support confirmed and tested
- CORS origin moved to `ALLOWED_ORIGINS` env variable (required for deploy)
- **First deployment to Railway** — app gets a public HTTPS URL

## What's still missing
- Description-level spending insights (top merchants, most spent) → V4
- Categories page showing only active categories → V4
- Category spending proportions by month → V4
- WhatsApp summaries → V5
- Proper JWT login → V5
- Docker → V5
