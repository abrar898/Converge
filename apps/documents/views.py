from django.contrib.auth.models import User
from django.db.models import Q
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Document, DocumentAccess, OperationLog
from .serializers import (
    DocumentSerializer,
    DocumentDetailSerializer,
    ShareDocumentSerializer
)
from .permissions import HasDocumentAccess, CanEditDocument, IsDocumentOwner


class DocumentViewSet(viewsets.ModelViewSet):
    serializer_class = DocumentSerializer

    def get_queryset(self):
        """Return documents the user owns or has access to."""
        user = self.request.user
        return Document.objects.filter(
            Q(owner=user) | Q(access_list__user=user)
        ).distinct()

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return DocumentDetailSerializer
        return DocumentSerializer

    def get_permissions(self):
        if self.action in ['update', 'partial_update']:
            permission_classes = [CanEditDocument]
        elif self.action == 'destroy':
            permission_classes = [IsDocumentOwner]
        elif self.action in ['retrieve', 'snapshot', 'ops']:
            permission_classes = [HasDocumentAccess]
        elif self.action == 'share':
            permission_classes = [IsDocumentOwner]
        else:
            permission_classes = []
        return [permission() for permission in permission_classes]

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=['get'])
    def snapshot(self, request, pk=None):
        """Get the current document snapshot."""
        document = self.get_object()
        if document.current_snapshot:
            import base64
            return Response({
                'snapshot': base64.b64encode(document.current_snapshot).decode('utf-8')
            })
        return Response({'snapshot': None})

    @action(detail=True, methods=['get'])
    def ops(self, request, pk=None):
        """Get operations since a sequence number."""
        document = self.get_object()
        since = request.query_params.get('since', 0)
        try:
            since = int(since)
        except ValueError:
            since = 0

        operations = OperationLog.objects.filter(
            document=document,
            op_seq__gt=since
        ).order_by('op_seq')

        import base64
        return Response({
            'operations': [
                {
                    'seq': op.op_seq,
                    'payload': base64.b64encode(op.op_payload).decode('utf-8'),
                    'created_by': op.created_by.username if op.created_by else None,
                    'created_at': op.created_at.isoformat()
                }
                for op in operations
            ]
        })

    @action(detail=True, methods=['post'])
    def share(self, request, pk=None):
        """Share document with another user."""
        document = self.get_object()
        serializer = ShareDocumentSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        username = serializer.validated_data['username']
        permission_level = serializer.validated_data['permission_level']

        user = User.objects.get(username=username)

        if user == document.owner:
            return Response(
                {'error': 'Cannot change owner permissions'},
                status=status.HTTP_400_BAD_REQUEST
            )

        access, created = DocumentAccess.objects.update_or_create(
            document=document,
            user=user,
            defaults={'permission_level': permission_level}
        )

        return Response({
            'message': f'Document shared with {username} as {permission_level}',
            'access': {
                'id': access.id,
                'username': user.username,
                'permission_level': access.permission_level
            }
        }, status=status.HTTP_200_OK if not created else status.HTTP_201_CREATED)

    @action(detail=True, methods=['delete'], url_path='share/(?P<user_id>[^/.]+)')
    def unshare(self, request, pk=None, user_id=None):
        """Remove a user's access to the document."""
        document = self.get_object()

        if not IsDocumentOwner().has_object_permission(request, self, document):
            return Response(
                {'error': 'Only the owner can manage sharing'},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            access = DocumentAccess.objects.get(document=document, user_id=user_id)
            access.delete()
            return Response({'message': 'Access removed'})
        except DocumentAccess.DoesNotExist:
            return Response(
                {'error': 'User does not have access to this document'},
                status=status.HTTP_404_NOT_FOUND
            )
