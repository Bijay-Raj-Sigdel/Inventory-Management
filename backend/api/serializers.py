from rest_framework import serializers
from django.core.exceptions import ObjectDoesNotExist
from django.utils import timezone
from inventory.utils import get_or_create_vendor
from inventory.models import (
    Brand,
    Computer,
    ComputerModel,
    Department,
    Printer,
    PrinterModel,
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


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = "__all__"


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = "__all__"


class ComputerModelSerializer(serializers.ModelSerializer):
    brand = BrandSerializer(read_only=True)
    brand_id = serializers.PrimaryKeyRelatedField(
        queryset=Brand.objects.all(), source="brand", write_only=True, required=False
    )

    class Meta:
        model = ComputerModel
        fields = "__all__"


class VendorDetailsMixin(serializers.Serializer):
    """
    Exposes the linked vendor's details as flat fields. Writing `vendor_name` links
    the vendor with that name; the other fields only describe a vendor created by it.
    """

    # Serializer field name -> Vendor field name
    VENDOR_FIELDS = {
        "vendor_name": "name",
        "contact_person": "contact_person",
        "office_address": "office_address",
        "phone": "phone",
        "vendor_email": "email",
    }

    vendor_name = serializers.CharField(max_length=200, required=False, allow_null=True, allow_blank=True, write_only=True)
    contact_person = serializers.CharField(max_length=100, required=False, allow_null=True, allow_blank=True, write_only=True)
    office_address = serializers.CharField(max_length=200, required=False, allow_null=True, allow_blank=True, write_only=True)
    phone = serializers.CharField(max_length=30, required=False, allow_null=True, allow_blank=True, write_only=True)
    vendor_email = serializers.EmailField(max_length=254, required=False, allow_null=True, allow_blank=True, write_only=True)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for field, vendor_field in self.VENDOR_FIELDS.items():
            data[field] = getattr(instance.vendor, vendor_field, None)
        return data

    def _link_vendor(self, validated_data):
        details = {
            vendor_field: validated_data.pop(field)
            for field, vendor_field in self.VENDOR_FIELDS.items()
            if field in validated_data
        }
        if "name" in details:
            validated_data["vendor"] = get_or_create_vendor(
                details.pop("name"), **{key: value or None for key, value in details.items()}
            )
        return validated_data

    def create(self, validated_data):
        return super().create(self._link_vendor(validated_data))

    def update(self, instance, validated_data):
        return super().update(instance, self._link_vendor(validated_data))


class ComputerSerializer(VendorDetailsMixin, serializers.ModelSerializer):
    model = ComputerModelSerializer(read_only=True)
    department = DepartmentSerializer(read_only=True)
    model_id = serializers.PrimaryKeyRelatedField(
        queryset=ComputerModel.objects.all(),
        source="model",
        write_only=True,
        required=False,
        allow_null=True,
    )
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        source="department",
        write_only=True,
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Computer
        fields = "__all__"


class PrinterModelSerializer(serializers.ModelSerializer):
    brand = BrandSerializer(read_only=True)
    brand_id = serializers.PrimaryKeyRelatedField(
        queryset=Brand.objects.all(), source="brand", write_only=True, required=False
    )

    class Meta:
        model = PrinterModel
        fields = "__all__"


class PrinterSerializer(VendorDetailsMixin, serializers.ModelSerializer):
    model = PrinterModelSerializer(read_only=True)
    department = DepartmentSerializer(read_only=True)
    model_id = serializers.PrimaryKeyRelatedField(
        queryset=PrinterModel.objects.all(),
        source="model",
        write_only=True,
        required=False,
        allow_null=True,
    )
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        source="department",
        write_only=True,
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Printer
        fields = "__all__"


from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    role = serializers.SerializerMethodField()
    department_name = serializers.SerializerMethodField()
    last_login_formatted = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "is_staff",
            "is_superuser",
            "is_active",
            "last_login",
            "last_login_formatted",
            "role",
            "department_name",
            "status",
            "password",
        ]

    def validate_password(self, value):
        if value:
            user = self.instance
            if not user:
                username = self.initial_data.get("username")
                email = self.initial_data.get("email")
                first_name = self.initial_data.get("first_name")
                last_name = self.initial_data.get("last_name")
                user = User(
                    username=username,
                    email=email,
                    first_name=first_name,
                    last_name=last_name,
                )
            try:
                validate_password(value, user=user)
            except DjangoValidationError as e:
                raise serializers.ValidationError(list(e.messages))
        elif not self.instance:
            raise serializers.ValidationError("Password is required for user creation.")
        return value

    def get_role(self, obj):
        if obj.is_superuser:
            return "Super Admin"
        return "IT Support"

    def get_department_name(self, obj):
        return "IT"

    def get_status(self, obj):
        return "ACTIVE" if obj.is_active else "INACTIVE"

    def get_last_login_formatted(self, obj):
        if obj.last_login:
            local_dt = timezone.localtime(obj.last_login)
            return local_dt.strftime("%d %b %Y, %I:%M %p")
        if obj.date_joined:
            local_dt = timezone.localtime(obj.date_joined)
            return local_dt.strftime("%d %b %Y, %I:%M %p")
        return None

    def create(self, validated_data):
        request = self.context.get("request")
        if request and not (request.user and request.user.is_superuser):
            raise serializers.ValidationError(
                {"detail": "Only Super Admin is authorized to create user accounts."}
            )

        password = validated_data.pop("password", None)
        role = self.initial_data.get("role")
        if role == "Super Admin":
            validated_data["is_superuser"] = True
            validated_data["is_staff"] = True
        else:
            validated_data["is_superuser"] = False
            validated_data["is_staff"] = True

        status = self.initial_data.get("status")
        if status == "INACTIVE":
            validated_data["is_active"] = False
        else:
            validated_data["is_active"] = True

        if not password:
            raise serializers.ValidationError(
                {"password": "Password is required for user creation."}
            )
        user = User.objects.create(**validated_data)
        user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        request = self.context.get("request")
        is_requesting_superuser = bool(
            request and request.user and request.user.is_superuser
        )

        password = validated_data.pop("password", None)
        if (
            not password
            and "password" in self.initial_data
            and self.initial_data.get("password")
        ):
            password = self.initial_data.get("password")

        role = self.initial_data.get("role")
        status = self.initial_data.get("status")

        # 1. Non-superusers CANNOT change role, status, or username
        if not is_requesting_superuser:
            current_role = "Super Admin" if instance.is_superuser else "IT Support"
            if role and role != current_role:
                raise serializers.ValidationError(
                    {"role": "Only Super Admin is authorized to change user roles."}
                )

            current_status = "ACTIVE" if instance.is_active else "INACTIVE"
            if status and status != current_status:
                raise serializers.ValidationError(
                    {
                        "status": "Only Super Admin is authorized to change account status."
                    }
                )

            if (
                "username" in validated_data
                and validated_data["username"] != instance.username
            ):
                raise serializers.ValidationError(
                    {"username": "Only Super Admin is authorized to change usernames."}
                )

            # Prevent elevation or tampering via direct field submission
            validated_data.pop("is_superuser", None)
            validated_data.pop("is_staff", None)
            validated_data.pop("is_active", None)
        else:
            # 2. Super Admin is making updates: Protect the last active Super Admin
            new_is_superuser = instance.is_superuser
            if role:
                new_is_superuser = role == "Super Admin"
            elif "is_superuser" in validated_data:
                new_is_superuser = bool(validated_data["is_superuser"])

            new_is_active = instance.is_active
            if status:
                new_is_active = status != "INACTIVE"
            elif "is_active" in validated_data:
                new_is_active = bool(validated_data["is_active"])

            # If user is currently an active superuser, and will no longer be an active superuser
            if (
                instance.is_superuser
                and instance.is_active
                and (not new_is_superuser or not new_is_active)
            ):
                remaining_superadmins = (
                    User.objects.filter(is_superuser=True, is_active=True)
                    .exclude(pk=instance.pk)
                    .count()
                )
                if remaining_superadmins == 0:
                    raise serializers.ValidationError(
                        {
                            "detail": "Cannot demote or deactivate the last active Super Admin account."
                        }
                    )

            if role:
                if role == "Super Admin":
                    instance.is_superuser = True
                    instance.is_staff = True
                else:
                    instance.is_superuser = False
                    instance.is_staff = True

            if status:
                instance.is_active = status != "INACTIVE"

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if password:
            instance.set_password(password)

        instance.save()
        return instance


