import re
from django.conf import settings
from django.contrib.auth import authenticate
from django.db.models import Q, Case, When, Value, IntegerField
from django.db import transaction
from django.utils import timezone
from datetime import timedelta

from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from rest_framework import status, permissions, filters

# Simple JWT Autnetication
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from django_filters.rest_framework import DjangoFilterBackend

from inventory.models import (
    Computer,
    ComputerModel,
    Printer,
    PrinterModel,
    Brand,
    Department,
    ComputerLog,
    DisposalRecord,
    Software,
    SoftwareVersion,
    License,
    Project,
    Application,
    DataCenter,
    Staff,
    Approval,
    AuditLog,
    Server,
    Repository,
    ProjectRepository,
    Deployment,
    IpAddress,
    AccessGrant,
    Api,
    ApiConsumer,
    ResourceSnapshot,
    Installation,
    InstallationHistory,
    SupportVisit,
    BackupRecord,
    BackupRun,
    RestoreTest,
    DrSetup,
    DrIssue,
    DrDrill,
    DrStatusLog,
)

from rest_framework.decorators import action
from django.contrib.auth.models import User

from .serializers import (
    ComputerSerializer,
    ComputerModelSerializer,
    PrinterSerializer,
    PrinterModelSerializer,
    BrandSerializer,
    DepartmentSerializer,
    UserSerializer,
    ComputerLogSerializer,
    DisposalRecordSerializer,
    SoftwareSerializer,
    SoftwareVersionSerializer,
    LicenseSerializer,
    ProjectSerializer,
    ApplicationSerializer,
    DataCenterSerializer,
    StaffSerializer,
    ApprovalSerializer,
    AuditLogSerializer,
    ServerSerializer,
    RepositorySerializer,
    ProjectRepositorySerializer,
    DeploymentSerializer,
    IpAddressSerializer,
    AccessGrantSerializer,
    ApiSerializer,
    ApiConsumerSerializer,
    ResourceSnapshotSerializer,
    InstallationSerializer,
    InstallationHistorySerializer,
    SupportVisitSerializer,
    BackupRecordSerializer,
    BackupRunSerializer,
    RestoreTestSerializer,
    DrSetupSerializer,
    DrIssueSerializer,
    DrDrillSerializer,
    DrStatusLogSerializer,
)
from .models import InventoryEdit
from .filters import (
    ComputerFilter,
    PrinterFilter,
    ComputerLogFilter,
    BrandFilter,
    DepartmentFilter,
    ComputerModelFilter,
    PrinterModelFilter,
    UserFilter,
)


def _set_refresh_cookie(response, refresh_token: str):
    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        path=settings.REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


def _clear_refresh_cookie(response):
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        path=settings.REFRESH_COOKIE_PATH,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


def get_user_department_info(user):
    """
    Determine a user's department name and whether they belong to the IT department.
    Superusers always have IT access. Otherwise, if a Staff record matches
    `staff_code == username`, use its Department; else fall back to `user.is_staff`.
    """
    if not (user and user.is_authenticated):
        return ("", False)
    if user.is_superuser:
        return ("IT", True)
    staff_rec = (
        Staff.objects.filter(staff_code__iexact=user.username)
        .select_related("department")
        .first()
    )
    if staff_rec and staff_rec.department:
        dept_name = staff_rec.department.name
        norm = dept_name.strip().upper()
        is_it = norm in {
            "IT",
            "IT DEPARTMENT",
            "INFORMATION TECHNOLOGY",
            "ISD",
            "ITD",
        }
        return (dept_name, is_it)
    return ("IT" if user.is_staff else "General", bool(user.is_staff))


class IsITDepartmentStaff(permissions.BasePermission):
    """Restricts software, systems, monitoring, backup, and DR endpoints to IT department staff."""

    message = "Access restricted to IT department staff."

    def has_permission(self, request, view):
        _, is_it = get_user_department_info(request.user)
        return is_it


