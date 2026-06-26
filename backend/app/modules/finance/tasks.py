from app.core.queue import celery_app


@celery_app.task(name="app.modules.finance.tasks.compute_aging_report")
def compute_aging_report():
    """Compute AR/AP aging report daily."""
    raise NotImplementedError("Task not yet implemented")
