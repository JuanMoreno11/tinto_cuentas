# V5 Architecture — "Production ready"

Proper auth, Docker, scheduled WhatsApp summaries, PostgreSQL-ready.

```mermaid
%%{init: {'theme': 'neutral'}}%%
graph TB
    classDef fe fill:#3B82F6,stroke:#1D4ED8,color:#fff
    classDef be fill:#F59E0B,stroke:#B45309,color:#fff
    classDef db fill:#10B981,stroke:#047857,color:#fff
    classDef ext fill:#EC4899,stroke:#BE185D,color:#fff
    classDef auth fill:#EF4444,stroke:#B91C1C,color:#fff
    classDef sched fill:#06B6D4,stroke:#0E7490,color:#fff
    classDef user fill:#8B5CF6,stroke:#6D28D9,color:#fff

    J(["👤 Juan\nlogin  ·  auto-summary"]):::user
    EME(["👤 Eme\nlogin  ·  auto-summary"]):::user

    subgraph DOCKER["🐳  Docker Compose  ·  Railway / VPS"]

        subgraph FE_C["Frontend Container  ·  nginx"]
            LOGIN["Login page"]:::fe
            PAGES["Dashboard  ·  Accounts  ·  Snapshots\nTransactions  ·  Budget  ·  Categories"]:::fe
            APIJS["api.js  ·  Axios  +  JWT headers"]:::fe
            LOGIN & PAGES --> APIJS
        end

        subgraph BE_C["Backend Container  ·  FastAPI"]
            AUTH["auth.py\nbcrypt  +  JWT (7-day)"]:::auth
            MAIN["main.py"]:::be
            subgraph ROUTERS["routers/"]
                R1["accounts.py"]:::be
                R2["snapshots.py"]:::be
                R3["transactions.py"]:::be
                R4["budget.py"]:::be
                R5["insights.py"]:::be
            end
            SCHED["APScheduler\nmonthly summary job"]:::sched
            MAIN --> AUTH
            AUTH --> R1 & R2 & R3 & R4 & R5
            MAIN --> SCHED
        end

        subgraph DB_C["Database Container"]
            DBF["database.py  ·  SQLAlchemy"]:::be
            subgraph TABLES["PostgreSQL  (or SQLite via DATABASE_URL)"]
                T1[("accounts")]:::db
                T2[("balance_snapshots")]:::db
                T3[("transactions")]:::db
                T4[("categories")]:::db
                T5[("budget_targets")]:::db
                T6[("users\nhashed_password  ·  phone")]:::db
            end
            DBF --> TABLES
        end

        APIJS -->|"HTTPS /api/v1/  +  Bearer token"| MAIN
        ROUTERS --> DBF
        SCHED --> DBF

    end

    subgraph EXTERNAL["☁️  External Services"]
        TWILIO["📲  Twilio\nWhatsApp Cloud API"]:::ext
    end

    J & EME -->|HTTPS login| FE_C
    SCHED -->|scheduled POST| TWILIO
    TWILIO -->|WhatsApp message| J & EME
```

## What's added vs V4
- JWT login form — replaces "who are you?" selector
- `bcrypt` password hashing, tokens stored in localStorage, 7-day expiry
- Per-user views and filtering
- **WhatsApp summary button** — manually trigger a monthly finance snapshot
- **Scheduled WhatsApp summaries** via APScheduler — runs automatically
- Docker + docker-compose (frontend + backend as separate containers)
- PostgreSQL migration path — just change `DATABASE_URL` in env
- Full mobile polish pass
- Amex CSV format support

## Full stack at V5
| Layer | Technology |
|---|---|
| Auth | JWT + bcrypt |
| Backend | FastAPI (Python) |
| Database | PostgreSQL (or SQLite) |
| Frontend | React + Vite → built, served by nginx |
| Scheduling | APScheduler |
| Messaging | Twilio WhatsApp API |
| Containers | Docker + docker-compose |
| Deployment | Railway / Render / VPS |
