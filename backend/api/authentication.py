from django.utils import timezone
from rest_framework import authentication, exceptions, permissions

from .models import ServiceApiKey, parse_api_key_prefix


class ServiceApiKeyAuthentication(authentication.BaseAuthentication):
    """
    Authenticates server-to-server requests carrying `X-API-Key: nrb_<prefix>_<secret>`.
    Returns `(None, api_key)` so API keys do NOT impersonate human staff users;
    endpoints opt in explicitly via `HasServiceApiKeyScope`.
    """

    header_name = "HTTP_X_API_KEY"

    def authenticate(self, request):
        raw_key = request.META.get(self.header_name, "").strip()
        if not raw_key:
            return None

        prefix = parse_api_key_prefix(raw_key)
        if not prefix:
            raise exceptions.AuthenticationFailed("Invalid API key format.")

        api_key = ServiceApiKey.objects.filter(prefix=prefix).first()
        if not api_key or not api_key.verify(raw_key):
            raise exceptions.AuthenticationFailed("Invalid API key.")

        if not api_key.is_valid():
            raise exceptions.AuthenticationFailed("API key is inactive or expired.")

        ServiceApiKey.objects.filter(pk=api_key.pk).update(last_used_at=timezone.now())
        return (None, api_key)

    def authenticate_header(self, request):
        return "X-API-Key"


class HasServiceApiKeyScope(permissions.BasePermission):
    """
    Allows access when the request carries a valid `ServiceApiKey` granting
    the view's `required_api_key_scope` (or falls back to authenticated user).
    """

    message = "Valid API key with required scope or authenticated session required."

    def has_permission(self, request, view):
        if request.user and request.user.is_authenticated:
            return True
        auth_obj = request.auth
        if isinstance(auth_obj, ServiceApiKey) and auth_obj.is_valid():
            required = getattr(view, "required_api_key_scope", None)
            if not required:
                return True
            return auth_obj.has_scope(required)
        return False
