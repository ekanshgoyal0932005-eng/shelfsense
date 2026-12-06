import json
import os
import threading
from copy import deepcopy
from pathlib import Path
from typing import Any, Optional
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from app.config import get_settings


def _matches_filter(doc: dict[str, Any], filt: Optional[dict[str, Any]]) -> bool:
    if not filt:
        return True
    for key, expected in filt.items():
        val = doc.get(key)
        if isinstance(expected, dict):
            for op, operand in expected.items():
                if op == "$in":
                    if val not in operand:
                        return False
                elif op == "$ne":
                    if val == operand:
                        return False
                elif op == "$gte":
                    if val is None or val < operand:
                        return False
                elif op == "$lte":
                    if val is None or val > operand:
                        return False
        else:
            if val != expected:
                return False
    return True


def _apply_update(doc: dict[str, Any], update: dict[str, Any]) -> None:
    if "$set" in update:
        for k, v in update["$set"].items():
            doc[k] = deepcopy(v)
    if "$inc" in update:
        for k, v in update["$inc"].items():
            doc[k] = (doc.get(k) or 0) + v


class LocalCollection:
    """Thread-safe JSON-backed collection mimicking core PyMongo operations."""

    def __init__(self, store: "LocalJsonDatabase", name: str) -> None:
        self._store = store
        self._name = name

    def find(self, filt: Optional[dict[str, Any]] = None) -> list[dict[str, Any]]:
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            return [deepcopy(r) for r in rows if _matches_filter(r, filt)]

    def find_one(self, filt: Optional[dict[str, Any]] = None) -> Optional[dict[str, Any]]:
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            for r in rows:
                if _matches_filter(r, filt):
                    return deepcopy(r)
            return None

    def insert_one(self, doc: dict[str, Any]) -> None:
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            rows.append(deepcopy(doc))
            self._store.persist()

    def insert_many(self, docs: list[dict[str, Any]]) -> None:
        if not docs:
            return
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            rows.extend(deepcopy(d) for d in docs)
            self._store.persist()

    def update_one(self, filt: dict[str, Any], update: dict[str, Any]) -> int:
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            for r in rows:
                if _matches_filter(r, filt):
                    _apply_update(r, update)
                    self._store.persist()
                    return 1
            return 0

    def update_many(self, filt: dict[str, Any], update: dict[str, Any]) -> int:
        count = 0
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            for r in rows:
                if _matches_filter(r, filt):
                    _apply_update(r, update)
                    count += 1
            if count:
                self._store.persist()
        return count

    def delete_one(self, filt: dict[str, Any]) -> int:
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            for idx, r in enumerate(rows):
                if _matches_filter(r, filt):
                    rows.pop(idx)
                    self._store.persist()
                    return 1
            return 0

    def delete_many(self, filt: Optional[dict[str, Any]] = None) -> int:
        with self._store.lock:
            rows = self._store.data.setdefault(self._name, [])
            kept = [r for r in rows if not _matches_filter(r, filt)]
            deleted = len(rows) - len(kept)
            self._store.data[self._name] = kept
            if deleted:
                self._store.persist()
            return deleted

    def count_documents(self, filt: Optional[dict[str, Any]] = None) -> int:
        return len(self.find(filt))


class LocalJsonDatabase:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        self.data: dict[str, list[dict[str, Any]]] = {}
        if self.path.exists():
            try:
                self.data = json.loads(self.path.read_text(encoding="utf-8"))
            except Exception:
                self.data = {}

    def persist(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data, indent=2), encoding="utf-8")
        os.replace(tmp, self.path)

    def collection(self, name: str) -> LocalCollection:
        return LocalCollection(self, name)


class MongoCollectionAdapter:
    """Thin adapter around PyMongo Collection stripping internal _id."""

    def __init__(self, col: Any) -> None:
        self._col = col

    def find(self, filt: Optional[dict[str, Any]] = None) -> list[dict[str, Any]]:
        return list(self._col.find(filt or {}, {"_id": 0}))

    def find_one(self, filt: Optional[dict[str, Any]] = None) -> Optional[dict[str, Any]]:
        return self._col.find_one(filt or {}, {"_id": 0})

    def insert_one(self, doc: dict[str, Any]) -> None:
        self._col.insert_one(deepcopy(doc))

    def insert_many(self, docs: list[dict[str, Any]]) -> None:
        if docs:
            self._col.insert_many([deepcopy(d) for d in docs])

    def update_one(self, filt: dict[str, Any], update: dict[str, Any]) -> int:
        res = self._col.update_one(filt, update)
        return res.modified_count

    def update_many(self, filt: dict[str, Any], update: dict[str, Any]) -> int:
        res = self._col.update_many(filt, update)
        return res.modified_count

    def delete_one(self, filt: dict[str, Any]) -> int:
        res = self._col.delete_one(filt)
        return res.deleted_count

    def delete_many(self, filt: Optional[dict[str, Any]] = None) -> int:
        res = self._col.delete_many(filt or {})
        return res.deleted_count

    def count_documents(self, filt: Optional[dict[str, Any]] = None) -> int:
        return self._col.count_documents(filt or {})


class DatabaseManager:
    def __init__(self) -> None:
        self.backend_type = "uninitialized"
        self._mongo_client: Optional[MongoClient] = None
        self._mongo_db: Any = None
        self._local_db: Optional[LocalJsonDatabase] = None

    def connect(self) -> None:
        settings = get_settings()
        try:
            client = MongoClient(settings.mongodb_url, serverSelectionTimeoutMS=1200)
            client.admin.command("ping")
            self._mongo_client = client
            self._mongo_db = client[settings.mongodb_db]
            self.backend_type = "mongodb"
        except PyMongoError:
            fallback_path = Path(__file__).resolve().parent.parent / "data" / "local_store.json"
            self._local_db = LocalJsonDatabase(fallback_path)
            self.backend_type = "local_json_fallback"

    def collection(self, name: str) -> Any:
        if self.backend_type == "uninitialized":
            self.connect()
        if self.backend_type == "mongodb" and self._mongo_db is not None:
            return MongoCollectionAdapter(self._mongo_db[name])
        assert self._local_db is not None
        return self._local_db.collection(name)


db = DatabaseManager()
