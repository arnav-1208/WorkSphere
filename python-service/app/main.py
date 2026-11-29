from fastapi import FastAPI
from datetime import datetime, timezone

app = FastAPI(
    title="WorkSphere Analytics Service",
    description="Python microservice for WorkSphere project and task analytics",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "success": True,
        "service": "WorkSphere Analytics Service",
        "message": "Analytics service is running"
    }


@app.get("/health")
def health_check():
    return {
        "success": True,
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


@app.get("/api/v1/analytics/summary")
def analytics_summary():
    return {
        "success": True,
        "message": "Analytics summary endpoint is ready",
        "data": {
            "total_projects": 0,
            "total_tasks": 0,
            "completed_tasks": 0,
            "pending_tasks": 0,
            "completion_rate": 0
        }
    }