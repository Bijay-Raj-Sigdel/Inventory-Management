from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    UserViewSet,
    ComputerViewSet,
    ComputerModelViewSet,
    PrinterViewSet,
    PrinterModelViewSet,
    BrandViewSet,
    DepartmentViewSet,
    ComputerLogViewSet,
    DisposalRecordViewSet,
    LoginAPIView,
    LogoutAPIView,
    RefreshView,
    PublicDepartmentListView,
    PublicDeviceLookupView,
    PublicIssueReportView,
    PublicTrackIssueView,
    PublicStaffLookupView,
    SoftwareViewSet,
    SoftwareVersionViewSet,
    LicenseViewSet,
    ProjectViewSet,
    ApplicationViewSet,
    DataCenterViewSet,
    StaffViewSet,
    ApprovalViewSet,
    AuditLogViewSet,
    ServerViewSet,
    RepositoryViewSet,
    ProjectRepositoryViewSet,
    DeploymentViewSet,
    IpAddressViewSet,
    AccessGrantViewSet,
    ApiViewSet,
    ApiConsumerViewSet,
    ResourceSnapshotViewSet,
    InstallationViewSet,
    InstallationHistoryViewSet,
    SupportVisitViewSet,
    BackupRecordViewSet,
    BackupRunViewSet,
    RestoreTestViewSet,
    DrSetupViewSet,
    DrIssueViewSet,
    DrDrillViewSet,
    DrStatusLogViewSet,
    SystemsSummaryView,
)
from .import_views import (
    BulkImportComputerView,
    BulkImportPrinterView,
)


router = DefaultRouter()


router.register(r"users", UserViewSet, basename="user")
router.register(r"computers", ComputerViewSet, basename="computer")
router.register(r"computer-models", ComputerModelViewSet, basename="computer-model")
router.register(r"printers", PrinterViewSet, basename="printer")
router.register(r"printer-models", PrinterModelViewSet, basename="printer-model")
router.register(r"brands", BrandViewSet, basename="brand")
router.register(r"departments", DepartmentViewSet, basename="department")
router.register(r"logs", ComputerLogViewSet, basename="log")
router.register(r"disposals", DisposalRecordViewSet, basename="disposal")
router.register(r"softwares", SoftwareViewSet, basename="software")
router.register(r"software-versions", SoftwareVersionViewSet, basename="software-version")
router.register(r"licenses", LicenseViewSet, basename="license")
router.register(r"projects", ProjectViewSet, basename="project")
router.register(r"applications", ApplicationViewSet, basename="application")
router.register(r"data-centers", DataCenterViewSet, basename="data-center")
router.register(r"staffs", StaffViewSet, basename="staff")
router.register(r"approvals", ApprovalViewSet, basename="approval")
router.register(r"audit-logs", AuditLogViewSet, basename="audit-log")
router.register(r"servers", ServerViewSet, basename="server")
router.register(r"repositories", RepositoryViewSet, basename="repository")
router.register(r"project-repositories", ProjectRepositoryViewSet, basename="project-repository")
router.register(r"deployments", DeploymentViewSet, basename="deployment")
router.register(r"ip-addresses", IpAddressViewSet, basename="ip-address")
router.register(r"access-grants", AccessGrantViewSet, basename="access-grant")
router.register(r"apis", ApiViewSet, basename="api")
router.register(r"api-consumers", ApiConsumerViewSet, basename="api-consumer")
router.register(r"resource-snapshots", ResourceSnapshotViewSet, basename="resource-snapshot")
router.register(r"installations", InstallationViewSet, basename="installation")
router.register(r"installation-histories", InstallationHistoryViewSet, basename="installation-history")
router.register(r"support-visits", SupportVisitViewSet, basename="support-visit")
router.register(r"backup-records", BackupRecordViewSet, basename="backup-record")
router.register(r"backup-runs", BackupRunViewSet, basename="backup-run")
router.register(r"restore-tests", RestoreTestViewSet, basename="restore-test")
router.register(r"dr-setups", DrSetupViewSet, basename="dr-setup")
router.register(r"dr-issues", DrIssueViewSet, basename="dr-issue")
router.register(r"dr-drills", DrDrillViewSet, basename="dr-drill")
router.register(r"dr-status-logs", DrStatusLogViewSet, basename="dr-status-log")

urlpatterns = [
    path(
        "computers/import-excel/",
        BulkImportComputerView.as_view(),
        name="computer-import-excel",
    ),
    path(
        "printers/import-excel/",
        BulkImportPrinterView.as_view(),
        name="printer-import-excel",
    ),
    path("", include(router.urls)),
    path("login/", LoginAPIView.as_view()),
    path("logout/", LogoutAPIView.as_view(), name="logout"),
    path("token/refresh/", RefreshView.as_view()),
    path("public/devices/", PublicDeviceLookupView.as_view(), name="public-devices"),
    path("public/departments/", PublicDepartmentListView.as_view(), name="public-departments"),
    path(
        "public/report-issue/",
        PublicIssueReportView.as_view(),
        name="public-report-issue",
    ),
    path(
        "public/track-issue/", PublicTrackIssueView.as_view(), name="public-track-issue"
    ),
    path(
        "public/staff-lookup/",
        PublicStaffLookupView.as_view(),
        name="public-staff-lookup",
    ),
    path(
        "dashboard/systems-summary/",
        SystemsSummaryView.as_view(),
        name="dashboard-systems-summary",
    ),
    # Backward-compatible alias
    path(
        "systems-summary/",
        SystemsSummaryView.as_view(),
        name="systems-summary",
    ),
]