class ComputerLogSerializer(serializers.ModelSerializer):
    computer = ComputerSerializer(read_only=True)
    department = DepartmentSerializer(read_only=True)
    computer_id = serializers.PrimaryKeyRelatedField(
        queryset=Computer.objects.all(),
        source="computer",
        write_only=True,
        required=False,
        allow_null=True,
    )
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        source="department",
        write_only=True,
        required=False,
        allow_null=True,
    )
    log_date_formatted = serializers.SerializerMethodField()
    display_ims = serializers.SerializerMethodField()
    authorized_by_initials = serializers.SerializerMethodField()

    class Meta:
        model = ComputerLog
        fields = "__all__"

    def get_log_date_formatted(self, obj):
        if obj.log_date:
            local_dt = timezone.localtime(obj.log_date)
            return local_dt.strftime("%d %b %Y, %I:%M %p")
        return None

    def get_display_ims(self, obj):
        if obj.computer_ims:
            return obj.computer_ims
        if obj.computer and obj.computer.ims_code:
            return obj.computer.ims_code
        if obj.computer and obj.computer.host_name:
            return obj.computer.host_name
        return "General Log"

    def get_authorized_by_initials(self, obj):
        name = obj.authorized_by or "Admin"
        parts = name.strip().split()
        if len(parts) >= 2:
            return f"{parts[0][0]}{parts[-1][0]}".upper()
        return name[:2].upper()


