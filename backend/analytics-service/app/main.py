
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException
from psycopg import Error as PsycopgError

from app.analytics import get_analytics_summary
from app.auth import get_current_user

app = FastAPI(
    title="WorkSphere Analytics Service",
    description="Secure Python analytics microservice",
    version="1.0.0",
)


@app.get("/")
def home():
    return {
        "success": True,
        "service": "WorkSphere Analytics Service",
        "message": "Analytics service is running",
    }


@app.get("/health")
def health_check():
    return {
        "success": True,
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/v1/analytics/summary")
def analytics_summary(
    current_user: dict = Depends(get_current_user),
):
    try:
        data = get_analytics_summary(
            current_user["organization_id"]
        )

        return {
            "success": True,
            "data": data,
        }

    except PsycopgError:
        raise HTTPException(
            status_code=503,
            detail="Analytics database is unavailable",
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to generate analytics summary",
        )
