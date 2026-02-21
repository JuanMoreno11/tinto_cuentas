# V3 Architecture — "Budgets, insights & first deployment"

App goes live on Railway. Budget tracking, spending charts, and WhatsApp summaries added.

```mermaid
%%{init: {'theme': 'neutral'}}%%
graph TB
    classDef fe fill:#3B82F6,stroke:#1D4ED8,color:#fff
    classDef be fill:#F59E0B,stroke:#B45309,color:#fff
    classDef db fill:#10B981,stroke:#047857,color:#fff
    classDef ext fill:#EC4899,stroke:#BE185D,color:#fff
    classDef input fill:#5D6D7E,stroke:#2C3E50,color:#fff
    classDef user fill:#8B5CF6,stroke:#6D28D9,color:#fff

    subgraph LEGEND["Legend"]
        L1["⚛️ Frontend"]:::fe
        L2["🐍 Backend"]:::be
        L3[("🗄️ Database")]:::db
        L4["☁️ External service"]:::ext
        L5["📥 Data input"]:::input
        L6(["👤 User"]):::user
    end

    subgraph RAILWAY["🚂  Railway  ·  deployed  ·  public URL"]

        subgraph FE["⚛️  Frontend  ·  React (static build)"]
            PAGES["Dashboard  ·  Accounts  ·  Snapshots\nTransactions  ·  Budget"]:::fe
            APIJS["api.js  ·  Axios"]:::fe
            PAGES --> APIJS
        end

        subgraph BE["🐍  Backend  ·  FastAPI"]
            MAIN["main.py"]:::be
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

    subgraph EXTERNAL["☁️  External Services"]
        TWILIO["📲  Twilio\nWhatsApp Cloud API"]:::ext
    end

    subgraph INPUT["📥  Data Entry"]
        CSV1["Chase CSV"]:::input
        CSV2["BofA CSV"]:::input
        MAN["Manual entry"]:::input
    end

    J(["👤 Juan"]):::user
    EME(["👤 Eme"]):::user

    J & EME -->|browser| FE
    CSV1 & CSV2 & MAN -->|upload| BE
    BE -->|"'Send summary' button\nPOST with monthly snapshot"| TWILIO
    TWILIO -->|WhatsApp message| J & EME
```

## What's added vs V2
- Budget targets per category per month
- Budget vs actuals view (how much spent vs target)
- Spending charts: pie (by category) + bar (month-over-month)
- Mobile responsive layout
- BofA CSV format support
- **First deployment to Railway** — app gets a public HTTPS URL
- **WhatsApp summary button** — manually trigger a monthly finance snapshot sent to Juan & Eme via Twilio

## Why WhatsApp lands here and not earlier
Twilio needs to POST back to a real server URL (webhooks). That only works once the app is deployed. V3 is the first version with a public URL.

## What's still missing
- Proper login (still using "who are you?" selector)
- Scheduled / automatic WhatsApp sends
- Docker
