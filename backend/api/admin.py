from django.contrib import admin

from .models import ServiceApiKey


@admin.register(ServiceApiKey)
class ServiceApiKeyAdmin(admin.ModelAdmin):
    list_display = ["name", "prefix", "scope", "is_active", "expires_at", "last_used_at", "created_at"]
    list_filter = ["is_active", "scope"]
    search_fields = ["name", "prefix"]
    readonly_fields = ["prefix", "key_hash", "last_used_at", "created_at", "created_by"]
    exclude = []

    def has_add_permission(self, request):
        # Keys must be created via `manage.py create_service_api_key` so plaintext is shown once.
        return False
