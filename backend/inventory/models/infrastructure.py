"""
Server, IP, repository, deployment, access grant, support visit, API,
and resource monitoring snapshot models.
"""

from django.db import models
from django.db.models import ExpressionWrapper, F, Q

from .governance import Project, Staff
from .hardware import Computer, Department, Vendor


class Server(models.Model):
    """Physical or virtual server hosting applications and services."""

    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='servers')
    vendor = models.ForeignKey(
        Vendor, on_delete=models.PROTECT, null=True, blank=True, related_name='servers'
    )
    ims_code = models.CharField(max_length=50)
    name = models.CharField(max_length=150)
    hosting_type = models.CharField(max_length=30)
    server_type = models.CharField(max_length=10)
    provider = models.CharField(max_length=100, null=True, blank=True)
    region = models.CharField(max_length=50, null=True, blank=True)
    operating_system = models.CharField(max_length=50)
    environment = models.CharField(max_length=20)
    ownership_type = models.CharField(max_length=20)
    status = models.CharField(max_length=20)

    class Meta:
        db_table = 'server'

    def __str__(self):
        return f"{self.ims_code} - {self.name}"


class IpAddress(models.Model):
    """IP address assignment history for a Server."""

    server = models.ForeignKey(Server, on_delete=models.PROTECT, related_name='ip_addresses')
    address = models.GenericIPAddressField()
    ip_type = models.CharField(max_length=10)
    assigned_date = models.DateField()
    released_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = 'ip_address'

    def __str__(self):
        return f"{self.address} ({self.server.name})"


class Repository(models.Model):
    """Source-code repository linked to projects and deployments."""

    department = models.ForeignKey(
        Department, on_delete=models.PROTECT, related_name='repositories'
    )
    vendor = models.ForeignKey(
        Vendor, on_delete=models.PROTECT, null=True, blank=True, related_name='repositories'
    )
    name = models.CharField(max_length=150)
    url = models.CharField(max_length=500)
    hosting_provider = models.CharField(max_length=50)
    visibility = models.CharField(max_length=10)
    ownership_type = models.CharField(max_length=20)
    last_commit_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20)
    decommissioned_date = models.DateField(null=True, blank=True)
    decommission_reason = models.CharField(max_length=255, null=True, blank=True)

    class Meta:
        db_table = 'repository'

    def __str__(self):
        return self.name


class ProjectRepository(models.Model):
    """Many-to-many join table between Project and Repository."""

    pk = models.CompositePrimaryKey('project_id', 'repository_id')
    project = models.ForeignKey(Project, on_delete=models.PROTECT, related_name='repository_links')
    repository = models.ForeignKey(
        Repository, on_delete=models.PROTECT, related_name='project_links'
    )

    class Meta:
        db_table = 'project_repository'

    def __str__(self):
        return f"{self.project.name} <-> {self.repository.name}"


class Deployment(models.Model):
    """Tracks which Repository is deployed onto which Server."""

    repository = models.ForeignKey(Repository, on_delete=models.PROTECT, related_name='deployments')
    server = models.ForeignKey(Server, on_delete=models.PROTECT, related_name='deployments')
    deployed_date = models.DateField()

    class Meta:
        db_table = 'deployment'

    def __str__(self):
        return f"{self.repository.name} -> {self.server.name} ({self.deployed_date})"


class AccessGrant(models.Model):
    """Vendor access grant targeting exactly one Repository OR one Server."""

    repository = models.ForeignKey(
        Repository, on_delete=models.PROTECT, null=True, blank=True, related_name='access_grants'
    )
    server = models.ForeignKey(
        Server, on_delete=models.PROTECT, null=True, blank=True, related_name='access_grants'
    )
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, related_name='access_grants')
    account_name = models.CharField(max_length=150)
    access_level = models.CharField(max_length=30)
    revoked_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = 'access_grant'
        constraints = [
            # Matches SQL: CHECK (num_nonnulls(repository_id, server_id) = 1)
            models.CheckConstraint(
                condition=(
                    (Q(repository__isnull=False) & Q(server__isnull=True))
                    | (Q(repository__isnull=True) & Q(server__isnull=False))
                ),
                name='chk_access_grant_single_target',
            ),
        ]

    def __str__(self):
        target = self.repository or self.server
        return f"{self.vendor.name} ({self.access_level}) -> {target}"


class SupportVisit(models.Model):
    """On-site or remote vendor support visit log."""

    vendor = models.ForeignKey(
        Vendor, on_delete=models.PROTECT, null=True, blank=True, related_name='support_visits'
    )
    staff = models.ForeignKey(Staff, on_delete=models.PROTECT, related_name='supervised_visits')
    visitor_name = models.CharField(max_length=150)
    visit_type = models.CharField(max_length=20)
    reason = models.TextField()
    started_at = models.DateTimeField()
    ended_at = models.DateTimeField(null=True, blank=True)
    subject_type = models.CharField(max_length=30, null=True, blank=True)
    subject_id = models.BigIntegerField(null=True, blank=True)
    cause_of_issue = models.TextField(null=True, blank=True)
    solution = models.TextField(null=True, blank=True)
    remarks = models.TextField(null=True, blank=True)
    duration = models.GeneratedField(
        expression=ExpressionWrapper(
            F('ended_at') - F('started_at'),
            output_field=models.DurationField(),
        ),
        output_field=models.DurationField(),
        db_persist=True,
    )

    class Meta:
        db_table = 'support_visit'

    def __str__(self):
        return f"{self.visitor_name} ({self.visit_type}) - {self.started_at:%Y-%m-%d}"


