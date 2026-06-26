from app.core.queue import celery_app


@celery_app.task(name="app.modules.notifications.tasks.send_email")
def send_email(to: str, subject: str, body: str):
    """Send email notification."""
    raise NotImplementedError("Task not yet implemented")


@celery_app.task(name="app.modules.notifications.tasks.send_sms")
def send_sms(phone: str, message: str):
    """Send SMS notification."""
    raise NotImplementedError("Task not yet implemented")
