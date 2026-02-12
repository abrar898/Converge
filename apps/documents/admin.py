from django.contrib import admin

from .models import Document, DocumentAccess, OperationLog


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ['title', 'owner', 'created_at', 'updated_at']
    list_filter = ['created_at', 'updated_at']
    search_fields = ['title', 'owner__username']
    readonly_fields = ['id', 'created_at', 'updated_at']


@admin.register(DocumentAccess)
class DocumentAccessAdmin(admin.ModelAdmin):
    list_display = ['document', 'user', 'permission_level', 'created_at']
    list_filter = ['permission_level', 'created_at']
    search_fields = ['document__title', 'user__username']


@admin.register(OperationLog)
class OperationLogAdmin(admin.ModelAdmin):
    list_display = ['document', 'op_seq', 'created_by', 'created_at']
    list_filter = ['created_at']
    search_fields = ['document__title', 'created_by__username']
