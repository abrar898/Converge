from rest_framework import permissions

from .models import DocumentAccess


class IsDocumentOwner(permissions.BasePermission):
    """Permission check for document owner."""

    def has_object_permission(self, request, view, obj):
        return obj.owner == request.user


class HasDocumentAccess(permissions.BasePermission):
    """Permission check for document access (owner, editor, or viewer)."""

    def has_object_permission(self, request, view, obj):
        if obj.owner == request.user:
            return True

        return DocumentAccess.objects.filter(
            document=obj,
            user=request.user
        ).exists()


class CanEditDocument(permissions.BasePermission):
    """Permission check for document editing (owner or editor)."""

    def has_object_permission(self, request, view, obj):
        if obj.owner == request.user:
            return True

        return DocumentAccess.objects.filter(
            document=obj,
            user=request.user,
            permission_level='editor'
        ).exists()


def get_user_permission_level(user, document):
    """Get the permission level for a user on a document."""
    if document.owner == user:
        return 'owner'

    try:
        access = DocumentAccess.objects.get(document=document, user=user)
        return access.permission_level
    except DocumentAccess.DoesNotExist:
        return None
