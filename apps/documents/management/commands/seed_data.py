"""
Management command to seed the database with sample data.
"""
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from apps.documents.models import Document, DocumentAccess

from .seed_content import content_for


class Command(BaseCommand):
    help = 'Seeds the database with sample users and documents'

    def handle(self, *args, **options):
        self.stdout.write('Seeding database...')

        # Create users
        users_data = [
            {'username': 'alice', 'email': 'alice@example.com', 'password': 'password123'},
            {'username': 'bob', 'email': 'bob@example.com', 'password': 'password123'},
            {'username': 'charlie', 'email': 'charlie@example.com', 'password': 'password123'},
            {'username': 'diana', 'email': 'diana@example.com', 'password': 'password123'},
            {'username': 'demo', 'email': 'demo@example.com', 'password': 'demo'},
        ]

        users = {}
        for data in users_data:
            user, created = User.objects.get_or_create(
                username=data['username'],
                defaults={'email': data['email']}
            )
            if created:
                user.set_password(data['password'])
                user.save()
                self.stdout.write(f'  Created user: {user.username}')
            else:
                self.stdout.write(f'  User exists: {user.username}')
            users[data['username']] = user

        # Create documents
        documents_data = [
            {
                'title': 'Project Roadmap 2024',
                'owner': 'alice',
                'share_with': [('bob', 'editor'), ('charlie', 'viewer'), ('demo', 'editor')],
            },
            {
                'title': 'Meeting Notes - Q4 Planning',
                'owner': 'alice',
                'share_with': [('bob', 'editor')],
            },
            {
                'title': 'API Documentation',
                'owner': 'bob',
                'share_with': [('alice', 'editor'), ('charlie', 'editor'), ('diana', 'viewer'), ('demo', 'viewer')],
            },
            {
                'title': 'Design System Guidelines',
                'owner': 'charlie',
                'share_with': [('alice', 'viewer'), ('bob', 'viewer')],
            },
            {
                'title': 'Team Retrospective',
                'owner': 'diana',
                'share_with': [('alice', 'editor'), ('bob', 'editor'), ('charlie', 'editor')],
            },
            {
                'title': 'Product Requirements Document',
                'owner': 'alice',
                'share_with': [],
            },
            {
                'title': 'Technical Architecture Overview',
                'owner': 'bob',
                'share_with': [('alice', 'editor')],
            },
            {
                'title': 'User Research Findings',
                'owner': 'charlie',
                'share_with': [('diana', 'editor')],
            },
            {
                'title': 'Sprint Planning Notes',
                'owner': 'demo',
                'share_with': [('alice', 'editor'), ('bob', 'viewer')],
            },
            {
                'title': 'Welcome to Converge!',
                'owner': 'demo',
                'share_with': [],
            },
        ]

        for doc_data in documents_data:
            owner = users[doc_data['owner']]
            doc, created = Document.objects.get_or_create(
                title=doc_data['title'],
                owner=owner,
            )
            if created:
                self.stdout.write(f'  Created document: {doc.title}')
            else:
                self.stdout.write(f'  Document exists: {doc.title}')

            if not doc.current_snapshot:
                doc.current_snapshot = content_for(doc.title)
                doc.save(update_fields=['current_snapshot'])

            # Add sharing permissions
            for share_username, permission in doc_data['share_with']:
                share_user = users[share_username]
                access, access_created = DocumentAccess.objects.get_or_create(
                    document=doc,
                    user=share_user,
                    defaults={'permission_level': permission}
                )
                if access_created:
                    self.stdout.write(f'    Shared with {share_username} as {permission}')

        self.stdout.write(self.style.SUCCESS('Database seeded successfully!'))
        self.stdout.write('')
        self.stdout.write('Test accounts:')
        self.stdout.write('  username: demo, password: demo')
        self.stdout.write('  username: alice, password: password123')
        self.stdout.write('  username: bob, password: password123')
