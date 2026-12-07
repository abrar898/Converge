import json
from django.test import TestCase, TransactionTestCase
from django.contrib.auth.models import User
from channels.testing import WebsocketCommunicator
from channels.db import database_sync_to_async

from apps.documents.models import Document, DocumentAccess
from config.asgi import application


class WebSocketAuthTests(TestCase):
    """Test WebSocket authentication and authorization."""

    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            password='testpass123'
        )
        self.editor = User.objects.create_user(
            username='editor',
            password='testpass123'
        )
        self.unauthorized = User.objects.create_user(
            username='unauthorized',
            password='testpass123'
        )
        self.document = Document.objects.create(
            title='Test Document',
            owner=self.owner
        )
        DocumentAccess.objects.create(
            document=self.document,
            user=self.editor,
            permission_level='editor'
        )


class YjsProtocolTests(TestCase):
    """Test Yjs protocol handling."""

    def test_message_type_constants(self):
        from apps.collaboration.protocol import MessageType, SyncMessageType

        self.assertEqual(MessageType.SYNC, 0)
        self.assertEqual(MessageType.AWARENESS, 1)
        self.assertEqual(SyncMessageType.SYNC_STEP_1, 0)
        self.assertEqual(SyncMessageType.SYNC_STEP_2, 1)
        self.assertEqual(SyncMessageType.SYNC_UPDATE, 2)

    def test_var_uint_encoding(self):
        from apps.collaboration.protocol import write_var_uint, read_var_uint

        test_values = [0, 1, 127, 128, 255, 16383, 16384, 2097151]

        for value in test_values:
            encoded = write_var_uint(value)
            decoded, _ = read_var_uint(encoded, 0)
            self.assertEqual(decoded, value)

    def test_protocol_handler_create_doc(self):
        from apps.collaboration.protocol import YjsProtocolHandler

        handler = YjsProtocolHandler()
        doc = handler.get_or_create_doc('test-doc-1')
        self.assertIsNotNone(doc)

        same_doc = handler.get_or_create_doc('test-doc-1')
        self.assertEqual(doc, same_doc)

    def test_protocol_handler_state_vector(self):
        from apps.collaboration.protocol import YjsProtocolHandler

        handler = YjsProtocolHandler()
        handler.get_or_create_doc('test-doc-2')

        state_vector = handler.get_state_vector('test-doc-2')
        self.assertIsInstance(state_vector, bytes)

    def test_presence_service(self):
        from apps.collaboration.protocol import PresenceService

        service = PresenceService()

        service.add_user('doc1', 1, {'user': {'id': 1, 'name': 'User1'}})
        service.add_user('doc1', 2, {'user': {'id': 2, 'name': 'User2'}})

        users = service.get_users('doc1')
        self.assertEqual(len(users), 2)
        self.assertIn(1, users)
        self.assertIn(2, users)

        service.remove_user('doc1', 1)
        users = service.get_users('doc1')
        self.assertEqual(len(users), 1)
        self.assertNotIn(1, users)


class PermissionTests(TestCase):
    """Test document permission functions."""

    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            password='testpass123'
        )
        self.editor = User.objects.create_user(
            username='editor',
            password='testpass123'
        )
        self.viewer = User.objects.create_user(
            username='viewer',
            password='testpass123'
        )
        self.stranger = User.objects.create_user(
            username='stranger',
            password='testpass123'
        )
        self.document = Document.objects.create(
            title='Test Document',
            owner=self.owner
        )
        DocumentAccess.objects.create(
            document=self.document,
            user=self.editor,
            permission_level='editor'
        )
        DocumentAccess.objects.create(
            document=self.document,
            user=self.viewer,
            permission_level='viewer'
        )

    def test_get_permission_level(self):
        from apps.documents.permissions import get_user_permission_level

        self.assertEqual(
            get_user_permission_level(self.owner, self.document),
            'owner'
        )
        self.assertEqual(
            get_user_permission_level(self.editor, self.document),
            'editor'
        )
        self.assertEqual(
            get_user_permission_level(self.viewer, self.document),
            'viewer'
        )
        self.assertIsNone(
            get_user_permission_level(self.stranger, self.document)
        )


class RealtimeSyncTests(TransactionTestCase):
    """Two clients editing the same document over WebSockets."""

    def setUp(self):
        from apps.collaboration.protocol import protocol_handler, presence_service
        protocol_handler._docs.clear()
        presence_service._presence.clear()
        self.owner = User.objects.create_user(username='owner', password='x')
        self.editor = User.objects.create_user(username='editor', password='x')
        self.viewer = User.objects.create_user(username='viewer', password='x')
        self.document = Document.objects.create(title='Doc', owner=self.owner)
        DocumentAccess.objects.create(document=self.document, user=self.editor, permission_level='editor')
        DocumentAccess.objects.create(document=self.document, user=self.viewer, permission_level='viewer')

    def _client(self, user):
        from apps.collaboration.consumers import DocumentCollaborationConsumer
        comm = WebsocketCommunicator(
            DocumentCollaborationConsumer.as_asgi(), f'/ws/docs/{self.document.id}/'
        )
        comm.scope['user'] = user
        comm.scope['url_route'] = {'kwargs': {'document_id': str(self.document.id)}}
        return comm

    async def _next_binary(self, comm):
        while True:
            msg = await comm.receive_output(timeout=2)
            if msg.get('bytes'):
                return msg['bytes']

    async def test_edit_reaches_other_client_and_persists(self):
        from pycrdt import Doc, Text
        from apps.collaboration.protocol import SyncMessageType, decode_sync_payload, encode_sync

        a, b = self._client(self.owner), self._client(self.editor)
        self.assertTrue((await a.connect())[0])
        self.assertTrue((await b.connect())[0])
        step1 = await self._next_binary(a)
        self.assertEqual(step1[1], SyncMessageType.SYNC_STEP_1)
        await self._next_binary(b)

        doc = Doc()
        doc['default'] = text = Text()
        updates = []
        doc.observe(lambda e: updates.append(e.update))
        text += 'hello world'
        await a.send_to(bytes_data=encode_sync(SyncMessageType.SYNC_UPDATE, updates[-1]))

        received = await self._next_binary(b)
        self.assertEqual(received[1], SyncMessageType.SYNC_UPDATE)
        other = Doc()
        other['default'] = other_text = Text()
        other.apply_update(decode_sync_payload(received))
        self.assertEqual(str(other_text), 'hello world')

        await a.disconnect()
        await b.disconnect()
        snapshot = await database_sync_to_async(
            lambda: bytes(Document.objects.get(id=self.document.id).current_snapshot)
        )()
        restored = Doc()
        restored['default'] = restored_text = Text()
        restored.apply_update(snapshot)
        self.assertEqual(str(restored_text), 'hello world')

    async def test_viewer_cannot_edit(self):
        from pycrdt import Doc, Text
        from apps.collaboration.protocol import SyncMessageType, encode_sync, protocol_handler

        v = self._client(self.viewer)
        self.assertTrue((await v.connect())[0])
        doc = Doc()
        doc['default'] = text = Text()
        updates = []
        doc.observe(lambda e: updates.append(e.update))
        text += 'nope'
        await v.send_to(bytes_data=encode_sync(SyncMessageType.SYNC_UPDATE, updates[-1]))
        await v.receive_nothing(timeout=0.3) or True
        server_doc = protocol_handler.get_or_create_doc(str(self.document.id))
        server_doc['default'] = server_text = Text()
        self.assertEqual(str(server_text), '')
        await v.disconnect()
