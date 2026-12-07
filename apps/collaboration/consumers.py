"""
WebSocket consumer for real-time document collaboration.
"""
import json
import logging
from typing import Optional
from uuid import UUID
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth.models import User
from django.utils import timezone

from apps.documents.models import Document, DocumentAccess, OperationLog
from apps.documents.permissions import get_user_permission_level
from .protocol import (
    MessageType,
    SyncMessageType,
    decode_sync_payload,
    presence_service,
    protocol_handler,
)

# Persist the CRDT snapshot after this many edits (and on disconnect).
SNAPSHOT_EVERY = 25

logger = logging.getLogger(__name__)


class DocumentCollaborationConsumer(AsyncWebsocketConsumer):
    """WebSocket consumer for collaborative document editing."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.document_id: Optional[str] = None
        self.document: Optional[Document] = None
        self.user: Optional[User] = None
        self.room_group_name: Optional[str] = None
        self.client_id: int = 0
        self.permission_level: Optional[str] = None

    async def connect(self):
        """Handle WebSocket connection."""
        self.user = self.scope.get('user')

        if not self.user or not self.user.is_authenticated:
            await self.close(code=4001)
            return

        self.document_id = self.scope['url_route']['kwargs']['document_id']

        try:
            UUID(self.document_id)
        except ValueError:
            await self.close(code=4002)
            return

        self.document = await self.get_document()
        if not self.document:
            await self.close(code=4004)
            return

        self.permission_level = await self.get_permission_level()
        if not self.permission_level:
            await self.close(code=4003)
            return

        self.room_group_name = f'doc_{self.document_id}'
        self.client_id = id(self)

        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )

        await self.accept()

        initial_state = await self.get_document_snapshot()
        protocol_handler.get_or_create_doc(self.document_id, initial_state)

        presence_service.add_user(self.document_id, self.client_id, {
            'user': {
                'id': self.user.id,
                'name': self.user.username,
                'color': self._generate_user_color(self.user.id)
            }
        })

        sync_message = protocol_handler.encode_sync_step1(self.document_id)
        await self.send(bytes_data=sync_message)

        await self.broadcast_presence()

    async def disconnect(self, close_code):
        """Handle WebSocket disconnection."""
        if self.room_group_name:
            await self.channel_layer.group_discard(
                self.room_group_name,
                self.channel_name
            )

        if self.document_id and self.room_group_name:
            presence_service.remove_user(self.document_id, self.client_id)
            await self.save_snapshot()
            if presence_service.has_users(self.document_id):
                await self.broadcast_presence()
            else:
                # Last person left: the snapshot is saved, free the memory.
                protocol_handler.remove_doc(self.document_id)

    async def receive(self, text_data=None, bytes_data=None):
        """Handle incoming WebSocket messages."""
        if bytes_data:
            await self.handle_binary_message(bytes_data)
        elif text_data:
            await self.handle_text_message(text_data)

    async def handle_binary_message(self, data: bytes):
        """Handle binary Yjs protocol messages."""
        if len(data) < 1:
            return

        msg_type = data[0]

        if msg_type == MessageType.SYNC:
            if len(data) < 2:
                return
            sync_type = data[1]
            is_edit = sync_type in (SyncMessageType.SYNC_STEP_2, SyncMessageType.SYNC_UPDATE)
            if is_edit and self.permission_level not in ('owner', 'editor'):
                logger.warning("User %s tried to edit without permission", self.user.username)
                return

            try:
                response = protocol_handler.process_message(self.document_id, data)
            except Exception:
                logger.exception("Bad sync message from %s", self.user.username)
                return

            if response:
                await self.send(bytes_data=response)

            if is_edit:
                payload = decode_sync_payload(data)
                if payload:
                    await self.channel_layer.group_send(
                        self.room_group_name,
                        {
                            'type': 'sync_update',
                            'data': bytes(protocol_handler.encode_update(payload)).hex(),
                            'sender_channel_name': self.channel_name
                        }
                    )
                    seq = await self.save_operation(payload)
                    if seq and seq % SNAPSHOT_EVERY == 0:
                        await self.save_snapshot()

        elif msg_type == MessageType.AWARENESS:
            await self.handle_awareness_message(data)

    async def handle_text_message(self, data: str):
        """Handle text messages (e.g., awareness updates)."""
        try:
            message = json.loads(data)
            msg_type = message.get('type')

            if msg_type == 'awareness':
                awareness_state = message.get('state', {})
                presence_service.update_user(
                    self.document_id,
                    self.client_id,
                    awareness_state
                )
                await self.broadcast_presence()

            elif msg_type == 'cursor':
                cursor_data = message.get('cursor')
                if cursor_data:
                    presence_service.update_user(
                        self.document_id,
                        self.client_id,
                        {'cursor': cursor_data}
                    )
                    await self.channel_layer.group_send(
                        self.room_group_name,
                        {
                            'type': 'cursor_update',
                            'client_id': self.client_id,
                            'user_id': self.user.id,
                            'username': self.user.username,
                            'cursor': cursor_data,
                            'sender_channel_name': self.channel_name
                        }
                    )

        except json.JSONDecodeError:
            logger.error(f"Invalid JSON message: {data}")

    async def handle_awareness_message(self, data: bytes):
        """Handle awareness protocol messages."""
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'awareness_update',
                'data': bytes(data).hex(),
                'sender_channel_name': self.channel_name
            }
        )

    async def sync_update(self, event):
        """Broadcast sync update to client."""
        if event['sender_channel_name'] != self.channel_name:
            await self.send(bytes_data=bytes.fromhex(event['data']))

    async def awareness_update(self, event):
        """Broadcast awareness update to client."""
        if event['sender_channel_name'] != self.channel_name:
            await self.send(bytes_data=bytes.fromhex(event['data']))

    async def cursor_update(self, event):
        """Broadcast cursor update to client."""
        if event['sender_channel_name'] != self.channel_name:
            await self.send(text_data=json.dumps({
                'type': 'cursor',
                'clientId': event['client_id'],
                'userId': event['user_id'],
                'username': event['username'],
                'cursor': event['cursor']
            }))

    async def presence_update(self, event):
        """Broadcast presence update to client."""
        await self.send(text_data=json.dumps({
            'type': 'presence',
            'users': event['users']
        }))

    async def broadcast_presence(self):
        """Broadcast current presence to all clients."""
        users = presence_service.get_users(self.document_id)
        user_list = []
        for client_id, data in users.items():
            user_info = data.get('user', {})
            user_list.append({
                'clientId': client_id,
                'id': user_info.get('id'),
                'name': user_info.get('name'),
                'color': user_info.get('color')
            })

        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'presence_update',
                'users': user_list
            }
        )

    @database_sync_to_async
    def get_document(self) -> Optional[Document]:
        """Fetch document from database."""
        try:
            return Document.objects.get(id=self.document_id)
        except Document.DoesNotExist:
            return None

    @database_sync_to_async
    def get_permission_level(self) -> Optional[str]:
        """Get user's permission level for the document."""
        return get_user_permission_level(self.user, self.document)

    @database_sync_to_async
    def get_document_snapshot(self) -> Optional[bytes]:
        """Get the current document snapshot."""
        if self.document and self.document.current_snapshot:
            return bytes(self.document.current_snapshot)
        return None

    @database_sync_to_async
    def save_snapshot(self):
        """Save the current document state as a snapshot."""
        if self.document_id:
            try:
                state = protocol_handler.get_state(self.document_id)
                Document.objects.filter(id=self.document_id).update(
                    current_snapshot=state
                )
            except Exception as e:
                logger.error(f"Error saving snapshot: {e}")

    @database_sync_to_async
    def save_operation(self, payload: bytes):
        """Save an operation to the operation log."""
        try:
            last_op = OperationLog.objects.filter(
                document_id=self.document_id
            ).order_by('-op_seq').first()

            next_seq = (last_op.op_seq + 1) if last_op else 1

            OperationLog.objects.create(
                document_id=self.document_id,
                op_seq=next_seq,
                op_payload=payload,
                created_by=self.user
            )
            Document.objects.filter(id=self.document_id).update(updated_at=timezone.now())
            return next_seq
        except Exception as e:
            logger.error(f"Error saving operation: {e}")
            return None

    def _generate_user_color(self, user_id: int) -> str:
        """Generate a consistent color for a user."""
        colors = [
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
            '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
            '#BB8FCE', '#85C1E9', '#F8B500', '#00CED1'
        ]
        return colors[user_id % len(colors)]
