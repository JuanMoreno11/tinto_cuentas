from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = "sqlite:///./finance.db"

# check_same_thread=False is required for SQLite when used with FastAPI,
# because FastAPI can handle a request across multiple threads.
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """Dependency that provides a database session per request, then closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
