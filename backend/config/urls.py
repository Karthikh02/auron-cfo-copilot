"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""



"""
Main URL configuration for the Auron CFO Copilot backend.
"""

# Import Django Admin and URL routing functions.
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static


# Define the main application URL patterns.
urlpatterns = [
    path("api/finance/", include("finance_ops.urls")),

    # Django Admin dashboard.
    path('admin/', admin.site.urls),

    # Organisation-related API endpoints.
    path('api/organizations/', include('organizations.urls')),

    # Account-related API endpoints.
    path('api/accounts/', include('accounts.urls')),

    # imports-related API endpoints
    path("api/imports/", include("imports.urls")),

    # Transactions-related API endpoints
    path("api/transactions/", include("transactions.urls")),

    # Department Reports API endpoints.
    path("api/reports/", include("reports.urls")),

     # Your existing routes...
    path("api/ai/", include("ai_assistant.urls")),
]

if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )