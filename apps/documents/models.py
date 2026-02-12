import uuid
from django.db import models
from django.contrib.auth.models import User


class Document(models.Model):
    """A collaborative document."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=255, default='Untitled Document')
    owner = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='owned_documents'
    )
    current_snapshot = models.BinaryField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return self.title


class DocumentAccess(models.Model):
    """Access control for documents."""
    PERMISSION_CHOICES = [
        ('viewer', 'Viewer'),
        ('editor', 'Editor'),
    ]

    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='access_list'
    )
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='document_access'
    )
    permission_level = models.CharField(
        max_length=10,
        choices=PERMISSION_CHOICES,
        default='viewer'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['document', 'user']
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.document.title} ({self.permission_level})"


class OperationLog(models.Model):
    """Log of Yjs operations for audit and recovery."""
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='operations'
    )
    op_seq = models.PositiveIntegerField()
    op_payload = models.BinaryField()
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name='operations'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['op_seq']
        unique_together = ['document', 'op_seq']

    def __str__(self):
        return f"Op {self.op_seq} on {self.document.title}"
