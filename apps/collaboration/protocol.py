"""
Yjs sync and awareness protocol handling.

Message types:
- 0: Sync (0=step1, 1=step2, 2=update)
- 1: Awareness
"""
import struct
from enum import IntEnum
from typing import Optional, Dict, Any
import y_py as Y


class MessageType(IntEnum):
    SYNC = 0
    AWARENESS = 1


class SyncMessageType(IntEnum):
    SYNC_STEP_1 = 0
    SYNC_STEP_2 = 1
    SYNC_UPDATE = 2


def read_var_uint(data: bytes, offset: int) -> tuple[int, int]:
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
    return bytes(result) if result else b'\x00'


class YjsProtocolHandler:
    """Handles Yjs sync and awareness protocol messages."""

    def __init__(self):
        self._docs: Dict[str, Y.YDoc] = {}

    def get_or_create_doc(self, doc_id: str, initial_state: Optional[bytes] = None) -> Y.YDoc:
        """Get or create a Y.Doc for the given document ID."""
        if doc_id not in self._docs:
            doc = Y.YDoc()
            if initial_state:
                try:
                    Y.apply_update(doc, initial_state)
                except Exception:
                    pass
            self._docs[doc_id] = doc
        return self._docs[doc_id]

    def remove_doc(self, doc_id: str):
        """Remove a document from the handler."""
        if doc_id in self._docs:
            del self._docs[doc_id]

    def get_state_vector(self, doc_id: str) -> bytes:
        """Get the state vector for a document."""
        doc = self.get_or_create_doc(doc_id)
        return Y.encode_state_vector(doc)

    def get_state(self, doc_id: str) -> bytes:
        """Get the full state for a document."""
        doc = self.get_or_create_doc(doc_id)
        return Y.encode_state_as_update(doc)

    def apply_update(self, doc_id: str, update: bytes) -> bytes:
        """Apply an update to a document and return the new state."""
        doc = self.get_or_create_doc(doc_id)
        Y.apply_update(doc, update)
        return Y.encode_state_as_update(doc)

    def encode_sync_step1(self, doc_id: str) -> bytes:
        """Encode a sync step 1 message (state vector request)."""
        state_vector = self.get_state_vector(doc_id)
        return bytes([MessageType.SYNC, SyncMessageType.SYNC_STEP_1]) + state_vector

    def encode_sync_step2(self, doc_id: str, state_vector: Optional[bytes] = None) -> bytes:
        """Encode a sync step 2 message (state diff)."""
        doc = self.get_or_create_doc(doc_id)
        if state_vector:
            update = Y.encode_state_as_update(doc, state_vector)
        else:
            update = Y.encode_state_as_update(doc)
        return bytes([MessageType.SYNC, SyncMessageType.SYNC_STEP_2]) + update

    def encode_update(self, update: bytes) -> bytes:
        """Encode an update message."""
        return bytes([MessageType.SYNC, SyncMessageType.SYNC_UPDATE]) + update

    def process_message(self, doc_id: str, message: bytes) -> Optional[bytes]:
        """
        Process a Yjs protocol message and return a response if needed.
        Returns None if no response is needed.
        """
        if len(message) < 2:
            return None

        msg_type = message[0]

        if msg_type == MessageType.SYNC:
            return self._process_sync_message(doc_id, message)
        elif msg_type == MessageType.AWARENESS:
            return None

        return None

    def _process_sync_message(self, doc_id: str, message: bytes) -> Optional[bytes]:
        """Process a sync message."""
        if len(message) < 2:
            return None

        sync_type = message[1]
        payload = message[2:]

        if sync_type == SyncMessageType.SYNC_STEP_1:
            return self.encode_sync_step2(doc_id, payload if payload else None)

        elif sync_type == SyncMessageType.SYNC_STEP_2:
            if payload:
                self.apply_update(doc_id, payload)
            return None

        elif sync_type == SyncMessageType.SYNC_UPDATE:
            if payload:
                self.apply_update(doc_id, payload)
            return None

        return None


class PresenceService:
    """Manages user presence and cursor positions."""

    def __init__(self):
        self._presence: Dict[str, Dict[int, Dict[str, Any]]] = {}

    def add_user(self, doc_id: str, client_id: int, user_data: Dict[str, Any]):
        """Add a user to the presence list."""
        if doc_id not in self._presence:
            self._presence[doc_id] = {}
        self._presence[doc_id][client_id] = user_data

    def remove_user(self, doc_id: str, client_id: int):
        """Remove a user from the presence list."""
        if doc_id in self._presence and client_id in self._presence[doc_id]:
            del self._presence[doc_id][client_id]
            if not self._presence[doc_id]:
                del self._presence[doc_id]

    def update_user(self, doc_id: str, client_id: int, user_data: Dict[str, Any]):
        """Update a user's presence data."""
        if doc_id in self._presence:
            if client_id in self._presence[doc_id]:
                self._presence[doc_id][client_id].update(user_data)
            else:
                self._presence[doc_id][client_id] = user_data

    def get_users(self, doc_id: str) -> Dict[int, Dict[str, Any]]:
        """Get all users present in a document."""
        return self._presence.get(doc_id, {})

    def encode_awareness_update(self, doc_id: str, client_id: int, user_data: Dict[str, Any]) -> bytes:
        """Encode an awareness update message."""
        import json
        data = json.dumps({
            'clientId': client_id,
            'state': user_data
        }).encode('utf-8')
        return bytes([MessageType.AWARENESS]) + write_var_uint(len(data)) + data

    def encode_full_awareness(self, doc_id: str) -> bytes:
        """Encode full awareness state for all users."""
        import json
        users = self.get_users(doc_id)
        states = [{'clientId': cid, 'state': data} for cid, data in users.items()]
        data = json.dumps(states).encode('utf-8')
        return bytes([MessageType.AWARENESS]) + write_var_uint(len(data)) + data


protocol_handler = YjsProtocolHandler()
presence_service = PresenceService()
