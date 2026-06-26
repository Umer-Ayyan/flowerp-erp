from app.core.queue import celery_app


@celery_app.task(name="app.modules.hr.tasks.send_payroll_reminders")
def send_payroll_reminders():
    """Send payroll processing reminders."""
    raise NotImplementedError("Task not yet implemented")