class DisposalRecordSerializer(serializers.ModelSerializer):
    computer = ComputerSerializer(read_only=True)
    printer = PrinterSerializer(read_only=True)
    department = DepartmentSerializer(read_only=True)
    computer_id = serializers.PrimaryKeyRelatedField(
        queryset=Computer.objects.all(),
        source="computer",
        write_only=True,
        required=False,
        allow_null=True,
    )
    printer_id = serializers.PrimaryKeyRelatedField(
        queryset=Printer.objects.all(),
        source="printer",
        write_only=True,
        required=False,
        allow_null=True,
    )
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        source="department",
        write_only=True,
        required=False,
        allow_null=True,
    )
    disposal_date_formatted = serializers.SerializerMethodField()

    class Meta:
        model = DisposalRecord
        fields = "__all__"

    def get_disposal_date_formatted(self, obj):
        if obj.disposal_date:
            return obj.disposal_date.strftime("%d %b %Y")
        return None


# Systems inventory and operations serializers
class SoftwareSerializer(serializers.ModelSerializer):
    class Meta:
        model = Software
        fields = "__all__"


class SoftwareVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = SoftwareVersion
        fields = "__all__"


class LicenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = License
        fields = "__all__"

    def validate(self, attrs):
        license_type = attrs.get("license_type", getattr(self.instance, "license_type", None))
        vendor = attrs.get("vendor", getattr(self.instance, "vendor", None))
        decommissioned_date = attrs.get("decommissioned_date", getattr(self.instance, "decommissioned_date", None))
        seat_count = attrs.get("seat_count", getattr(self.instance, "seat_count", None))
        if license_type == "purchased" and vendor is None:
            raise serializers.ValidationError({"vendor": "Vendor is required for purchased licenses."})

        if self.instance:
            live_install_count = Installation.objects.filter(
                license=self.instance, uninstall_date__isnull=True
            ).count()
            if decommissioned_date is not None and live_install_count:
                raise serializers.ValidationError({"decommissioned_date": f"Licence still has {live_install_count} live installations."})
            if seat_count is not None and live_install_count > seat_count:
                raise serializers.ValidationError({"seat_count": f"Seat count is below the {live_install_count} live installations."})
        return attrs


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = "__all__"


class EditInfoMixin(serializers.Serializer):
    """Exposes when a record was last edited and by whom (null when never edited)."""

    edited_at = serializers.SerializerMethodField()
    edited_by = serializers.SerializerMethodField()

    def get_edited_at(self, obj):
        info = getattr(obj, "edit_info", None)
        return info.edited_at.isoformat() if info else None

    def get_edited_by(self, obj):
        info = getattr(obj, "edit_info", None)
        if not info or not info.edited_by:
            return None
        return info.edited_by.get_full_name() or info.edited_by.username


