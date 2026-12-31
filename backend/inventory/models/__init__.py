"""
Re-export all inventory models so existing imports such as
`from inventory.models import Computer, Department` keep working seamlessly.
"""

from .base import BaseModel
from .hardware import (
    Brand,
    Computer,
    ComputerLog,
    ComputerModel,
    Department,
    DisposalRecord,
    Printer,
    PrinterModel,
    Vendor,
)
from .governance import (
    Application,
    Approval,
    AuditLog,
    DataCenter,
    Project,
    Staff,
)
from .software import (
    Installation,
    InstallationHistory,
    License,
    Software,
    SoftwareVersion,
)
from .infrastructure import (
    AccessGrant,
    Api,
    ApiConsumer,
    Deployment,
    IpAddress,
    ProjectRepository,
    Repository,
    ResourceSnapshot,
    Server,
    SupportVisit,
)
from .backup_dr import (
    BackupRecord,
    BackupRun,
    DrDrill,
    DrIssue,
    DrSetup,
    DrStatusLog,
    RestoreTest,
)

__all__ = [
    # Base
    'BaseModel',
    # Hardware
    'Department',
    'Brand',
    'Vendor',
    'ComputerModel',
    'PrinterModel',
    'Computer',
    'Printer',
    'ComputerLog',
    'DisposalRecord',
    # Governance
    'Staff',
    'Project',
    'Application',
    'DataCenter',
    'Approval',
    'AuditLog',
    # Software
    'Software',
    'SoftwareVersion',
    'License',
    'Installation',
    'InstallationHistory',
    # Infrastructure
    'Server',
    'IpAddress',
    'Repository',
    'ProjectRepository',
    'Deployment',
    'AccessGrant',
    'SupportVisit',
    'Api',
    'ApiConsumer',
    'ResourceSnapshot',
    # Backup & DR
    'BackupRecord',
    'BackupRun',
    'RestoreTest',
    'DrSetup',
    'DrIssue',
    'DrDrill',
    'DrStatusLog',
]
