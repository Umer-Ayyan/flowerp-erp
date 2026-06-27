from enum import Enum
from fastapi import HTTPException, status
from typing import List


class Permission(str, Enum):
    # Auth
    MANAGE_USERS = "manage:users"
    MANAGE_ROLES = "manage:roles"
    MANAGE_ORGANIZATION = "manage:organization"

    # Inventory
    VIEW_INVENTORY = "view:inventory"
    MANAGE_INVENTORY = "manage:inventory"
    ADJUST_STOCK = "adjust:stock"
    MANAGE_WAREHOUSES = "manage:warehouses"
    VIEW_PRODUCTS = "view:products"
    MANAGE_PRODUCTS = "manage:products"

    # Purchasing
    VIEW_PURCHASES = "view:purchases"
    CREATE_PO = "create:purchase_order"
    APPROVE_PO = "approve:purchase_order"
    RECEIVE_GRN = "receive:grn"

    # Sales
    VIEW_SALES = "view:sales"
    CREATE_ORDER = "create:order"
    APPROVE_ORDER = "approve:order"
    MANAGE_CUSTOMERS = "manage:customers"
    VIEW_PRICING = "view:pricing"
    MANAGE_PRICING = "manage:pricing"

    # Distribution
    VIEW_ROUTES = "view:routes"
    MANAGE_ROUTES = "manage:routes"
    MANAGE_DELIVERY = "manage:delivery"

    # Finance
    VIEW_FINANCE = "view:finance"
    MANAGE_FINANCE = "manage:finance"
    APPROVE_PAYMENT = "approve:payment"
    VIEW_REPORTS = "view:reports"
    MANAGE_ACCOUNTS = "manage:accounts"

    # HR
    VIEW_HR = "view:hr"
    MANAGE_HR = "manage:hr"
    MANAGE_PAYROLL = "manage:payroll"
    VIEW_ATTENDANCE = "view:attendance"
    MANAGE_ATTENDANCE = "manage:attendance"


ROLE_PERMISSIONS: dict[str, List[Permission]] = {
    "super_admin": list(Permission),
    "admin": [
        Permission.MANAGE_USERS,
        Permission.MANAGE_ROLES,
        Permission.VIEW_INVENTORY,
        Permission.MANAGE_INVENTORY,
        Permission.ADJUST_STOCK,
        Permission.MANAGE_WAREHOUSES,
        Permission.VIEW_PRODUCTS,
        Permission.MANAGE_PRODUCTS,
        Permission.VIEW_PURCHASES,
        Permission.CREATE_PO,
        Permission.APPROVE_PO,
        Permission.RECEIVE_GRN,
        Permission.VIEW_SALES,
        Permission.CREATE_ORDER,
        Permission.APPROVE_ORDER,
        Permission.MANAGE_CUSTOMERS,
        Permission.VIEW_PRICING,
        Permission.MANAGE_PRICING,
        Permission.VIEW_ROUTES,
        Permission.MANAGE_ROUTES,
        Permission.VIEW_FINANCE,
        Permission.MANAGE_FINANCE,
        Permission.VIEW_REPORTS,
        Permission.VIEW_HR,
        Permission.MANAGE_HR,
        Permission.VIEW_ATTENDANCE,
    ],
    "inventory_manager": [
        Permission.VIEW_INVENTORY,
        Permission.MANAGE_INVENTORY,
        Permission.ADJUST_STOCK,
        Permission.MANAGE_WAREHOUSES,
        Permission.VIEW_PRODUCTS,
        Permission.MANAGE_PRODUCTS,
        Permission.RECEIVE_GRN,
        Permission.VIEW_PURCHASES,
    ],
    "sales_manager": [
        Permission.VIEW_SALES,
        Permission.CREATE_ORDER,
        Permission.APPROVE_ORDER,
        Permission.MANAGE_CUSTOMERS,
        Permission.VIEW_PRICING,
        Permission.VIEW_INVENTORY,
        Permission.VIEW_PRODUCTS,
        Permission.VIEW_ROUTES,
        Permission.MANAGE_ROUTES,
    ],
    "sales_rep": [
        Permission.VIEW_SALES,
        Permission.CREATE_ORDER,
        Permission.MANAGE_CUSTOMERS,
        Permission.VIEW_PRICING,
        Permission.VIEW_INVENTORY,
        Permission.VIEW_PRODUCTS,
    ],
    "accountant": [
        Permission.VIEW_FINANCE,
        Permission.MANAGE_FINANCE,
        Permission.APPROVE_PAYMENT,
        Permission.VIEW_REPORTS,
        Permission.MANAGE_ACCOUNTS,
        Permission.VIEW_SALES,
        Permission.VIEW_PURCHASES,
    ],
    "hr_manager": [
        Permission.VIEW_HR,
        Permission.MANAGE_HR,
        Permission.MANAGE_PAYROLL,
        Permission.VIEW_ATTENDANCE,
        Permission.MANAGE_ATTENDANCE,
    ],
    "warehouse_staff": [
        Permission.VIEW_INVENTORY,
        Permission.ADJUST_STOCK,
        Permission.VIEW_PRODUCTS,
        Permission.RECEIVE_GRN,
    ],
    "delivery_agent": [
        Permission.VIEW_ROUTES,
        Permission.MANAGE_DELIVERY,
        Permission.VIEW_SALES,
    ],
    "viewer": [
        Permission.VIEW_INVENTORY,
        Permission.VIEW_PRODUCTS,
        Permission.VIEW_SALES,
        Permission.VIEW_PURCHASES,
        Permission.VIEW_FINANCE,
        Permission.VIEW_REPORTS,
    ],
}


def require_permission(*permissions: Permission):
    """Dependency factory for route-level permission checks."""

    def dependency(current_user=None):
        if current_user is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)
        user_permissions = set(current_user.permissions or [])
        for perm in permissions:
            if perm.value not in user_permissions:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Permission required: {perm.value}",
                )
        return current_user

    return dependency
