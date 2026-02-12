from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Document, DocumentAccess


class DocumentSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source='owner.username', read_only=True)
    permission_level = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = [
            'id', 'title', 'owner', 'owner_username',
            'permission_level', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']

    def get_permission_level(self, obj):
        request = self.context.get('request')
        if request and request.user:
            if obj.owner == request.user:
                return 'owner'
            try:
                access = DocumentAccess.objects.get(document=obj, user=request.user)
                return access.permission_level
            except DocumentAccess.DoesNotExist:
                pass
        return None


class DocumentDetailSerializer(DocumentSerializer):
    collaborators = serializers.SerializerMethodField()

    class Meta(DocumentSerializer.Meta):
        fields = DocumentSerializer.Meta.fields + ['collaborators']

    def get_collaborators(self, obj):
        access_list = DocumentAccess.objects.filter(document=obj).select_related('user')
        return [
            {
                'id': access.user.id,
                'username': access.user.username,
                'permission_level': access.permission_level
            }
            for access in access_list
        ]


class DocumentAccessSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = DocumentAccess
        fields = ['id', 'user', 'username', 'permission_level', 'created_at']
        read_only_fields = ['id', 'created_at']


class ShareDocumentSerializer(serializers.Serializer):
    username = serializers.CharField()
    permission_level = serializers.ChoiceField(choices=['viewer', 'editor'])

    def validate_username(self, value):
        try:
            User.objects.get(username=value)
        except User.DoesNotExist:
            raise serializers.ValidationError("User not found")
        return value