class LoginAPIView(TokenObtainPairView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            username = request.data.get("username")
            user = User.objects.filter(username=username).first()
            if user:
                user.last_login = timezone.now()
                user.save(update_fields=["last_login"])
                dept_name, is_it_staff = get_user_department_info(user)
                response.data["user"] = {
                    "id": user.id,
                    "username": user.username,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "email": user.email,
                    "is_staff": user.is_staff,
                    "is_superuser": user.is_superuser,
                    "role": "Super Admin" if user.is_superuser else "IT Support",
                    "department_name": dept_name,
                    "is_it_staff": is_it_staff,
                }
            if response.data.get("refresh"):
                _set_refresh_cookie(response, response.data["refresh"])
            response.data["message"] = "Login successful"
        return response


class RefreshView(TokenRefreshView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "token_refresh"

    def post(self, request, *args, **kwargs):
        data = request.data.copy() if hasattr(request.data, "copy") else dict(request.data)
        if not data.get("refresh"):
            cookie_token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
            if cookie_token:
                data["refresh"] = cookie_token
        serializer = self.get_serializer(data=data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        response = Response(serializer.validated_data, status=status.HTTP_200_OK)
        if response.data.get("refresh"):
            _set_refresh_cookie(response, response.data["refresh"])
        return response


class LogoutAPIView(APIView):
    """Blacklists the refresh token (from body or HttpOnly cookie) and clears the cookie."""

    permission_classes = [permissions.AllowAny]
    throttle_scope = "token_refresh"

    def post(self, request, *args, **kwargs):
        token_str = request.data.get("refresh") or request.COOKIES.get(
            settings.REFRESH_COOKIE_NAME
        )
        if token_str:
            try:
                RefreshToken(token_str).blacklist()
            except TokenError:
                pass
        response = Response({"message": "Logged out successfully"}, status=status.HTTP_200_OK)
        _clear_refresh_cookie(response)
        return response


class UserPermission(permissions.BasePermission):
    """
    - Allows authenticated users (both Super Admin and IT Support) to LIST/RETRIEVE the user directory.
    - Allows users to update their own profile (or Super Admin to update any profile).
    - Restricts CREATE (POST) and DELETE (destroy / bulk_delete) strictly to Super Admin (is_superuser=True).
    """

    message = "Only Super Admin is authorized to create or delete user accounts."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        # Read-only actions (list, retrieve) are open to all authenticated users
        if request.method in permissions.SAFE_METHODS:
            return True
        # Creation and bulk deletion require Super Admin
        if request.method == "POST" or getattr(view, "action", None) == "bulk_delete":
            return bool(request.user.is_superuser)
        # Deleting a user requires Super Admin
        if request.method == "DELETE":
            return bool(request.user.is_superuser)
        # For PUT / PATCH updates, let has_object_permission handle own vs other
        return True

    def has_object_permission(self, request, view, obj):
        # Read access allowed
        if request.method in permissions.SAFE_METHODS:
            return True
        # Delete only Super Admin
        if request.method == "DELETE":
            return bool(request.user.is_superuser)
        # Super Admin can edit any user; IT Support can edit only their own profile
        return bool(request.user.is_superuser or request.user.id == obj.id)


class CanDeleteIfSuperUser(permissions.BasePermission):
    """
    Requires authentication for all requests; allows read/create/update to
    authenticated staff users, and restricts DELETE / bulk_delete strictly to
    Super Admin (is_superuser=True).
    """

    message = "Only Super Admin is authorized to delete records."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method == "DELETE" or getattr(view, "action", None) == "bulk_delete":
            return bool(request.user.is_superuser)
        return True


# Create your views here.
class UserViewSet(ModelViewSet):
    queryset = User.objects.all().order_by("-date_joined")
    serializer_class = UserSerializer
    permission_classes = [UserPermission]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = UserFilter
    search_fields = ["username", "first_name", "last_name", "email"]
    ordering_fields = ["date_joined", "username", "last_login", "first_name"]

    def perform_destroy(self, instance):
        if instance.is_superuser:
            remaining = (
                User.objects.filter(is_superuser=True, is_active=True)
                .exclude(pk=instance.pk)
                .count()
            )
            if remaining == 0:
                from rest_framework.exceptions import ValidationError

                raise ValidationError(
                    {"detail": "Cannot delete the last active Super Admin account."}
                )
        instance.delete()

    @action(detail=False, methods=["post"])
    def bulk_delete(self, request):
        ids = request.data.get("ids", [])
        if ids:
            users_to_delete = User.objects.filter(id__in=ids)
            if users_to_delete.filter(is_superuser=True).exists():
                remaining = (
                    User.objects.filter(is_superuser=True, is_active=True)
                    .exclude(id__in=ids)
                    .count()
                )
                if remaining == 0:
                    return Response(
                        {"error": "Cannot delete all active Super Admin accounts."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            count = users_to_delete.count()
            users_to_delete.delete()
            return Response(
                {"message": f"Successfully deleted {count} users"},
                status=status.HTTP_200_OK,
            )
        return Response(
            {"error": "No IDs provided"}, status=status.HTTP_400_BAD_REQUEST
        )


class DepartmentViewSet(ModelViewSet):
    queryset = Department.objects.filter(is_deleted=False).order_by("name")
    serializer_class = DepartmentSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = DepartmentFilter
    search_fields = ["name", "status"]
    ordering_fields = ["name", "created_at", "status"]


class BrandViewSet(ModelViewSet):
    queryset = Brand.objects.filter(is_deleted=False).order_by("name")
    serializer_class = BrandSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = BrandFilter
    search_fields = ["name", "status"]
    ordering_fields = ["name", "created_at", "status"]


class ComputerViewSet(ModelViewSet):
    queryset = Computer.objects.filter(is_deleted=False).select_related(
        "department", "model", "model__brand", "vendor"
    )
    serializer_class = ComputerSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = ComputerFilter
    search_fields = [
        "host_name",
        "ip_address",
        "serial_no",
        "ims_code",
        "processor",
        "ram",
        "storage_capacity",
        "storage_type",
        "operating_system",
        "department__name",
        "model__name",
        "model__brand__name",
        "model__computer_type",
        "vendor__name",
        "vendor__email",
        "domain",
        "antivirus",
        "fiscal_year",
        "status",
        "hotfix_id",
    ]
    ordering_fields = [
        "host_name",
        "created_at",
        "status",
        "purchase_date",
        "ip_address",
    ]


class ComputerModelViewSet(ModelViewSet):
    queryset = (
        ComputerModel.objects.filter(is_deleted=False)
        .select_related("brand")
        .order_by("name")
    )
    serializer_class = ComputerModelSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = ComputerModelFilter
    search_fields = ["name", "brand__name", "computer_type", "status"]
    ordering_fields = ["name", "brand__name", "created_at", "computer_type", "status"]


class PrinterViewSet(ModelViewSet):
    queryset = Printer.objects.filter(is_deleted=False).select_related(
        "department", "model", "model__brand", "vendor"
    )
    serializer_class = PrinterSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = PrinterFilter
    search_fields = [
        "printer_name",
        "ip_address",
        "serial_no",
        "ims_code",
        "host_name",
        "printer_function",
        "department__name",
        "model__name",
        "model__brand__name",
        "vendor__name",
        "vendor__email",
        "domain",
        "fiscal_year",
        "status",
    ]
    ordering_fields = [
        "printer_name",
        "created_at",
        "status",
        "purchase_date",
        "ip_address",
    ]


class PrinterModelViewSet(ModelViewSet):
    queryset = (
        PrinterModel.objects.filter(is_deleted=False)
        .select_related("brand")
        .order_by("name")
    )
    serializer_class = PrinterModelSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = PrinterModelFilter
    search_fields = ["name", "brand__name", "printer_type", "status"]
    ordering_fields = ["name", "brand__name", "created_at", "printer_type", "status"]


class ComputerLogViewSet(ModelViewSet):
    queryset = (
        ComputerLog.objects.filter(is_deleted=False)
        .select_related("computer", "department", "computer__model", "computer__vendor")
        .order_by("-log_date", "-created_at")
    )
    serializer_class = ComputerLogSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_class = ComputerLogFilter
    search_fields = [
        "description",
        "authorized_by",
        "performer_role",
        "assigned_user",
        "staff_code",
        "action_source",
        "computer_ims",
        "computer__ims_code",
        "computer__host_name",
        "action_taken",
        "department__name",
        "log_type",
        "resolution_status",
    ]
    ordering_fields = ["log_date", "created_at", "log_type", "resolution_status"]

    @action(detail=False, methods=["get"])
    def stats(self, request):
        logs = self.get_queryset()
        total_logs = logs.count()
        critical_errors = logs.filter(log_type="ERROR").count()
        unresolved_issues = logs.filter(resolution_status="UNRESOLVED").count()
        maintenance_count = logs.filter(log_type="MAINTENANCE").count()
        update_count = logs.filter(log_type="UPDATE").count()
        assignment_count = logs.filter(log_type="ASSIGNMENT").count()

        # Dynamic uptime calculation
        uptime_pct = 99.8
        if total_logs > 0:
            uptime_pct = round(max(95.0, 100.0 - (critical_errors * 0.4)), 1)

        return Response(
            {
                "total_logs": total_logs,
                "critical_errors": critical_errors,
                "unresolved_issues": unresolved_issues,
                "maintenance_count": maintenance_count,
                "update_count": update_count,
                "assignment_count": assignment_count,
                "uptime_goal": f"{uptime_pct}%",
                "uptime_percentage": uptime_pct,
            }
        )

    @action(detail=False, methods=["post"])
    def bulk_delete(self, request):
        ids = request.data.get("ids", [])
        if ids:
            ComputerLog.objects.filter(id__in=ids).update(
                is_deleted=True, deleted_at=timezone.now()
            )
            return Response(
                {"message": f"Successfully deleted {len(ids)} logs"},
                status=status.HTTP_200_OK,
            )
        return Response(
            {"error": "No IDs provided"}, status=status.HTTP_400_BAD_REQUEST
        )


class PublicDeviceLookupView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "public_lookup"
    MAX_QUERY_LENGTH = 100
    MAX_LIMIT = 200

    def get(self, request):
        query = request.query_params.get("q", "").strip()
        if len(query) > self.MAX_QUERY_LENGTH:
            return Response(
                {"error": f"Search query cannot exceed {self.MAX_QUERY_LENGTH} characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        limit_param = request.query_params.get("limit", "").strip()

        computers = (
            Computer.objects.all()
            .select_related("model", "department", "model__brand")
            .annotate(
                empty_host=Case(
                    When(Q(host_name__isnull=True) | Q(host_name=""), then=Value(1)),
                    default=Value(0),
                    output_field=IntegerField(),
                )
            )
            .order_by("empty_host", "host_name", "ims_code")
        )

        if query:
            computers = computers.filter(
                Q(host_name__icontains=query)
                | Q(ims_code__icontains=query)
                | Q(serial_no__icontains=query)
                | Q(ip_address__icontains=query)
                | Q(model__name__icontains=query)
                | Q(model__brand__name__icontains=query)
                | Q(department__name__icontains=query)
            )

        if limit_param and limit_param.isdigit():
            limit = max(1, min(int(limit_param), self.MAX_LIMIT))
            computers = computers[:limit]

        results = []
        for comp in computers:
            results.append(
                {
                    "id": comp.id,
                    "device_type": "Computer",
                    "host_name": comp.host_name or "",
                    "ims_code": comp.ims_code or "",
                    "model_name": comp.model.name if comp.model else "",
                    "brand_name": (
                        comp.model.brand.name
                        if (comp.model and comp.model.brand)
                        else ""
                    ),
                    "computer_type": comp.model.computer_type if comp.model else "",
                    "department_id": comp.department.id if comp.department else None,
                    "department_name": (
                        comp.department.name if comp.department else "IT"
                    ),
                    "ip_address": comp.ip_address or "",
                    "operating_system": comp.operating_system or "",
                    "processor": comp.processor or "",
                    "ram": comp.ram or "",
                    "storage_capacity": comp.storage_capacity or "",
                    "serial_no": comp.serial_no or "",
                }
            )

        return Response(results, status=status.HTTP_200_OK)


class PublicDepartmentListView(APIView):
    """Department names for the public report form, which is used without signing in."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "public_lookup"

    def get(self, request):
        departments = Department.objects.filter(is_deleted=False).order_by("name")
        return Response(list(departments.values("id", "name")), status=status.HTTP_200_OK)


class PublicIssueReportView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "public_write"

    def post(self, request):
        data = request.data
        host_name = data.get("host_name", "").strip()
        computer_id = data.get("computer_id")
        ims_code = data.get("ims_code", "").strip()
        reporter_name = data.get("reporter_name", "").strip()
        staff_code = data.get("staff_code", "").strip()
        reporter_phone = data.get("reporter_phone", "").strip()
        reporter_email = data.get("reporter_email", "").strip()
        department_id = data.get("department_id")
        issue_category = data.get("issue_category", "ERROR").strip().upper()
        urgency = data.get("urgency", "NORMAL").strip().upper()
        issue_description = data.get("description", "").strip()

        if not issue_description:
            return Response(
                {"error": "Issue description is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not reporter_name:
            return Response(
                {"error": "Reporter name is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Match computer if computer_id or host_name provided
        computer = None
        if computer_id:
            computer = Computer.objects.filter(id=computer_id).first()
        elif host_name:
            computer = Computer.objects.filter(host_name__iexact=host_name).first()

        department = None
        if department_id:
            department = Department.objects.filter(id=department_id).first()
        elif computer and computer.department:
            department = computer.department

        device_ims = (
            ims_code
            or (computer.ims_code if computer else "")
            or host_name
            or "Unspecified Device"
        )

        category_map = {
            "HARDWARE": "MAINTENANCE",
            "SOFTWARE": "SOFTWARE",
            "NETWORK": "NETWORK",
            "SECURITY": "SECURITY",
            "UPDATE": "UPDATE",
            "MAINTENANCE": "MAINTENANCE",
            "ERROR": "ERROR",
            "OTHER": "OTHER",
        }
        log_type = category_map.get(issue_category, "ERROR")

        desc = issue_description
        contact_info = []
        if staff_code:
            contact_info.append(f"Staff Code: {staff_code}")
        if reporter_phone:
            contact_info.append(f"Phone: {reporter_phone}")
        if reporter_email:
            contact_info.append(f"Email: {reporter_email}")
        if contact_info:
            desc = f"{issue_description}\n(Contact: {', '.join(contact_info)})"

        log = ComputerLog.objects.create(
            computer=computer,
            computer_ims=device_ims,
            log_type=log_type,
            description=desc,
            authorized_by=f"{reporter_name} (User Report)",
            performer_role="Help Desk User Submission",
            assigned_user=reporter_name,
            staff_code=staff_code or None,
            department=department,
            ip_address=(computer.ip_address if computer else None),
            action_source="Help Portal",
            resolution_status="UNRESOLVED",
            action_taken="",
        )

        return Response(
            {
                "message": "Issue reported successfully. IT administrators have been notified.",
                "log_id": log.log_id,
                "id": log.id,
                "log_date": log.log_date,
                "resolution_status": log.resolution_status,
            },
            status=status.HTTP_201_CREATED,
        )


class DisposalRecordViewSet(ModelViewSet):
    """CRUD for hardware disposal records."""

    serializer_class = DisposalRecordSerializer
    permission_classes = [CanDeleteIfSuperUser]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    search_fields = [
        "disposal_id",
        "asset_name",
        "asset_ims_code",
        "asset_serial_no",
        "approved_by",
        "notes",
    ]
    filterset_fields = [
        "asset_type",
        "disposal_method",
        "disposal_reason",
        "data_sanitized",
    ]
    ordering_fields = ["disposal_date", "created_at", "salvage_value"]
    ordering = ["-disposal_date"]

    def get_queryset(self):
        return DisposalRecord.objects.filter(is_deleted=False).select_related(
            "computer",
            "printer",
            "department",
            "computer__model",
            "computer__model__brand",
            "computer__department",
            "computer__vendor",
            "printer__model",
            "printer__model__brand",
            "printer__department",
            "printer__vendor",
        )


class PublicTrackIssueView(APIView):
    """
    Unauthenticated endpoint to look up issue logs by staff code (or legacy name and phone).

    POST /api/public/track-issue/
    Body: { "staff_code": "..." } OR { "name": "...", "phone": "..." }

    Matches logs where:
      - If staff_code is provided: matches staff_code (case-insensitive) or description containing the staff code
      - Else (legacy): matches name and phone simultaneously
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "public_lookup"

    def get(self, request):
        return self._handle_track(request, request.query_params)

    def post(self, request):
        data = request.data if request.data else request.query_params
        return self._handle_track(request, data)

    def _handle_track(self, request, data):
        staff_code = (
            data.get("staff_code") or request.query_params.get("staff_code") or ""
        ).strip()
        name = (data.get("name") or request.query_params.get("name") or "").strip()
        phone = (data.get("phone") or request.query_params.get("phone") or "").strip()

        if len(staff_code) > 50 or len(name) > 150 or len(phone) > 30:
            return Response(
                {"error": "Input exceeds maximum allowed length."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if staff_code:
            clean_code = staff_code.strip()
            # Match staff_code column exactly, or legacy description with exact boundary
            code_regex = rf"Staff Code:\s*{re.escape(clean_code)}(?=[,\)\r\n\s]|$)"
            qs = (
                ComputerLog.objects.filter(is_deleted=False)
                .filter(
                    Q(staff_code__iexact=clean_code)
                    | (
                        (Q(staff_code__isnull=True) | Q(staff_code=""))
                        & Q(description__iregex=code_regex)
                    )
                )
                .select_related("computer", "department")
                .order_by("-log_date")
            )
        elif name or phone:
            if not name:
                return Response(
                    {"error": "Name is required when tracking without staff code."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not phone:
                return Response(
                    {
                        "error": "Phone number is required when tracking without staff code."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Name condition: matches assigned_user or authorized_by
            name_condition = (
                Q(assigned_user__iexact=name)
                | Q(authorized_by__iexact=name)
                | Q(authorized_by__icontains=name)
            )

            # Phone condition: matches the phone number in description
            clean_phone = phone.strip()
            phone_regexes = [rf"Phone:\s*{re.escape(clean_phone)}(?:\D|$)"]
            phone_digits = "".join(c for c in clean_phone if c.isdigit())
            if phone_digits and phone_digits != clean_phone:
                phone_regexes.append(rf"Phone:\s*{re.escape(phone_digits)}(?:\D|$)")

            phone_tag_q = Q()
            for pat in phone_regexes:
                phone_tag_q |= Q(description__iregex=pat)

            phone_fallback = ~Q(description__icontains="Phone:") & (
                Q(description__iregex=rf"(?:^|\D){re.escape(clean_phone)}(?:\D|$)")
                | Q(description__icontains=clean_phone)
            )

            phone_condition = phone_tag_q | phone_fallback

            qs = (
                ComputerLog.objects.filter(is_deleted=False)
                .filter(name_condition & phone_condition)
                .select_related("computer", "department")
                .order_by("-log_date")
            )
        else:
            return Response(
                {"error": "Staff code is required."}, status=status.HTTP_400_BAD_REQUEST
            )

        if not qs.exists():
            return Response([], status=status.HTTP_200_OK)

        results = []
        for log in qs:
            # Determine resolver name:
            # - UNRESOLVED  → None  (frontend shows "N/A")
            # - IN_PROGRESS / RESOLVED / REFERRED_TO_DISPOSAL → authorized_by stripped of " (User Report)"
            resolver_name = None
            if log.resolution_status != "UNRESOLVED":
                raw = log.authorized_by or ""
                resolver_name = raw.replace("(User Report)", "").strip() or None

            # Determine staff / reporter name:
            raw_staff = (log.assigned_user or "").strip()
            if not raw_staff and log.authorized_by:
                raw_staff = log.authorized_by.replace("(User Report)", "").strip()
            else:
                raw_staff = raw_staff.replace("(User Report)", "").strip()
            staff_name = raw_staff or None

            # Fallback staff code if legacy log
            code = log.staff_code
            if not code and log.description:
                match = re.search(
                    r"Staff Code:\s*([^,\)\r\n\s]+)", log.description, re.IGNORECASE
                )
                if match:
                    code = match.group(1).strip()

            # Prefer the linked computer's live host_name / ip_address, fall back to log-level fields
            host = (
                (log.computer.host_name if log.computer else None)
                or log.computer_ims
                or None
            )
            ip = (
                (log.computer.ip_address if log.computer else None)
                or log.ip_address
                or None
            )

            results.append(
                {
                    "id": log.id,
                    "log_id": log.log_id,
                    "staff_code": code,
                    "staff_name": staff_name,
                    "reporter_name": staff_name,
                    "department_name": log.department.name if log.department else None,
                    "log_date": log.log_date.isoformat() if log.log_date else None,
                    "host_name": host,
                    "ip_address": str(ip) if ip else None,
                    "log_type": log.log_type,
                    "description": log.description,
                    "resolution_status": log.resolution_status,
                    "resolver_name": resolver_name,
                }
            )

        return Response(results, status=status.HTTP_200_OK)


class PublicStaffLookupView(APIView):
    """
    Unauthenticated endpoint to look up the latest reporter name, department, phone, and email
    associated with a staff_code from previously reported issues.

    GET /api/public/staff-lookup/?staff_code=...
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_scope = "public_lookup"

    def get(self, request):
        staff_code = request.query_params.get("staff_code", "").strip()
        if not staff_code or len(staff_code) < 2 or len(staff_code) > 50:
            return Response(
                {"error": "A valid staff_code (2-50 characters) is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 1. First look up directly by staff_code column (exact, case-insensitive)
        latest_log = (
            ComputerLog.objects.filter(is_deleted=False, staff_code__iexact=staff_code)
            .select_related("department")
            .order_by("-log_date", "-id")
            .first()
        )

        # 2. If not found in staff_code column, check legacy records where staff_code was null/blank
        # and stored only in the description block: "Staff Code: <code>"
        if not latest_log:
            code_regex = rf"Staff Code:\s*{re.escape(staff_code)}(?=[,\)\r\n\s]|$)"
            legacy_logs = (
                ComputerLog.objects.filter(is_deleted=False)
                .filter(Q(staff_code__isnull=True) | Q(staff_code=""))
                .filter(Q(description__iregex=code_regex))
                .select_related("department")
                .order_by("-log_date", "-id")
            )

            for candidate in legacy_logs[:5]:
                match = re.search(
                    r"Staff Code:\s*([^,\)\r\n\s]+)",
                    candidate.description or "",
                    re.IGNORECASE,
                )
                if match and match.group(1).strip().lower() == staff_code.lower():
                    latest_log = candidate
                    break

        if not latest_log:
            return Response({"found": False}, status=status.HTTP_200_OK)

        # Safety check: ensure staff_code matches exactly
        matched_code = (latest_log.staff_code or "").strip()
        if not matched_code:
            match = re.search(
                r"Staff Code:\s*([^,\)\r\n\s]+)",
                latest_log.description or "",
                re.IGNORECASE,
            )
            if match:
                matched_code = match.group(1).strip()

        if matched_code.lower() != staff_code.lower():
            return Response({"found": False}, status=status.HTTP_200_OK)

        # Clean name
        raw_name = latest_log.assigned_user or latest_log.authorized_by or ""
        clean_name = raw_name.replace("(User Report)", "").strip()

        # Extract phone & email from description if present
        phone = None
        email = None
        desc = latest_log.description or ""
        phone_match = re.search(r"Phone:\s*([^\s,)]+)", desc, re.IGNORECASE)
        if phone_match:
            phone = phone_match.group(1).strip()
        email_match = re.search(r"Email:\s*([^\s,)]+)", desc, re.IGNORECASE)
        if email_match:
            email = email_match.group(1).strip()

        return Response(
            {
                "found": True,
                "staff_code": matched_code,
                "reporter_name": clean_name or None,
                "department_id": (
                    latest_log.department_id if latest_log.department else None
                ),
                "department_name": (
                    latest_log.department.name if latest_log.department else None
                ),
                "phone": phone,
                "email": email,
            },
            status=status.HTTP_200_OK,
        )


# Systems, infrastructure, backup, and DR APIs

class TrackEditsMixin:
    """Stamps `InventoryEdit` when an update actually changes the record."""

    edit_target = None  # InventoryEdit field name: "application" or "server"

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        with transaction.atomic():
            instance = serializer.save()
            if self.get_serializer(instance).data == before:
                return
            instance.edit_info, _ = InventoryEdit.objects.update_or_create(
                **{self.edit_target: instance},
                defaults={"edited_by": self.request.user, "edited_at": timezone.now()},
            )


def systems_viewset(model, serializer_class, search_fields=(), filter_fields=(), ordering_fields=(), select_related=(), ordering=None, edit_target=None):
    attrs = {
        "queryset": model.objects.all(),
        "serializer_class": serializer_class,
        "permission_classes": [IsITDepartmentStaff, CanDeleteIfSuperUser],
        "filter_backends": [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter],
        "search_fields": list(search_fields),
        "filterset_fields": list(filter_fields),
        "ordering_fields": list(ordering_fields),
    }
    if ordering:
        attrs["ordering"] = ordering
    if select_related:
        attrs["get_queryset"] = lambda self: model.objects.select_related(*select_related).all()
    bases = (ModelViewSet,)
    if edit_target:
        attrs["edit_target"] = edit_target
        bases = (TrackEditsMixin, ModelViewSet)
    return type(f"{model.__name__}ViewSet", bases, attrs)


SoftwareViewSet = systems_viewset(Software, SoftwareSerializer, ('name', 'type'), ('type', 'is_open_source'), ('name', 'purchase_date'))
SoftwareVersionViewSet = systems_viewset(SoftwareVersion, SoftwareVersionSerializer, ('version_number', 'software__name', 'status'), ('software', 'status'), ('version_number', 'release_date', 'end_of_support_date'))
LicenseViewSet = systems_viewset(License, LicenseSerializer, ('software__name', 'license_type', 'status'), ('software', 'vendor', 'license_type', 'status'), ('expiry_date', 'fiscal_year', 'seat_count'), ('software', 'vendor'), '-expiry_date')
ProjectViewSet = systems_viewset(Project, ProjectSerializer, ('name',), (), ('name',))
ApplicationViewSet = systems_viewset(Application, ApplicationSerializer, ('name', 'business_criticality', 'profile__application_code', 'profile__server_name', 'profile__hostname'), ('business_criticality',), ('name', 'business_criticality'), ('profile', 'edit_info__edited_by'), edit_target='application')
DataCenterViewSet = systems_viewset(DataCenter, DataCenterSerializer, ('name', 'location'), (), ('name', 'location'))
StaffViewSet = systems_viewset(Staff, StaffSerializer, ('staff_code', 'name', 'role'), ('department', 'role'), ('name', 'staff_code'), ('department',))
ApprovalViewSet = systems_viewset(Approval, ApprovalSerializer, ('subject_type', 'decision'), ('subject_type', 'decision', 'requested_by', 'approved_by'), ('decided_at', 'decision'), ('requested_by', 'approved_by'), '-decided_at')
AuditLogViewSet = systems_viewset(AuditLog, AuditLogSerializer, ('entity_type', 'action'), ('entity_type', 'action', 'staff'), ('logged_at', 'entity_id'), ('staff',), '-logged_at')
ServerViewSet = systems_viewset(Server, ServerSerializer, ('ims_code', 'name', 'hosting_type', 'server_type', 'provider', 'operating_system', 'environment', 'status'), ('department', 'vendor', 'server_type', 'environment', 'status'), ('name', 'ims_code', 'status', 'environment'), ('department', 'vendor', 'edit_info__edited_by'), 'name', edit_target='server')
RepositoryViewSet = systems_viewset(Repository, RepositorySerializer, ('name', 'url', 'hosting_provider', 'visibility', 'status'), ('department', 'vendor', 'visibility', 'status'), ('name', 'last_commit_date', 'status'), ('department', 'vendor'), 'name')
ProjectRepositoryViewSet = systems_viewset(ProjectRepository, ProjectRepositorySerializer, ('project__name', 'repository__name'), ('project', 'repository'), ('project', 'repository'), ('project', 'repository'))
DeploymentViewSet = systems_viewset(Deployment, DeploymentSerializer, ('repository__name', 'server__name'), ('repository', 'server'), ('deployed_date',), ('repository', 'server'), '-deployed_date')
IpAddressViewSet = systems_viewset(IpAddress, IpAddressSerializer, ('address', 'ip_type'), ('server', 'ip_type'), ('assigned_date', 'released_date'), ('server',), '-assigned_date')
AccessGrantViewSet = systems_viewset(AccessGrant, AccessGrantSerializer, ('account_name', 'access_level'), ('repository', 'server', 'vendor'), ('account_name', 'access_level', 'revoked_date'), ('repository', 'server', 'vendor'))
ApiViewSet = systems_viewset(Api, ApiSerializer, ('name', 'base_url', 'version', 'environment', 'provider_type', 'direction', 'exposure', 'auth_method', 'status'), ('department', 'vendor', 'repository', 'server', 'environment', 'status'), ('name', 'status', 'deprecation_date'), ('department', 'vendor', 'repository', 'server'), 'name')
ApiConsumerViewSet = systems_viewset(ApiConsumer, ApiConsumerSerializer, ('external_consumer', 'api__name'), ('api', 'repository', 'server'), (), ('api', 'repository', 'server'))
ResourceSnapshotViewSet = systems_viewset(ResourceSnapshot, ResourceSnapshotSerializer, ('server__name', 'computer__host_name'), ('server', 'computer'), ('collected_at', 'mounted_used_bytes', 'ram_used_mb'), ('server', 'computer'), '-collected_at')
InstallationViewSet = systems_viewset(Installation, InstallationSerializer, ('server__name', 'software_version__version_number', 'compliance_status'), ('server', 'software_version', 'license', 'compliance_status'), ('install_date', 'uninstall_date'), ('server', 'software_version', 'license', 'installed_by'), '-install_date')
InstallationHistoryViewSet = systems_viewset(InstallationHistory, InstallationHistorySerializer, ('change_type', 'installation__server__name', 'to_version__software__name'), ('installation', 'change_type'), ('changed_at',), ('installation', 'from_version', 'to_version'), '-changed_at')
SupportVisitViewSet = systems_viewset(SupportVisit, SupportVisitSerializer, ('visitor_name', 'visit_type', 'reason'), ('vendor', 'staff', 'visit_type'), ('started_at', 'ended_at'), ('vendor', 'staff'), '-started_at')
BackupRecordViewSet = systems_viewset(BackupRecord, BackupRecordSerializer, ('application__name', 'backup_type', 'backup_category', 'destination', 'offsite_status', 'immutable_status'), ('server', 'application', 'responsible_officer', 'backup_category', 'offsite_status', 'immutable_status'), ('next_review_date', 'backup_frequency'), ('server', 'application', 'responsible_officer'), '-next_review_date')
BackupRunViewSet = systems_viewset(BackupRun, BackupRunSerializer, ('status', 'failure_details'), ('backup_record', 'status'), ('started_at', 'size_gb'), ('backup_record',), '-started_at')
RestoreTestViewSet = systems_viewset(RestoreTest, RestoreTestSerializer, ('result', 'remarks'), ('backup_record', 'result'), ('tested_at',), ('backup_record',), '-tested_at')
DrSetupViewSet = systems_viewset(DrSetup, DrSetupSerializer, ('application__name', 'replication_method'), ('application', 'primary_dc', 'dr_dc', 'primary_server', 'dr_server'), ('application', 'replication_method'), ('application', 'primary_dc', 'dr_dc', 'primary_server', 'dr_server'))
DrIssueViewSet = systems_viewset(DrIssue, DrIssueSerializer, ('description', 'status', 'remarks'), ('dr_setup', 'status', 'responsible_officer'), ('target_resolution_date', 'resolved_date'), ('dr_setup', 'responsible_officer'), '-target_resolution_date')
DrDrillViewSet = systems_viewset(DrDrill, DrDrillSerializer, ('result', 'remarks'), ('dr_setup', 'result'), ('drill_date', 'rto_actual_min'), ('dr_setup',), '-drill_date')
DrStatusLogViewSet = systems_viewset(DrStatusLog, DrStatusLogSerializer, ('primary_site_status', 'dr_site_status', 'sync_status', 'failover_readiness'), ('dr_setup', 'sync_status', 'failover_readiness'), ('checked_at', 'replication_lag_sec'), ('dr_setup',), '-checked_at')


class SystemsSummaryView(APIView):
    """Fourteen systems and DR indicators used by the Dashboard Excel view."""

    permission_classes = [IsITDepartmentStaff]

    def get(self, request):
        now = timezone.now()
        today = timezone.localdate()
        current_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        previous_month_end = current_month_start - timedelta(microseconds=1)
        previous_month_start = previous_month_end.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

        latest_snapshot_by_target = {}
        for snapshot in ResourceSnapshot.objects.select_related('server', 'computer').order_by('-collected_at'):
            target_key = ('server', snapshot.server_id) if snapshot.server_id else ('computer', snapshot.computer_id)
            latest_snapshot_by_target.setdefault(target_key, snapshot)
        latest_snapshots = list(latest_snapshot_by_target.values())

        over_storage = sum(1 for s in latest_snapshots if s.mounted_total_bytes and s.mounted_used_bytes / s.mounted_total_bytes > 0.80)
        over_ram = sum(1 for s in latest_snapshots if s.ram_total_mb and s.ram_used_mb / s.ram_total_mb > 0.85)

        runs = BackupRun.objects.all()
        current_runs = runs.filter(started_at__gte=current_month_start)
        total_runs = current_runs.count()
        successful_runs = current_runs.filter(status__iexact='SUCCESS').count()
        backup_success = round(successful_runs * 100 / total_runs, 2) if total_runs else 0

        previous_runs = runs.filter(started_at__gte=previous_month_start, started_at__lte=previous_month_end)
        previous_total = previous_runs.count()
        previous_success = previous_runs.filter(status__iexact='SUCCESS').count()
        previous_backup_success = round(previous_success * 100 / previous_total, 2) if previous_total else 0

        dr_setups = DrSetup.objects.count()
        latest_synced = 0
        for setup in DrSetup.objects.all():
            latest = setup.status_logs.order_by('-checked_at').first()
            if latest and latest.sync_status.upper() == 'SYNCED':
                latest_synced += 1
        sync_compliance = round(latest_synced * 100 / dr_setups, 2) if dr_setups else 0

        previous_synced = 0
        for setup in DrSetup.objects.all():
            latest = setup.status_logs.filter(checked_at__gte=previous_month_start, checked_at__lte=previous_month_end).order_by('-checked_at').first()
            if latest and latest.sync_status.upper() == 'SYNCED':
                previous_synced += 1
        previous_sync_compliance = round(previous_synced * 100 / dr_setups, 2) if dr_setups else 0

        # Applications carry their own status in the system inventory, so they count as systems too.
        operational_systems = Server.objects.filter(status__iregex=r'^(active|healthy|operational)$').count()
        operational_systems += Application.objects.filter(profile__system_status__iexact='HEALTHY').count()
        systems_warning = sum(
            1
            for s in latest_snapshots
            if (
                (s.mounted_total_bytes and s.mounted_used_bytes / s.mounted_total_bytes >= 0.80)
                or (s.ram_total_mb and s.ram_used_mb / s.ram_total_mb >= 0.85)
            )
        )
        systems_warning += DrStatusLog.objects.filter(sync_status__iexact='WARNING').count()
        systems_warning += Application.objects.filter(profile__system_status__iexact='WARNING').count()

        systems_critical = sum(
            1
            for s in latest_snapshots
            if (
                (s.mounted_total_bytes and s.mounted_used_bytes / s.mounted_total_bytes >= 0.95)
                or (s.ram_total_mb and s.ram_used_mb / s.ram_total_mb >= 0.95)
            )
        )
        systems_critical += DrStatusLog.objects.filter(sync_status__iexact='CRITICAL').count()

        critical_issues = DrIssue.objects.filter(status__iexact='OPEN').filter(description__icontains='CRITICAL').count()
        critical_issues += ComputerLog.objects.filter(is_deleted=False, resolution_status__in=['UNRESOLVED', 'IN_PROGRESS']).filter(description__icontains='CRITICAL').count()

        pending_maintenance = Approval.objects.filter(decision__iexact='PENDING').count()
        pending_maintenance += ComputerLog.objects.filter(is_deleted=False, log_type='MAINTENANCE', resolution_status__in=['UNRESOLVED', 'IN_PROGRESS']).count()

        overdue_items = DrIssue.objects.filter(status__iexact='OPEN', target_resolution_date__lt=today).count()

        critical_incidents = critical_issues + systems_critical
        systems_with_critical_issues = critical_incidents + Application.objects.filter(
            profile__system_status__iexact='CRITICAL'
        ).count()

        drill_review_start = today - timedelta(days=90)
        passing_drills = DrSetup.objects.filter(
            drills__drill_date__gte=drill_review_start,
            drills__result__iexact='PASS',
        ).distinct().count()
        drill_compliance = round(passing_drills * 100 / dr_setups, 2) if dr_setups else 0

        previous_review_start = drill_review_start - timedelta(days=90)
        previous_passing_drills = DrSetup.objects.filter(
            drills__drill_date__gte=previous_review_start,
            drills__drill_date__lt=drill_review_start,
            drills__result__iexact='PASS',
        ).distinct().count()
        previous_drill_compliance = round(previous_passing_drills * 100 / dr_setups, 2) if dr_setups else 0

        def indicator(name, current, previous, status, remarks):
            return {"name": name, "current_value": current, "previous_month": previous, "status": status, "remarks": remarks}

        indicators = [
            indicator("TOTAL APPLICATIONS", Application.objects.count(), Application.objects.count(), "INFO", "Applications in the system inventory."),
            indicator("TOTAL PRODUCTION SERVERS", Server.objects.filter(environment__iexact='production').count(), Server.objects.filter(environment__iexact='production').count(), "INFO", "Servers configured for production."),
            indicator("TOTAL VIRTUAL MACHINES", Server.objects.filter(server_type__iexact='VM').count(), Server.objects.filter(server_type__iexact='VM').count(), "INFO", "Virtual servers in the infrastructure inventory."),
            indicator("OPERATIONAL SYSTEMS", operational_systems, operational_systems, "HEALTHY" if operational_systems else "WARNING", "Healthy applications and servers with active, healthy, or operational status."),
            indicator("SYSTEMS WITH CRITICAL ISSUES", systems_with_critical_issues, systems_with_critical_issues, "CRITICAL" if systems_with_critical_issues else "HEALTHY", "Critical applications, snapshots, DR status, or open critical incidents."),
            indicator("SYSTEMS WITH WARNING STATUS", systems_warning, systems_warning, "WARNING" if systems_warning else "HEALTHY", "Applications, latest snapshots, or DR logs in warning range."),
            indicator("BACKUP SUCCESS RATE (%)", backup_success, previous_backup_success, "HEALTHY" if backup_success >= 95 else ("WARNING" if backup_success >= 80 else "CRITICAL"), "Successful backup runs in the current month."),
            indicator("DR SYNCHRONIZATION COMPLIANCE (%)", sync_compliance, previous_sync_compliance, "HEALTHY" if sync_compliance >= 95 else ("WARNING" if sync_compliance >= 80 else "CRITICAL"), "Latest DR status per setup."),
            indicator("SYSTEMS WITH STORAGE ABOVE 80%", over_storage, over_storage, "CRITICAL" if over_storage else "HEALTHY", "Systems with latest mounted disk utilization above 80%."),
            indicator("SYSTEMS WITH RAM ABOVE 85%", over_ram, over_ram, "CRITICAL" if over_ram else "HEALTHY", "Systems with latest RAM utilization above 85%."),
            indicator("OPEN CRITICAL INCIDENTS", critical_incidents, critical_incidents, "CRITICAL" if critical_incidents else "HEALTHY", "Open critical DR and unresolved critical computer logs."),
            indicator("PENDING MAINTENANCE ACTIVITIES", pending_maintenance, pending_maintenance, "WARNING" if pending_maintenance else "HEALTHY", "Pending approvals and unresolved maintenance logs."),
            indicator("OVERDUE ACTION ITEMS", overdue_items, overdue_items, "CRITICAL" if overdue_items else "HEALTHY", "Open DR issues past their target resolution date."),
            indicator("DR DRILL COMPLIANCE", drill_compliance, previous_drill_compliance, "HEALTHY" if drill_compliance >= 95 else ("WARNING" if drill_compliance >= 80 else "CRITICAL"), "Passing DR drills in the last 90 days."),
        ]
        return Response({"indicators": indicators, "updated_at": now.isoformat()}, status=status.HTTP_200_OK)
