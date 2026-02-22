# V4 Architecture — "Spending intelligence"

Deep analytics added to the Categories page: active-only display, monthly
spending proportions, and description-level (merchant) insights.

```mermaid
%%{init: {'theme': 'neutral'}}%%
graph TB
    classDef fe fill:#3B82F6,stroke:#1D4ED8,color:#fff
    classDef be fill:#F59E0B,stroke:#B45309,color:#fff
    classDef db fill:#10B981,stroke:#047857,color:#fff
    classDef user fill:#8B5CF6,stroke:#6D28D9,color:#fff

    subgraph RAILWAY["🚂  Railway  ·  deployed"]

        subgraph FE["⚛️  Frontend  ·  React"]
            CAT["Categories page\n· active-only filter\n· spending % by month\n· top merchants table"]:::fe
            PAGES["Dashboard  ·  Budget  ·  Transactions"]:::fe
            APIJS["api.js  ·  Axios"]:::fe
            CAT & PAGES --> APIJS
        end

        subgraph BE["🐍  Backend  ·  FastAPI"]
            MAIN["main.py"]:::be
            subgraph ROUTERS["routers/"]
                R1["accounts.py"]:::be
                R2["snapshots.py"]:::be
                R3["transactions.py"]:::be
                R4["budget.py"]:::be
                R5["insights.py\nGET /api/v1/insights/categories\nGET /api/v1/insights/merchants"]:::be
            end
            MAIN --> R1 & R2 & R3 & R4 & R5
        end

        subgraph DB["🗄️  SQLite  ·  finance.db"]
            T3[("transactions")]:::db
            T4[("categories")]:::db
        end

        APIJS -->|"HTTPS /api/v1/"| MAIN
        ROUTERS -->|"GROUP BY queries"| DB

    end

    J(["👤 Juan"]):::user
    EME(["👤 Eme"]):::user
    J & EME -->|browser| FE
```

## What's added vs V3

### Backend — new `routers/insights.py`
- `GET /api/v1/insights/categories` — for each category that has at least one
  transaction, returns total spent + breakdown by month (for the proportion chart)
- `GET /api/v1/insights/merchants` — GROUP BY description, returns top N entries
  by transaction count and by total amount spent

### Frontend — Categories page overhaul
- **Active-only display**: categories with zero transactions are hidden by default
  (toggle to show all)
- **Spending proportion by month**: stacked bar or pie per category showing how
  spend is distributed across months
- **Merchant insights table**: top descriptions ranked by (a) number of
  transactions and (b) total amount spent; filterable by category

## What's still missing
- WhatsApp summaries → V5
- Proper JWT login → V5
- Docker → V5
- Scheduled tasks → V5
