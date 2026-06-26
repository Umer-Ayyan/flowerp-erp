from app.core.queue import celery_app


@celery_app.task(name="app.modules.inventory.tasks.compute_stock_valuation")
def compute_stock_valuation():
    """Daily stock valuation computation."""
    raise NotImplementedError("Task not yet implemented")


@celery_app.task(name="app.modules.inventory.tasks.send_low_stock_alerts")
def send_low_stock_alerts():
    """Send alerts for products below reorder point."""
    raise NotImplementedError("Task not yet implemented")
