import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from backend/ if present, without overriding explicit env vars
_BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BACKEND_DIR / ".env")
load_dotenv()


def get_database_url() -> str:
    return os.getenv("DATABASE_URL", "sqlite:///./bizpilot.db")


def get_groq_api_key() -> str:
    return os.getenv("GROQ_API_KEY", "").strip()


def get_groq_model() -> str:
    return os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip() or "openai/gpt-oss-120b"


def get_business_name() -> str:
    return os.getenv("BUSINESS_NAME", "Kaveri Vastra Retail")


def get_business_address() -> str:
    return os.getenv("BUSINESS_ADDRESS", "MG Road, Bengaluru, Karnataka 560001")


def get_business_gstin() -> str:
    return os.getenv("BUSINESS_GSTIN", "29AABCK1234F1Z5")


def get_default_tax_rate() -> float:
    return float(os.getenv("DEFAULT_TAX_RATE", "0.05"))


def get_bulk_discount_threshold() -> int:
    return int(os.getenv("BULK_DISCOUNT_THRESHOLD", "15"))


def get_bulk_discount_rate() -> float:
    return float(os.getenv("BULK_DISCOUNT_RATE", "0.05"))


def get_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173")
    origins = [o.strip() for o in raw.split(",") if o.strip()]
    for fallback in ("http://localhost:5173", "http://127.0.0.1:5173"):
        if fallback not in origins:
            origins.append(fallback)
    return origins
