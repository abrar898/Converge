"""
Yjs sync and awareness protocol handling (server side).

Wire format matches y-protocols: every sync message is
    [MessageType.SYNC, SyncMessageType, varuint(len(payload)), payload]
so the browser's lib0 encoder/decoder and this module agree.

CRDT state is held with pycrdt (the maintained Rust bindings for Yrs).
"""
from enum import IntEnum
from typing import Any, Dict, Optional, Tuple

from pycrdt import Doc


class MessageType(IntEnum):
    SYNC = 0
    AWARENESS = 1


class SyncMessageType(IntEnum):
    SYNC_STEP_1 = 0
    SYNC_STEP_2 = 1
    SYNC_UPDATE = 2


def read_var_uint(data: bytes, offset: int) -> Tuple[int, int]:
    """Read a variable-length unsigned integer from bytes."""
    result = 0
    shift = 0
    while True:
        if offset >= len(data):
            raise ValueError("Unexpected end of data")
        byte = data[offset]
        offset += 1
        result |= (byte & 0x7F) << shift
        if (byte & 0x80) == 0:
            break
        shift += 7
    return result, offset


def write_var_uint(value: int) -> bytes:
    """Write a variable-length unsigned integer to bytes."""
    result = bytearray()
    while value > 0x7F:
        result.append((value & 0x7F) | 0x80)
        value >>= 7
    result.append(value & 0x7F)
    return bytes(result)


def read_var_bytes(data: bytes, offset: int) -> bytes:
    """Read a length-prefixed byte array."""
    length, offset = read_var_uint(data, offset)
    if offset + length > len(data):
        raise ValueError("Truncated payload")
    return bytes(data[offset:offset + length])


def encode_sync(sync_type: int, payload: bytes) -> bytes:
    return bytes([MessageType.SYNC, sync_type]) + write_var_uint(len(payload)) + payload


def decode_sync_payload(message: bytes) -> bytes:
    """Return the payload of a sync message (after type bytes and length)."""
    return read_var_bytes(message, 2)


class YjsProtocolHandler:
    """Keeps one in-memory CRDT document per open document id."""

    def __init__(self):
        self._docs: Dict[str, Doc] = {}

    def get_or_create_doc(self, doc_id: str, initial_state: Optional[bytes] = None) -> Doc:
        if doc_id not in self._docs:
            doc = Doc()
            if initial_state:
                try:
                    doc.apply_update(initial_state)
                except Exception:
                    pass
            self._docs[doc_id] = doc
        return self._docs[doc_id]

    def remove_doc(self, doc_id: str):
        self._docs.pop(doc_id, None)

    def get_state_vector(self, doc_id: str) -> bytes:
        return self.get_or_create_doc(doc_id).get_state()

    def get_state(self, doc_id: str) -> bytes:
        return self.get_or_create_doc(doc_id).get_update()

    def apply_update(self, doc_id: str, update: bytes) -> None:
        self.get_or_create_doc(doc_id).apply_update(update)

    def encode_sync_step1(self, doc_id: str) -> bytes:
        return encode_sync(SyncMessageType.SYNC_STEP_1, self.get_state_vector(doc_id))

    def encode_sync_step2(self, doc_id: str, state_vector: Optional[bytes] = None) -> bytes:
        doc = self.get_or_create_doc(doc_id)
        update = doc.get_update(state_vector) if state_vector else doc.get_update()
        return encode_sync(SyncMessageType.SYNC_STEP_2, update)

    def encode_update(self, update: bytes) -> bytes:
        return encode_sync(SyncMessageType.SYNC_UPDATE, update)

    def process_message(self, doc_id: str, message: bytes) -> Optional[bytes]:
        """Process a protocol message; return a reply if one is needed."""
        if len(message) < 2 or message[0] != MessageType.SYNC:
            return None

        sync_type = message[1]
        payload = decode_sync_payload(message)

        if sync_type == SyncMessageType.SYNC_STEP_1:
            return self.encode_sync_step2(doc_id, payload or None)
        if sync_type in (SyncMessageType.SYNC_STEP_2, SyncMessageType.SYNC_UPDATE):
            if payload:
                self.apply_update(doc_id, payload)
        return None


class PresenceService:
    """Tracks who is connected to each document."""

    def __init__(self):
        self._presence: Dict[str, Dict[int, Dict[str, Any]]] = {}

    def add_user(self, doc_id: str, client_id: int, user_data: Dict[str, Any]):
        self._presence.setdefault(doc_id, {})[client_id] = user_data

    def remove_user(self, doc_id: str, client_id: int):
        users = self._presence.get(doc_id)
        if users and client_id in users:
            del users[client_id]
            if not users:
                del self._presence[doc_id]

    def update_user(self, doc_id: str, client_id: int, user_data: Dict[str, Any]):
        if doc_id in self._presence:
            self._presence[doc_id].setdefault(client_id, {}).update(user_data)

    def get_users(self, doc_id: str) -> Dict[int, Dict[str, Any]]:
        return self._presence.get(doc_id, {})

    def has_users(self, doc_id: str) -> bool:
        return bool(self._presence.get(doc_id))


protocol_handler = YjsProtocolHandler()
presence_service = PresenceService()
