"""
URL configuration for converge project.
"""
from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import include, path, re_path


def spa(request, *args, **kwargs):
    """Serve the built React app for any non-API route (client-side routing)."""
    index = settings.FRONTEND_DIST / 'index.html'
    if not index.exists():
        raise Http404('Frontend not built. Run `npm run build` in frontend/.')
    return FileResponse(index.open('rb'), content_type='text/html')


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('apps.users.urls')),
    path('api/', include('apps.documents.urls')),
    re_path(r'^(?!api/|admin/|static/|ws/).*$', spa),
]
