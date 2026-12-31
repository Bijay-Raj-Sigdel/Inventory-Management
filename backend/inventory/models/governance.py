"""
Governance, personnel, project, application, data center, approval, and audit models.
"""

from django.db import models

from .hardware import Department


class Staff(models.Model):
    """Internal staff member responsible for assets, backups, DR issues, or approvals."""

    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='staff_members')
    staff_code = models.CharField(max_length=50)
    name = models.CharField(max_length=150)
    role = models.CharField(max_length=30)

    class Meta:
        db_table = 'staff'

    def __str__(self):
        return f"{self.staff_code} - {self.name}"


class Project(models.Model):
    """Software or infrastructure project grouping repositories."""

    name = models.CharField(max_length=150)

    class Meta:
        db_table = 'project'

    def __str__(self):
        return self.name


class Application(models.Model):
    """Business application tracked in the Excel System Inventory, Backup, and DR sheets."""

    name = models.CharField(max_length=150)
    business_criticality = models.CharField(max_length=20)
    rpo_requirement_min = models.IntegerField(help_text='Maximum acceptable data loss in minutes.')
    rto_requirement_min = models.IntegerField(help_text='Maximum acceptable downtime in minutes.')

    class Meta:
        db_table = 'application'

    def __str__(self):
        return self.name


class DataCenter(models.Model):
    """Physical or cloud data center hosting primary or DR servers."""

    name = models.CharField(max_length=100)
    location = models.CharField(max_length=150)

    class Meta:
        db_table = 'data_center'

    def __str__(self):
        return f"{self.name} ({self.location})"


class Approval(models.Model):
    """Tracks approval workflow decisions for changes, licenses, or maintenance."""

    requested_by = models.ForeignKey(
        Staff,
        on_delete=models.PROTECT,
        db_column='requested_by',
        related_name='requested_approvals',
    )
    approved_by = models.ForeignKey(
        Staff,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        db_column='approved_by',
        related_name='granted_approvals',
    )
    subject_type = models.CharField(max_length=30)
    subject_id = models.BigIntegerField()
    decision = models.CharField(max_length=20)
    decided_at = models.DateTimeField()

    class Meta:
        db_table = 'approval'

    def __str__(self):
        return f"{self.subject_type}#{self.subject_id} - {self.decision}"


class AuditLog(models.Model):
    """Immutable change-history record capturing old and new JSON snapshots."""

    staff = models.ForeignKey(Staff, on_delete=models.PROTECT, related_name='audit_logs')
    entity_type = models.CharField(max_length=30)
    entity_id = models.BigIntegerField()
    action = models.CharField(max_length=20)
    old_values = models.JSONField()
    new_values = models.JSONField()
    logged_at = models.DateTimeField()

    class Meta:
        db_table = 'audit_log'

    def __str__(self):
        return f"[{self.action}] {self.entity_type}#{self.entity_id} at {self.logged_at}"