class ApplicationSerializer(EditInfoMixin, serializers.ModelSerializer):
    PROFILE_FIELDS = (
        "application_code",
        "business_function",
        "application_owner",
        "technical_focal_person",
        "environment",
        "server_name",
        "hostname",
        "vm_name",
        "vm_host",
        "operating_system",
        "os_version",
        "primary_dc",
        "dr_site",
        "internal_ip",
        "public_ip",
        "cpu_vcpu",
        "total_ram_gb",
        "total_storage_gb",
        "used_storage_gb",
        "database_type",
        "application_version",
        "dependencies",
        "fallback_system",
        "vendor_name",
        "support_contract_expiry",
        "production_go_live_date",
        "last_review_date",
        "system_status",
        "remarks",
    )

    business_criticality = serializers.CharField(
        max_length=20, required=False, allow_blank=True, default=""
    )
    rpo_requirement_min = serializers.IntegerField(required=False, default=60)
    rto_requirement_min = serializers.IntegerField(required=False, default=120)

    application_code = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    business_function = serializers.CharField(max_length=255, required=False, allow_null=True, allow_blank=True)
    application_owner = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    technical_focal_person = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    environment = serializers.CharField(max_length=50, required=False, allow_null=True, allow_blank=True)
    server_name = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    hostname = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    vm_name = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    vm_host = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    operating_system = serializers.CharField(max_length=100, required=False, allow_null=True, allow_blank=True)
    os_version = serializers.CharField(max_length=100, required=False, allow_null=True, allow_blank=True)
    primary_dc = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    dr_site = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    internal_ip = serializers.IPAddressField(required=False, allow_null=True, allow_blank=True)
    public_ip = serializers.IPAddressField(required=False, allow_null=True, allow_blank=True)
    cpu_vcpu = serializers.CharField(max_length=50, required=False, allow_null=True, allow_blank=True)
    total_ram_gb = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, allow_null=True)
    total_storage_gb = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    used_storage_gb = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    free_storage_gb = serializers.SerializerMethodField()
    storage_utilization_pct = serializers.SerializerMethodField()
    database_type = serializers.CharField(max_length=100, required=False, allow_null=True, allow_blank=True)
    application_version = serializers.CharField(max_length=50, required=False, allow_null=True, allow_blank=True)
    dependencies = serializers.CharField(required=False, allow_null=True, allow_blank=True)
    fallback_system = serializers.CharField(max_length=150, required=False, allow_null=True, allow_blank=True)
    vendor_name = serializers.CharField(max_length=200, required=False, allow_null=True, allow_blank=True)
    support_contract_expiry = serializers.DateField(required=False, allow_null=True)
    production_go_live_date = serializers.DateField(required=False, allow_null=True)
    last_review_date = serializers.DateField(required=False, allow_null=True)
    system_status = serializers.CharField(max_length=50, required=False, allow_null=True, allow_blank=True)
    remarks = serializers.CharField(required=False, allow_null=True, allow_blank=True)

    class Meta:
        model = Application
        fields = [
            "id",
            "name",
            "business_criticality",
            "rpo_requirement_min",
            "rto_requirement_min",
            "application_code",
            "business_function",
            "application_owner",
            "technical_focal_person",
            "environment",
            "server_name",
            "hostname",
            "vm_name",
            "vm_host",
            "operating_system",
            "os_version",
            "primary_dc",
            "dr_site",
            "internal_ip",
            "public_ip",
            "cpu_vcpu",
            "total_ram_gb",
            "total_storage_gb",
            "used_storage_gb",
            "free_storage_gb",
            "storage_utilization_pct",
            "database_type",
            "application_version",
            "dependencies",
            "fallback_system",
            "vendor_name",
            "support_contract_expiry",
            "production_go_live_date",
            "last_review_date",
            "system_status",
            "remarks",
            "edited_at",
            "edited_by",
        ]

    def _get_profile(self, obj):
        try:
            return obj.profile
        except ObjectDoesNotExist:
            return None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        profile = self._get_profile(instance)
        for field in self.PROFILE_FIELDS:
            val = getattr(profile, field, None) if profile else None
            if field in ("total_ram_gb", "total_storage_gb", "used_storage_gb") and val is not None:
                data[field] = float(val)
            elif hasattr(val, "isoformat"):
                data[field] = val.isoformat()
            else:
                data[field] = val
        if not data.get("application_code"):
            data["application_code"] = f"APP-{instance.id}"
        return data

    def get_free_storage_gb(self, obj):
        profile = self._get_profile(obj)
        if not profile or profile.total_storage_gb is None or profile.used_storage_gb is None:
            return None
        return round(float(profile.total_storage_gb - profile.used_storage_gb), 2)

    def get_storage_utilization_pct(self, obj):
        profile = self._get_profile(obj)
        if not profile or not profile.total_storage_gb or profile.used_storage_gb is None:
            return None
        return round((float(profile.used_storage_gb) / float(profile.total_storage_gb)) * 100, 2)

    def to_internal_value(self, data):
        cleaned = data.copy() if hasattr(data, "copy") else dict(data)
        na_tokens = {"n/a", "na", "-", "—"}
        for field in (
            "internal_ip",
            "public_ip",
            "total_ram_gb",
            "total_storage_gb",
            "used_storage_gb",
            "support_contract_expiry",
            "production_go_live_date",
            "last_review_date",
        ):
            val = cleaned.get(field)
            if isinstance(val, str) and val.strip().lower() in (na_tokens | {""}):
                cleaned[field] = None
        status_val = cleaned.get("system_status")
        if isinstance(status_val, str):
            low = status_val.strip().lower()
            if low in ("healthly", "healthy"):
                cleaned["system_status"] = "HEALTHY"
            elif low == "critical":
                cleaned["system_status"] = "CRITICAL"
            elif low in na_tokens:
                cleaned["system_status"] = None
        return super().to_internal_value(cleaned)

    def validate(self, attrs):
        for ip_field in ("internal_ip", "public_ip"):
            if attrs.get(ip_field) == "":
                attrs[ip_field] = None
        # On a partial update, check against the stored value of whichever field was not sent.
        profile = self._get_profile(self.instance) if self.instance else None
        total = attrs.get("total_storage_gb", getattr(profile, "total_storage_gb", None))
        used = attrs.get("used_storage_gb", getattr(profile, "used_storage_gb", None))
        if total is not None and used is not None and used > total:
            raise serializers.ValidationError({"used_storage_gb": "Used storage cannot exceed total storage."})
        return attrs

    def create(self, validated_data):
        from .models import ApplicationProfile

        profile_data = {f: validated_data.pop(f, None) for f in self.PROFILE_FIELDS if f in validated_data}
        app = Application.objects.create(**validated_data)
        if profile_data:
            ApplicationProfile.objects.create(application=app, **profile_data)
        return app

    def update(self, instance, validated_data):
        from .models import ApplicationProfile

        profile_data = {f: validated_data.pop(f, None) for f in self.PROFILE_FIELDS if f in validated_data}
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if profile_data:
            # Assign the saved profile so the response does not show the cached, pre-edit one.
            instance.profile, _ = ApplicationProfile.objects.update_or_create(
                application=instance, defaults=profile_data
            )
        return instance


