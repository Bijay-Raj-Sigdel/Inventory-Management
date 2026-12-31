import hashlib
import hmac
import secrets

from django.conf import settings
from django.db import models
from django.utils import timezone


def hash_api_key(raw_key: str) -> str:
    """Return the SHA-256 hex digest of a raw service API key."""
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def parse_api_key_prefix(raw_key: str) -> str | None:
    """Extract the lookup prefix from a key formatted as `nrb_<prefix>_<secret>`."""
    parts = raw_key.split("_", 2)
    if len(parts) != 3 or parts[0] != "nrb" or not parts[1]:
        return None
    return parts[1]


class ServiceApiKey(models.Model):
    """
    Server-side service API key for machine-to-machine integrations
    (e.g., monitoring agents pushing resource snapshots or backup runs).
    Only the SHA-256 hash is stored; the plaintext key is shown once on creation.
    """

    name = models.CharField(max_length=100)
    prefix = models.CharField(max_length=16, unique=True, db_index=True)
    key_hash = models.CharField(max_length=64, unique=True)
    scope = models.CharField(
        max_length=128,
        default="monitoring:write",
        help_text="Comma-separated scopes (e.g., 'monitoring:write,backup:write') or '*'.",
    )
    is_active = models.BooleanField(default=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_api_keys",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_service_key"
        ordering = ["-created_at"]

    @classmethod
    def generate(cls, name: str, scope: str = "monitoring:write", expires_at=None, created_by=None):
        """Create a new ServiceApiKey and return `(instance, raw_key)`."""
        prefix = secrets.token_hex(4)  # 8 hex chars
        secret = secrets.token_urlsafe(32)
        raw_key = f"nrb_{prefix}_{secret}"
        instance = cls.objects.create(
            name=name,
            prefix=prefix,
            key_hash=hash_api_key(raw_key),
            scope=scope,
            expires_at=expires_at,
            created_by=created_by,
        )
        return instance, raw_key

    def is_valid(self) -> bool:
        if not self.is_active:
            return False
        if self.expires_at and self.expires_at <= timezone.now():
            return False
        return True

    def verify(self, raw_key: str) -> bool:
        return hmac.compare_digest(self.key_hash, hash_api_key(raw_key))

    def has_scope(self, required_scope: str) -> bool:
        allowed = {s.strip() for s in self.scope.split(",") if s.strip()}
        return "*" in allowed or required_scope in allowed

    def __str__(self):
        return f"{self.name} (nrb_{self.prefix}_***)"


class ApplicationProfile(models.Model):
    """
    Extended operational inventory attributes for an Application matching the
    33-column Excel SYSTEM INVENTORY sheet, without altering the 1:1 SQL DDL
    of `inventory.Application`.
    """

    application = models.OneToOneField(
        "inventory.Application",
        on_delete=models.CASCADE,
        related_name="profile",
    )
    application_code = models.CharField(max_length=150, null=True, blank=True)
    business_function = models.CharField(max_length=255, null=True, blank=True)
    application_owner = models.CharField(max_length=150, null=True, blank=True)
    technical_focal_person = models.CharField(max_length=150, null=True, blank=True)
    environment = models.CharField(max_length=50, null=True, blank=True)
    server_name = models.CharField(max_length=150, null=True, blank=True)
    hostname = models.CharField(max_length=150, null=True, blank=True)
    vm_name = models.CharField(max_length=150, null=True, blank=True)
    vm_host = models.CharField(max_length=150, null=True, blank=True)
    operating_system = models.CharField(max_length=100, null=True, blank=True)
    os_version = models.CharField(max_length=100, null=True, blank=True)
    primary_dc = models.CharField(max_length=150, null=True, blank=True)
    dr_site = models.CharField(max_length=150, null=True, blank=True)
    internal_ip = models.GenericIPAddressField(null=True, blank=True)
    public_ip = models.GenericIPAddressField(null=True, blank=True)
    cpu_vcpu = models.CharField(max_length=50, null=True, blank=True)
    total_ram_gb = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    total_storage_gb = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    used_storage_gb = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    database_type = models.CharField(max_length=100, null=True, blank=True)
    application_version = models.CharField(max_length=50, null=True, blank=True)
    dependencies = models.TextField(null=True, blank=True)
    fallback_system = models.CharField(max_length=150, null=True, blank=True)
    vendor_name = models.CharField(max_length=200, null=True, blank=True)
    support_contract_expiry = models.DateField(null=True, blank=True)
    production_go_live_date = models.DateField(null=True, blank=True)
    last_review_date = models.DateField(null=True, blank=True)
    system_status = models.CharField(max_length=50, null=True, blank=True)
    remarks = models.TextField(null=True, blank=True)

    class Meta:
        db_table = "api_application_profile"

    def __str__(self):
        return f"Profile for {self.application.name}"


class InventoryEdit(models.Model):
    """
    Records who last edited an Application or Server and when, without altering
    the 1:1 SQL DDL of the `inventory` tables. No row means never edited.
    """

    application = models.OneToOneField(
        "inventory.Application",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="edit_info",
    )
    server = models.OneToOneField(
        "inventory.Server",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="edit_info",
    )
    edited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    edited_at = models.DateTimeField()

    class Meta:
        db_table = "api_inventory_edit"
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(application__isnull=False, server__isnull=True)
                    | models.Q(application__isnull=True, server__isnull=False)
                ),
                name="api_inventory_edit_one_target",
            ),
        ]

    def __str__(self):
        return f"{self.application or self.server} edited at {self.edited_at}"
