from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "flowerp",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=[
        "app.modules.inventory.tasks",
        "app.modules.sales.tasks",
        "app.modules.finance.tasks",
        "app.modules.hr.tasks",
        "app.modules.notifications.tasks",
        "app.modules.reporting.tasks",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Karachi",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "daily-stock-valuation": {
            "task": "app.modules.inventory.tasks.compute_stock_valuation",
            "schedule": 86400,  # 24 hours
        },
        "daily-aging-report": {
            "task": "app.modules.finance.tasks.compute_aging_report",
            "schedule": 86400,
        },
        "send-low-stock-alerts": {
            "task": "app.modules.inventory.tasks.send_low_stock_alerts",
            "schedule": 3600,  # 1 hour
        },
        "process-payroll-reminders": {
            "task": "app.modules.hr.tasks.send_payroll_reminders",
            "schedule": 86400,
        },
    },
)