class Api(models.Model):
    """Internal or external API endpoint inventory."""

    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='apis')
    vendor = models.ForeignKey(
        Vendor, on_delete=models.PROTECT, null=True, blank=True, related_name='apis'
    )
    repository = models.ForeignKey(
        Repository, on_delete=models.PROTECT, null=True, blank=True, related_name='apis'
    )
    server = models.ForeignKey(
        Server, on_delete=models.PROTECT, null=True, blank=True, related_name='apis'
    )
    name = models.CharField(max_length=150)
    base_url = models.CharField(max_length=500)
    version = models.CharField(max_length=20)
    environment = models.CharField(max_length=20)
    provider_type = models.CharField(max_length=20)
    direction = models.CharField(max_length=10)
    exposure = models.CharField(max_length=20)
    auth_method = models.CharField(max_length=30)
    sensitive_data = models.BooleanField()
    status = models.CharField(max_length=20)
    deprecation_date = models.DateField(null=True, blank=True)
    decommissioned_date = models.DateField(null=True, blank=True)
    decommission_reason = models.CharField(max_length=255, null=True, blank=True)

    class Meta:
        db_table = 'api'

    def __str__(self):
        return f"{self.name} ({self.version})"


class ApiConsumer(models.Model):
    """Links an API to exactly one consumer (Repository, Server, or external name)."""

    api = models.ForeignKey(Api, on_delete=models.PROTECT, related_name='consumers')
    repository = models.ForeignKey(
        Repository, on_delete=models.PROTECT, null=True, blank=True, related_name='consumed_apis'
    )
    server = models.ForeignKey(
        Server, on_delete=models.PROTECT, null=True, blank=True, related_name='consumed_apis'
    )
    external_consumer = models.CharField(max_length=150, null=True, blank=True)

    class Meta:
        db_table = 'api_consumer'
        constraints = [
            # Matches SQL: CHECK (num_nonnulls(repository_id, server_id, external_consumer) = 1)
            models.CheckConstraint(
                condition=(
                    (Q(repository__isnull=False) & Q(server__isnull=True) & Q(external_consumer__isnull=True))
                    | (Q(repository__isnull=True) & Q(server__isnull=False) & Q(external_consumer__isnull=True))
                    | (Q(repository__isnull=True) & Q(server__isnull=True) & Q(external_consumer__isnull=False))
                ),
                name='chk_api_consumer_single_target',
            ),
        ]

    def __str__(self):
        consumer = self.repository or self.server or self.external_consumer
        return f"{consumer} consumes {self.api.name}"


class ResourceSnapshot(models.Model):
    """
    Point-in-time RAM and disk utilization snapshot for a Server OR a Computer.
    Feeds the Excel INFRASTRUCTURE MONITORING sheet and dashboard KPIs (>80% disk, >85% RAM).
    """

    server = models.ForeignKey(
        Server, on_delete=models.PROTECT, null=True, blank=True, related_name='resource_snapshots'
    )
    computer = models.ForeignKey(
        Computer, on_delete=models.PROTECT, null=True, blank=True, related_name='resource_snapshots'
    )
    collected_at = models.DateTimeField()
    physical_disk_bytes = models.BigIntegerField()
    mounted_total_bytes = models.BigIntegerField()
    mounted_used_bytes = models.BigIntegerField()
    ram_total_mb = models.IntegerField()
    ram_used_mb = models.IntegerField()

    class Meta:
        db_table = 'resource_snapshot'
        constraints = [
            # Matches SQL: CHECK (num_nonnulls(server_id, computer_id) = 1)
            models.CheckConstraint(
                condition=(
                    (Q(server__isnull=False) & Q(computer__isnull=True))
                    | (Q(server__isnull=True) & Q(computer__isnull=False))
                ),
                name='chk_resource_snapshot_single_target',
            ),
        ]

    @property
    def storage_utilization_pct(self):
        """Percentage of mounted storage currently in use."""
        if not self.mounted_total_bytes:
            return None
        return round((self.mounted_used_bytes / self.mounted_total_bytes) * 100, 2)

    @property
    def ram_utilization_pct(self):
        """Percentage of RAM currently in use."""
        if not self.ram_total_mb:
            return None
        return round((self.ram_used_mb / self.ram_total_mb) * 100, 2)

    def __str__(self):
        target = self.server or self.computer
        return f"Snapshot for {target} at {self.collected_at:%Y-%m-%d %H:%M}"
