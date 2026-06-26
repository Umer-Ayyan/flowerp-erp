from app.core.queue import celery_app


@celery_app.task(name="app.modules.reporting.tasks.generate_report")
def generate_report(report_type: str, org_id: str, params: dict):
    """Generate and cache a report."""
    raise NotImplementedError("Task not yet implemented")
