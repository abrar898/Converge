from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APITestCase, APIClient
from rest_framework import status

from .models import Document, DocumentAccess, OperationLog


class DocumentModelTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            password='testpass123'
        )

    def test_create_document(self):
        doc = Document.objects.create(
            title='Test Document',
            owner=self.user
        )
        self.assertEqual(doc.title, 'Test Document')
        self.assertEqual(doc.owner, self.user)
        self.assertIsNotNone(doc.id)

    def test_document_default_title(self):
        doc = Document.objects.create(owner=self.user)
        self.assertEqual(doc.title, 'Untitled Document')


class DocumentAccessModelTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            password='testpass123'
        )
        self.editor = User.objects.create_user(
            username='editor',
            password='testpass123'
        )
        self.document = Document.objects.create(
            title='Shared Doc',
            owner=self.owner
        )

    def test_create_access(self):
        access = DocumentAccess.objects.create(
            document=self.document,
            user=self.editor,
            permission_level='editor'
        )
        self.assertEqual(access.permission_level, 'editor')

    def test_unique_access_per_user(self):
        DocumentAccess.objects.create(
            document=self.document,
            user=self.editor,
            permission_level='editor'
        )
        with self.assertRaises(Exception):
            DocumentAccess.objects.create(
                document=self.document,
                user=self.editor,
                permission_level='viewer'
            )


class DocumentAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            password='testpass123'
        )
        self.other_user = User.objects.create_user(
            username='otheruser',
            password='testpass123'
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_create_document(self):
        response = self.client.post('/api/documents/', {
            'title': 'New Document'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'New Document')
        self.assertEqual(response.data['owner'], self.user.id)

    def test_list_documents(self):
        Document.objects.create(title='Doc 1', owner=self.user)
        Document.objects.create(title='Doc 2', owner=self.user)

        response = self.client.get('/api/documents/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)

    def test_list_only_accessible_documents(self):
        Document.objects.create(title='My Doc', owner=self.user)
        Document.objects.create(title='Other Doc', owner=self.other_user)

        response = self.client.get('/api/documents/')
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['title'], 'My Doc')

    def test_retrieve_document(self):
        doc = Document.objects.create(title='Test Doc', owner=self.user)

        response = self.client.get(f'/api/documents/{doc.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['title'], 'Test Doc')

    def test_update_document(self):
        doc = Document.objects.create(title='Original Title', owner=self.user)

        response = self.client.patch(f'/api/documents/{doc.id}/', {
            'title': 'Updated Title'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['title'], 'Updated Title')

    def test_delete_document(self):
        doc = Document.objects.create(title='To Delete', owner=self.user)

        response = self.client.delete(f'/api/documents/{doc.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Document.objects.filter(id=doc.id).exists())

    def test_cannot_delete_others_document(self):
        doc = Document.objects.create(title='Not Mine', owner=self.other_user)

        response = self.client.delete(f'/api/documents/{doc.id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class ShareAPITests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            password='testpass123'
        )
        self.collaborator = User.objects.create_user(
            username='collaborator',
            password='testpass123'
        )
        self.document = Document.objects.create(
            title='Shared Document',
            owner=self.owner
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.owner)

    def test_share_document(self):
        response = self.client.post(f'/api/documents/{self.document.id}/share/', {
            'username': 'collaborator',
            'permission_level': 'editor'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        access = DocumentAccess.objects.get(
            document=self.document,
            user=self.collaborator
        )
        self.assertEqual(access.permission_level, 'editor')

    def test_share_with_nonexistent_user(self):
        response = self.client.post(f'/api/documents/{self.document.id}/share/', {
            'username': 'nobody',
            'permission_level': 'viewer'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_collaborator_can_access_shared_document(self):
        DocumentAccess.objects.create(
            document=self.document,
            user=self.collaborator,
            permission_level='viewer'
        )

        self.client.force_authenticate(user=self.collaborator)
        response = self.client.get(f'/api/documents/{self.document.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_editor_can_update_document(self):
        DocumentAccess.objects.create(
            document=self.document,
            user=self.collaborator,
            permission_level='editor'
        )

        self.client.force_authenticate(user=self.collaborator)
        response = self.client.patch(f'/api/documents/{self.document.id}/', {
            'title': 'Edited by Collaborator'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_viewer_cannot_update_document(self):
        DocumentAccess.objects.create(
            document=self.document,
            user=self.collaborator,
            permission_level='viewer'
        )

        self.client.force_authenticate(user=self.collaborator)
        response = self.client.patch(f'/api/documents/{self.document.id}/', {
            'title': 'Should Fail'
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
