"""
Backup monitoring and Disaster Recovery / Business Continuity (DR & BCP) models.
"""

from django.db import models
from django.db.models import F, Q

from .governance import Application, DataCenter, Staff
from .infrastructure import Server


class BackupRecord(models.Model):
    """Backup policy/configuration for an Application on a Server."""

    BACKUP_CATEGORY_CHOICES = [
        ('application', 'Application'),
        ('database', 'Database'),
        ('file', 'File'),
    ]

    server = models.ForeignKey(Server, on_delete=models.PROTECT, related_name='backup_records')
    application = models.ForeignKey(
        Application, on_delete=models.PROTECT, related_name='backup_records'
    )
    responsible_officer = models.ForeignKey(
        Staff, on_delete=models.PROTECT, related_name='managed_backups'
    )
    backup_type = models.CharField(max_length=30)
    backup_category = models.CharField(max_length=20, choices=BACKUP_CATEGORY_CHOICES)
    backup_frequency = models.CharField(max_length=30)
    scheduled_time = models.TimeField()
    destination = models.CharField(max_length=100)
    location = models.CharField(max_length=150)
    offsite_status = models.CharField(max_length=20)
    immutable_status = models.CharField(max_length=20)
    retention_days = models.IntegerField()
    encryption_status = models.CharField(max_length=20)
    next_review_date = models.DateField()
    remarks = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'backup_record'
        constraints = [
            models.CheckConstraint(
                condition=Q(backup_category__in=['application', 'database', 'file']),
                name='chk_backup_category_valid',
            ),
        ]

    def __str__(self):
        return f"{self.application.name} ({self.backup_category} - {self.backup_frequency})"


class BackupRun(models.Model):
    """Execution result of a scheduled or manual BackupRecord."""

    backup_record = models.ForeignKey(BackupRecord, on_delete=models.PROTECT, related_name='runs')
    started_at = models.DateTimeField()
    status = models.CharField(max_length=20)
    size_gb = models.DecimalField(max_digits=10, decimal_places=2)
    failure_details = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'backup_run'

    def __str__(self):
        return f"Run {self.started_at:%Y-%m-%d %H:%M} - {self.status}"


class RestoreTest(models.Model):
    """Periodic restoration verification test for a BackupRecord."""

    backup_record = models.ForeignKey(
        BackupRecord, on_delete=models.PROTECT, related_name='restore_tests'
    )
    tested_at = models.DateTimeField()
    result = models.CharField(max_length=20)
    remarks = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'restore_test'

    def __str__(self):
        return f"Restore test {self.tested_at:%Y-%m-%d} - {self.result}"


class DrSetup(models.Model):
    """One-to-one DR replication topology linking primary and DR sites for an Application."""

    application = models.OneToOneField(
        Application, on_delete=models.PROTECT, related_name='dr_setup'
    )
    primary_dc = models.ForeignKey(
        DataCenter, on_delete=models.PROTECT, related_name='primary_dr_setups'
    )
    dr_dc = models.ForeignKey(
        DataCenter, on_delete=models.PROTECT, related_name='secondary_dr_setups'
    )
    primary_server = models.ForeignKey(
        Server, on_delete=models.PROTECT, related_name='primary_dr_setups'
    )
    dr_server = models.ForeignKey(
        Server, on_delete=models.PROTECT, related_name='secondary_dr_setups'
    )
    replication_method = models.CharField(max_length=30)

    class Meta:
        db_table = 'dr_setup'
        constraints = [
            # Matches SQL: CHECK (primary_dc_id <> dr_dc_id AND primary_server_id <> dr_server_id)
            models.CheckConstraint(
                condition=~Q(primary_dc=F('dr_dc')) & ~Q(primary_server=F('dr_server')),
                name='chk_dr_setup_distinct_sites_and_servers',
            ),
        ]

    def __str__(self):
        return f"DR Setup: {self.application.name}"


class DrIssue(models.Model):
    """Open or resolved issue affecting a DR setup."""

    dr_setup = models.ForeignKey(DrSetup, on_delete=models.PROTECT, related_name='issues')
    description = models.TextField()
    status = models.CharField(max_length=20)
    responsible_officer = models.ForeignKey(
        Staff, on_delete=models.PROTECT, related_name='assigned_dr_issues'
    )
    target_resolution_date = models.DateField()
    resolved_date = models.DateField(null=True, blank=True)
    remarks = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'dr_issue'

    def __str__(self):
        return f"[{self.status}] {self.dr_setup.application.name}: {self.description[:40]}"


class DrDrill(models.Model):
    """Disaster recovery drill result comparing actual RTO against target."""

    dr_setup = models.ForeignKey(DrSetup, on_delete=models.PROTECT, related_name='drills')
    drill_date = models.DateField()
    result = models.CharField(max_length=20)
    rto_actual_min = models.IntegerField(null=True, blank=True)
    restored_at = models.DateTimeField(null=True, blank=True)
    remarks = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'dr_drill'

    def __str__(self):
        return f"Drill {self.drill_date} - {self.result}"


class DrStatusLog(models.Model):
    """Periodic health, sync status, lag, and failover readiness check for a DR setup."""

    dr_setup = models.ForeignKey(DrSetup, on_delete=models.PROTECT, related_name='status_logs')
    checked_at = models.DateTimeField()
    primary_site_status = models.CharField(max_length=20)
    dr_site_status = models.CharField(max_length=20)
    sync_status = models.CharField(max_length=20)
    last_successful_sync_at = models.DateTimeField()
    replication_lag_sec = models.IntegerField()
    rpo_actual_min = models.IntegerField()
    failover_readiness = models.CharField(max_length=20)
    remarks = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'dr_status_log'

    def __str__(self):
        return f"DR Status {self.checked_at:%Y-%m-%d %H:%M} - {self.sync_status}"
