"""
Django settings for Keystone Real Estate Management Platform (Backend Phase 1).
All sensitive values are loaded from environment variables via python-dotenv.
"""

from datetime import timedelta
import os
import sys
from pathlib import Path
import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "dev-only-placeholder-change-in-env")
DEBUG = os.getenv("DJANGO_DEBUG", "True").lower() in ("true", "1", "yes")
ALLOWED_HOSTS = [
    h.strip()
    for h in os.getenv("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
    if h.strip()
]
_vercel_url = os.getenv("VERCEL_URL", "").strip()
if _vercel_url and _vercel_url not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_vercel_url)
if os.getenv("VERCEL") and ".vercel.app" not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(".vercel.app")

INSTALLED_APPS = [
    # Django core
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "drf_spectacular",
    # Core & Accounts foundation
    "apps.core",
    "apps.accounts",
    # 7 Final Business Division Apps (Modular Architecture)
    "apps.marketplace",
    "apps.assets",
    "apps.crm",
    "apps.rentals",
    "apps.finance",
    "apps.marketing",
    "apps.administration",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Supabase PostgreSQL Database Configuration (environment-driven)
# Supports either DATABASE_URL (recommended for Supabase pooler / direct URI)
# or individual SUPABASE_DB_* / POSTGRES_* variables.
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
USE_SQLITE_FOR_TESTS = os.getenv("TEST_USE_SQLITE", "False").lower() in ("true", "1", "yes")
RUNNING_TESTS = "test" in sys.argv

if RUNNING_TESTS and USE_SQLITE_FOR_TESTS:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "test_db.sqlite3",
        }
    }
elif DATABASE_URL:
    use_pooler = os.getenv("SUPABASE_DB_USE_POOLER", "True").lower() in ("true", "1", "yes")
    db_config = dj_database_url.parse(
        DATABASE_URL,
        conn_max_age=0 if use_pooler else int(os.getenv("DB_CONN_MAX_AGE", "600")),
        ssl_require=os.getenv("SUPABASE_DB_SSLMODE", "require") != "disable",
    )
    if use_pooler:
        # Required for Supabase Supavisor transaction mode (port 6543)
        db_config["DISABLE_SERVER_SIDE_CURSORS"] = True
    DATABASES = {"default": db_config}
else:
    db_host = os.getenv("SUPABASE_DB_HOST", os.getenv("POSTGRES_HOST", "127.0.0.1"))
    db_port = os.getenv("SUPABASE_DB_PORT", os.getenv("POSTGRES_PORT", "5432"))
    db_sslmode = os.getenv(
        "SUPABASE_DB_SSLMODE",
        "disable" if db_host in ("localhost", "127.0.0.1") else "require",
    )
    use_pooler = str(db_port) == "6543" or os.getenv("SUPABASE_DB_USE_POOLER", "False").lower() in (
        "true",
        "1",
        "yes",
    )
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("SUPABASE_DB_NAME", os.getenv("POSTGRES_DB", "postgres")),
            "USER": os.getenv("SUPABASE_DB_USER", os.getenv("POSTGRES_USER", "postgres")),
            "PASSWORD": os.getenv("SUPABASE_DB_PASSWORD", os.getenv("POSTGRES_PASSWORD", "")),
            "HOST": db_host,
            "PORT": db_port,
            "CONN_MAX_AGE": 0 if use_pooler else int(os.getenv("DB_CONN_MAX_AGE", "600")),
            "DISABLE_SERVER_SIDE_CURSORS": use_pooler,
            "OPTIONS": {
                "sslmode": db_sslmode,
            },
        }
    }

# Supabase Project & Storage Configuration (server-side only; never expose service role key)
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "").strip()
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
SUPABASE_STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "keystone-media").strip()
SUPABASE_STORAGE_PUBLIC = os.getenv("SUPABASE_STORAGE_PUBLIC", "False").lower() in (
    "true",
    "1",
    "yes",
)
SUPABASE_SIGNED_URL_EXPIRY = int(os.getenv("SUPABASE_SIGNED_URL_EXPIRY", "3600"))
USE_SUPABASE_STORAGE = (
    os.getenv("USE_SUPABASE_STORAGE", "False").lower() in ("true", "1", "yes")
    and bool(SUPABASE_URL)
    and bool(SUPABASE_SERVICE_ROLE_KEY)
    and not RUNNING_TESTS
)

# Custom User Model configured prior to initial migrations
AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True
DEFAULT_CURRENCY = "INR"

FRONTEND_DIST_DIR = BASE_DIR.parent / "frontend" / "dist"
WHITENOISE_ROOT = FRONTEND_DIST_DIR if FRONTEND_DIST_DIR.exists() else None

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

STORAGES = {
    "default": {
        "BACKEND": (
            "apps.core.storage.SupabaseStorage"
            if USE_SUPABASE_STORAGE
            else "django.core.files.storage.FileSystemStorage"
        ),
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS & CSRF for single-origin production + Vite dev proxy
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CSRF_TRUSTED_ORIGINS",
        os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"),
    ).split(",")
    if origin.strip()
]
if _vercel_url:
    _vercel_origin = f"https://{_vercel_url}"
    if _vercel_origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(_vercel_origin)
if os.getenv("VERCEL") and "https://*.vercel.app" not in CSRF_TRUSTED_ORIGINS:
    CSRF_TRUSTED_ORIGINS.append("https://*.vercel.app")

# Production HTTPS / reverse-proxy security settings
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_CONTENT_TYPE_NOSNIFF = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "console": {"class": "logging.StreamHandler"},
    },
    "root": {
        "handlers": ["console"],
        "level": os.getenv("DJANGO_LOG_LEVEL", "INFO"),
    },
}

# Django REST Framework configuration
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "EXCEPTION_HANDLER": "apps.core.exceptions.custom_exception_handler",
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Keystone Real Estate Management Platform API",
    "DESCRIPTION": (
        "Single-company Real Estate Management Platform REST API covering "
        "Authentication/RBAC and operational Divisions 01-11."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(
        minutes=int(os.getenv("JWT_ACCESS_TOKEN_LIFETIME_MINUTES", "60"))
    ),
    "REFRESH_TOKEN_LIFETIME": timedelta(
        days=int(os.getenv("JWT_REFRESH_TOKEN_LIFETIME_DAYS", "7"))
    ),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

EMAIL_BACKEND = os.getenv(
    "DJANGO_EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend"
)
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "no-reply@keystone-realestate.local")
PASSWORD_RESET_TOKEN_EXPIRY_MINUTES = int(
    os.getenv("PASSWORD_RESET_TOKEN_EXPIRY_MINUTES", "30")
)