class DataCenterSerializer(serializers.ModelSerializer):
    class Meta:
        model = DataCenter
        fields = "__all__"


class StaffSerializer(serializers.ModelSerializer):
    class Meta:
        model = Staff
        fields = "__all__"


class ApprovalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Approval
        fields = "__all__"


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = "__all__"

    def validate_old_values(self, value):
        from .crypto import redact_sensitive

        return redact_sensitive(value)

    def validate_new_values(self, value):
        from .crypto import redact_sensitive

        return redact_sensitive(value)


class ServerSerializer(EditInfoMixin, serializers.ModelSerializer):
    class Meta:
        model = Server
        fields = "__all__"


class RepositorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Repository
        fields = "__all__"


class ProjectRepositorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ProjectRepository
        fields = "__all__"


class DeploymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deployment
        fields = "__all__"


class IpAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = IpAddress
        fields = "__all__"


class AccessGrantSerializer(serializers.ModelSerializer):
    class Meta:
        model = AccessGrant
        fields = "__all__"

    def validate(self, attrs):
        repository = attrs.get("repository", getattr(self.instance, "repository", None))
        server = attrs.get("server", getattr(self.instance, "server", None))
        if (repository is None) == (server is None):
            raise serializers.ValidationError("Exactly one of repository or server must be set.")
        return attrs


class ApiSerializer(serializers.ModelSerializer):
    class Meta:
        model = Api
        fields = "__all__"


