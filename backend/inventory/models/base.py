"""
Abstract base models shared across inventory entities.
"""

from django.db import models
from django.db.models.functions import Now
from django.utils import timezone


class BaseModel(models.Model):
    """
    Provides audit timestamps, lifecycle status, and soft-delete behavior
    matching the core tables in Dummy Postgres.sql.
    """

    created_at = models.DateTimeField(auto_now_add=True, db_default=Now())
    updated_at = models.DateTimeField(auto_now=True, db_default=Now())
    status = models.CharField(max_length=20, default="ACTIVE")
    is_deleted = models.BooleanField(default=False, db_default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True

    def delete(self, using=None, keep_parents=False):
        """Perform a soft delete instead of removing the row from PostgreSQL."""
        self.is_deleted = True
        self.deleted_at = timezone.now()
        self.save(update_fields=["is_deleted", "deleted_at", "updated_at"])
