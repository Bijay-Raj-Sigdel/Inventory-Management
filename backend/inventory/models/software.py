"""
Software catalog, versioning, licensing, and server installation tracking.
"""

from django.db import models
from django.db.models import Q

from .governance import Staff
from .hardware import Vendor


class Software(models.Model):
    """Catalog entry for a commercial or open-source software product."""

    name = models.CharField(max_length=150, unique=True)
    type = models.CharField(max_length=30)
    is_open_source = models.BooleanField()
    purchase_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = 'software'

    def __str__(self):
        return self.name


class SoftwareVersion(models.Model):
    """Specific release version and support lifecycle of a Software product."""

    software = models.ForeignKey(Software, on_delete=models.PROTECT, related_name='versions')
    version_number = models.CharField(max_length=30)
    release_date = models.DateField(null=True, blank=True)
    end_of_support_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20)

    class Meta:
        db_table = 'software_version'
        constraints = [
            models.UniqueConstraint(
                fields=['software', 'version_number'],
                name='uq_software_version_number',
            ),
        ]

    def __str__(self):
        return f"{self.software.name} {self.version_number}"


class License(models.Model):
    """Software license entitlement; seat usage is enforced by DB triggers."""

    software = models.ForeignKey(Software, on_delete=models.PROTECT, related_name='licenses')
    vendor = models.ForeignKey(
        Vendor, on_delete=models.PROTECT, null=True, blank=True, related_name='licenses'
    )
    license_type = models.CharField(max_length=30)
    seat_count = models.IntegerField(null=True, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    fiscal_year = models.SmallIntegerField()
    status = models.CharField(max_length=20)
    decommissioned_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = 'license'
        constraints = [
            # Matches SQL: CHECK (license_type <> 'purchased' OR vendor_id IS NOT NULL)
            models.CheckConstraint(
                condition=~Q(license_type='purchased') | Q(vendor__isnull=False),
                name='chk_license_purchased_requires_vendor',
            ),
        ]

    def __str__(self):
        return f"{self.software.name} ({self.license_type} - FY{self.fiscal_year})"


class Installation(models.Model):
    """Active or historical installation of a SoftwareVersion on a Server."""

    server = models.ForeignKey(
        'inventory.Server', on_delete=models.PROTECT, related_name='installations'
    )
    software_version = models.ForeignKey(
        SoftwareVersion, on_delete=models.PROTECT, related_name='installations'
    )
    license = models.ForeignKey(
        License, on_delete=models.PROTECT, null=True, blank=True, related_name='installations'
    )
    installed_by = models.ForeignKey(
        Staff,
        on_delete=models.PROTECT,
        db_column='installed_by',
        related_name='software_installations',
    )
    install_date = models.DateField()
    uninstall_date = models.DateField(null=True, blank=True)
    compliance_status = models.CharField(max_length=20)

    class Meta:
        db_table = 'installation'

    def __str__(self):
        return f"{self.software_version} on {self.server}"


class InstallationHistory(models.Model):
    """Version upgrade, downgrade, or patch history for an Installation."""

    installation = models.ForeignKey(
        Installation, on_delete=models.PROTECT, related_name='history'
    )
    from_version = models.ForeignKey(
        SoftwareVersion,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='upgrades_from',
    )
    to_version = models.ForeignKey(
        SoftwareVersion,
        on_delete=models.PROTECT,
        related_name='upgrades_to',
    )
    changed_at = models.DateTimeField()
    change_type = models.CharField(max_length=20)

    class Meta:
        db_table = 'installation_history'

    def __str__(self):
        return f"{self.installation_id}: {self.from_version} -> {self.to_version}"
