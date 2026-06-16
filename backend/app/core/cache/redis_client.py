import json
from typing import Any, Optional
import redis.asyncio as aioredis

from app.core.config import settings


class RedisClient:
    def __init__(self):
        self._client: Optional[aioredis.Redis] = None

    async def connect(self):
        self._client = aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
        )

    async def disconnect(self):
        if self._client:
            await self._client.close()

    async def get(self, key: str) -> Optional[Any]:
        value = await self._client.get(key)
        if value:
            return json.loads(value)
        return None

    async def set(self, key: str, value: Any, ttl: int = None) -> None:
        serialized = json.dumps(value, default=str)
        if ttl:
            await self._client.setex(key, ttl, serialized)
        else:
            await self._client.set(key, serialized)

    async def delete(self, key: str) -> None:
        await self._client.delete(key)

    async def delete_pattern(self, pattern: str) -> None:
        keys = await self._client.keys(pattern)
        if keys:
            await self._client.delete(*keys)

    async def exists(self, key: str) -> bool:
        return bool(await self._client.exists(key))

    async def increment(self, key: str) -> int:
        return await self._client.incr(key)

    async def expire(self, key: str, ttl: int) -> None:
        await self._client.expire(key, ttl)

    @property
    def client(self) -> aioredis.Redis:
        return self._client


cache = RedisClient()


async def get_cache() -> RedisClient:
    return cache