class ApiConsumerSerializer(serializers.ModelSerializer):
    class Meta:
        model = ApiConsumer
        fields = "__all__"

    def validate(self, attrs):
        values = (
            attrs.get("repository", getattr(self.instance, "repository", None)),
            attrs.get("server", getattr(self.instance, "server", None)),
            attrs.get("external_consumer", getattr(self.instance, "external_consumer", None)),
        )
        if sum(value is not None for value in values) != 1:
            raise serializers.ValidationError("Exactly one consumer target must be set.")
        return attrs


class ResourceSnapshotSerializer(serializers.ModelSerializer):
    storage_utilization_pct = serializers.SerializerMethodField()
    ram_utilization_pct = serializers.SerializerMethodField()
    free_storage_gb = serializers.SerializerMethodField()

    class Meta:
        model = ResourceSnapshot
        fields = "__all__"

    def get_storage_utilization_pct(self, obj):
        return obj.storage_utilization_pct

    def get_ram_utilization_pct(self, obj):
        return obj.ram_utilization_pct

    def get_free_storage_gb(self, obj):
        if obj.mounted_total_bytes is None or obj.mounted_used_bytes is None:
            return None
        return round((obj.mounted_total_bytes - obj.mounted_used_bytes) / (1024 ** 3), 2)

    def validate(self, attrs):
        server = attrs.get("server", getattr(self.instance, "server", None))
        computer = attrs.get("computer", getattr(self.instance, "computer", None))
        if (server is None) == (computer is None):
            raise serializers.ValidationError("Exactly one of server or computer must be set.")
        return attrs


class InstallationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Installation
        fields = "__all__"

    def validate(self, attrs):
        software_version = attrs.get("software_version", getattr(self.instance, "software_version", None))
        license_obj = attrs.get("license", getattr(self.instance, "license", None))
        uninstall_date = attrs.get("uninstall_date", getattr(self.instance, "uninstall_date", None))

        if uninstall_date is not None:
            return attrs

        if software_version is None:
            return attrs

        software = software_version.software
        if license_obj is None:
            if not software.is_open_source:
                raise serializers.ValidationError({"license": "A license is required for this software."})
            return attrs

        if license_obj.software_id != software.id:
            raise serializers.ValidationError({"license": "License is for different software."})
        if license_obj.decommissioned_date is not None:
            raise serializers.ValidationError({"license": "License is decommissioned."})
        if license_obj.seat_count is not None:
            live_count = Installation.objects.filter(
                license=license_obj, uninstall_date__isnull=True
            )
            if self.instance:
                live_count = live_count.exclude(pk=self.instance.pk)
            if live_count.count() >= license_obj.seat_count:
                raise serializers.ValidationError({"license": "No free seats on this license."})
        return attrs


class InstallationHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = InstallationHistory
        fields = "__all__"


class SupportVisitSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupportVisit
        fields = "__all__"


class BackupRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = BackupRecord
        fields = "__all__"


class BackupRunSerializer(serializers.ModelSerializer):
    class Meta:
        model = BackupRun
        fields = "__all__"


class RestoreTestSerializer(serializers.ModelSerializer):
    class Meta:
        model = RestoreTest
        fields = "__all__"


class DrSetupSerializer(serializers.ModelSerializer):
    class Meta:
        model = DrSetup
        fields = "__all__"

    def validate(self, attrs):
        primary_dc = attrs.get("primary_dc", getattr(self.instance, "primary_dc", None))
        dr_dc = attrs.get("dr_dc", getattr(self.instance, "dr_dc", None))
        primary_server = attrs.get("primary_server", getattr(self.instance, "primary_server", None))
        dr_server = attrs.get("dr_server", getattr(self.instance, "dr_server", None))
        if primary_dc == dr_dc:
            raise serializers.ValidationError({"dr_dc": "DR data center must differ from primary."})
        if primary_server == dr_server:
            raise serializers.ValidationError({"dr_server": "DR server must differ from primary."})
        return attrs


class DrIssueSerializer(serializers.ModelSerializer):
    class Meta:
        model = DrIssue
        fields = "__all__"


class DrDrillSerializer(serializers.ModelSerializer):
    class Meta:
        model = DrDrill
        fields = "__all__"


class DrStatusLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = DrStatusLog
        fields = "__all__"
