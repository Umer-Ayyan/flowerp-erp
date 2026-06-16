from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid


class RoleCreate(BaseModel):
    name: str
    description: Optional[str] = None
    permissions: List[str] = []


class RoleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    permissions: Optional[List[str]] = None


class RoleResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: Optional[str]
    is_system: bool
    permissions: List[str]
    created_at: datetime

    class Config:
        from_attributes = True

    @classmethod
    def model_validate(cls, obj, **kwargs):
        data = {
            "id": obj.id,
            "name": obj.name,
            "slug": obj.slug,
            "description": obj.description,
            "is_system": obj.is_system,
            "permissions": [rp.permission for rp in obj.permissions],
            "created_at": obj.created_at,
        }
        return cls(**data)
