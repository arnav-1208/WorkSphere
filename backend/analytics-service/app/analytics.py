
from app.db import get_db_connection


def get_analytics_summary(organization_id: str):
    query = """
        SELECT
            (SELECT COUNT(*)
             FROM projects
             WHERE organization_id = %s) AS total_projects,

            (SELECT COUNT(*)
             FROM tasks
             WHERE organization_id = %s) AS total_tasks,

            (SELECT COUNT(*)
             FROM tasks
             WHERE organization_id = %s
               AND status = 'DONE') AS completed_tasks,

            (SELECT COUNT(*)
             FROM tasks
             WHERE organization_id = %s
               AND status IN ('TODO', 'IN_PROGRESS', 'IN_REVIEW')
            ) AS pending_tasks
    """

    with get_db_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                query,
                (
                    organization_id,
                    organization_id,
                    organization_id,
                    organization_id,
                ),
            )
            result = cursor.fetchone()

    total_tasks = result["total_tasks"]
    completed_tasks = result["completed_tasks"]

    completion_rate = (
        round((completed_tasks / total_tasks) * 100, 2)
        if total_tasks > 0
        else 0
    )

    return {
        "total_projects": result["total_projects"],
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "pending_tasks": result["pending_tasks"],
        "completion_rate": completion_rate,
    }
