from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from inventory.models import Computer, ComputerLog, Department, Brand, ComputerModel, Printer, Staff, Vendor
from django.contrib.auth.models import User


class PublicTrackIssueViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.department = Department.objects.create(name="IT Department")
        self.brand = Brand.objects.create(name="Dell")
        self.model = ComputerModel.objects.create(
            brand=self.brand, name="OptiPlex 7090", computer_type="DESKTOP"
        )
        self.computer = Computer.objects.create(
            department=self.department,
            model=self.model,
            host_name="NRB-DESK-01",
            ims_code="IMS-001",
            ip_address="192.168.1.10",
        )

        # Create 5 issues for pukar with phone 123
        for i in range(5):
            ComputerLog.objects.create(
                computer=self.computer,
                computer_ims="IMS-001",
                log_type="ERROR",
                description=f"Issue {i+1} regarding network connection\n(Contact: Phone: 123, Email: pukar@example.com)",
                authorized_by="pukar (User Report)",
                performer_role="Help Desk User Submission",
                assigned_user="pukar",
                department=self.department,
                action_source="Help Portal",
                resolution_status="UNRESOLVED",
            )

        # Create 4 issues for pukar with phone 988
        for i in range(4):
            ComputerLog.objects.create(
                computer=self.computer,
                computer_ims="IMS-001",
                log_type="MAINTENANCE",
                description=f"Maintenance request {i+1}\n(Contact: Phone: 988, Email: pukar@example.com)",
                authorized_by="pukar (User Report)",
                performer_role="Help Desk User Submission",
                assigned_user="pukar",
                department=self.department,
                action_source="Help Portal",
                resolution_status="UNRESOLVED",
            )

        # Create 2 issues for another user (sita with phone 123)
        for i in range(2):
            ComputerLog.objects.create(
                computer=self.computer,
                computer_ims="IMS-001",
                log_type="ERROR",
                description=f"Sita issue {i+1}\n(Contact: Phone: 123)",
                authorized_by="sita (User Report)",
                performer_role="Help Desk User Submission",
                assigned_user="sita",
                department=self.department,
                action_source="Help Portal",
                resolution_status="UNRESOLVED",
            )

    def test_filter_by_both_name_and_phone_returns_exact_count(self):
        """
        Searching with pukar + 123 must return only 5 issues, not 9.
        Searching with pukar + 988 must return only 4 issues, not 9.
        """
        # Test pukar + 123
        response = self.client.post(
            "/api/public/track-issue/", {"name": "pukar", "phone": "123"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(len(data), 5)
        for log in data:
            self.assertIn("Phone: 123", log["description"])

        # Test pukar + 988
        response = self.client.post(
            "/api/public/track-issue/", {"name": "pukar", "phone": "988"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(len(data), 4)
        for log in data:
            self.assertIn("Phone: 988", log["description"])

    def test_case_insensitive_name_matching(self):
        """Name matching should be case-insensitive (e.g. Pukar, PUKAR, pukar)."""
        response = self.client.post(
            "/api/public/track-issue/", {"name": "PUKAR", "phone": "123"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.json()), 5)

        response = self.client.post(
            "/api/public/track-issue/", {"name": "Pukar", "phone": "123"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.json()), 5)

    def test_non_matching_criteria_returns_empty_list(self):
        """If name or phone doesn't match, return empty array."""
        # Right name, wrong phone
        response = self.client.post(
            "/api/public/track-issue/",
            {"name": "pukar", "phone": "999999"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.json()), 0)

        # Wrong name, right phone
        response = self.client.post(
            "/api/public/track-issue/",
            {"name": "nonexistent", "phone": "123"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.json()), 0)

    def test_validation_errors(self):
        """Missing name or phone returns 400."""
        res_no_name = self.client.post(
            "/api/public/track-issue/", {"phone": "123"}, format="json"
        )
        self.assertEqual(res_no_name.status_code, status.HTTP_400_BAD_REQUEST)

        res_no_phone = self.client.post(
            "/api/public/track-issue/", {"name": "pukar"}, format="json"
        )
        self.assertEqual(res_no_phone.status_code, status.HTTP_400_BAD_REQUEST)

    def test_get_request_support(self):
        """GET request with query parameters also works and filters correctly."""
        response = self.client.get(
            "/api/public/track-issue/", {"name": "pukar", "phone": "123"}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.json()), 5)

    def test_report_issue_with_staff_code_and_track_by_staff_code(self):
        """Test reporting an issue with staff_code and fetching it via track-issue by staff_code."""
        payload = {
            "reporter_name": "Ram Thapa",
            "staff_code": "STF-1029",
            "reporter_phone": "9841112233",
            "issue_category": "HARDWARE",
            "urgency": "HIGH",
            "description": "Laptop screen flickering and keyboard keys not responding.",
        }
        report_res = self.client.post(
            "/api/public/report-issue/", payload, format="json"
        )
        self.assertEqual(report_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(report_res.json()["log_id"])

        # Verify saved in database
        saved_log = ComputerLog.objects.filter(staff_code="STF-1029").first()
        self.assertIsNotNone(saved_log)
        self.assertEqual(saved_log.staff_code, "STF-1029")
        self.assertIn("Staff Code: STF-1029", saved_log.description)

        # Track by staff_code
        track_res = self.client.post(
            "/api/public/track-issue/", {"staff_code": "STF-1029"}, format="json"
        )
        self.assertEqual(track_res.status_code, status.HTTP_200_OK)
        logs = track_res.json()
        self.assertEqual(len(logs), 1)
        self.assertEqual(logs[0]["staff_code"], "STF-1029")
        self.assertEqual(logs[0]["staff_name"], "Ram Thapa")
        self.assertIn("Laptop screen flickering", logs[0]["description"])

        # Case-insensitive staff code lookup
        track_lower = self.client.get(
            "/api/public/track-issue/", {"staff_code": "stf-1029"}
        )
        self.assertEqual(track_lower.status_code, status.HTTP_200_OK)
        self.assertEqual(len(track_lower.json()), 1)
        self.assertEqual(track_lower.json()[0]["staff_name"], "Ram Thapa")

    def test_staff_lookup_view(self):
        """Test retrieving reporter details for auto-fill via staff-lookup."""
        # Query existing staff_code
        res = self.client.get("/api/public/staff-lookup/", {"staff_code": "STF-1029"})
        # Before creating, check not found
        res_not_found = self.client.get(
            "/api/public/staff-lookup/", {"staff_code": "NONEXISTENT"}
        )
        self.assertEqual(res_not_found.status_code, status.HTTP_200_OK)
        self.assertFalse(res_not_found.json()["found"])

        # Now create an issue
        ComputerLog.objects.create(
            staff_code="STF-999",
            assigned_user="Hari Krishna",
            authorized_by="Hari Krishna (User Report)",
            department=self.department,
            description="Keyboard broken\n(Contact: Phone: 9841999999, Email: hari@example.com)",
        )

        res_found = self.client.get(
            "/api/public/staff-lookup/", {"staff_code": "stf-999"}
        )
        self.assertEqual(res_found.status_code, status.HTTP_200_OK)
        data = res_found.json()
        self.assertTrue(data["found"])
        self.assertEqual(data["reporter_name"], "Hari Krishna")
        self.assertEqual(data["department_id"], self.department.id)
        self.assertEqual(data["phone"], "9841999999")
        self.assertEqual(data["email"], "hari@example.com")

    def test_staff_lookup_exact_matching_does_not_prefix_match(self):
        """Test that searching S1 does not match S1000."""
        ComputerLog.objects.create(
            staff_code="S1000",
            assigned_user="Sita Sharma",
            authorized_by="Sita Sharma (User Report)",
            department=self.department,
            description="Mouse broken\n(Contact: Staff Code: S1000, Phone: 9841112233, Email: sita@example.com)",
        )

        # Prefix 'S1' should NOT find 'S1000'
        res_prefix = self.client.get("/api/public/staff-lookup/", {"staff_code": "S1"})
        self.assertEqual(res_prefix.status_code, status.HTTP_200_OK)
        self.assertFalse(res_prefix.json()["found"])

        # Exact 'S1000' should find 'S1000'
        res_exact = self.client.get(
            "/api/public/staff-lookup/", {"staff_code": "S1000"}
        )
        self.assertEqual(res_exact.status_code, status.HTTP_200_OK)
        self.assertTrue(res_exact.json()["found"])
        self.assertEqual(res_exact.json()["reporter_name"], "Sita Sharma")

        # Track issue with prefix 'S1' should not return 'S1000' logs
        res_track = self.client.post(
            "/api/public/track-issue/", {"staff_code": "S1"}, format="json"
        )
        self.assertEqual(res_track.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_track.json()), 0)


class SystemsSummaryEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username="dashboard_test", password="test-pass", is_staff=True)

    def test_requires_authentication(self):
        response = self.client.get("/api/dashboard/systems-summary/")
        self.assertIn(response.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))

    def test_returns_fourteen_indicators(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get("/api/dashboard/systems-summary/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        payload = response.json()
        self.assertEqual(len(payload["indicators"]), 14)

        expected_names = {
            "TOTAL APPLICATIONS",
            "TOTAL PRODUCTION SERVERS",
            "TOTAL VIRTUAL MACHINES",
            "OPERATIONAL SYSTEMS",
            "SYSTEMS WITH CRITICAL ISSUES",
            "SYSTEMS WITH WARNING STATUS",
            "BACKUP SUCCESS RATE (%)",
            "DR SYNCHRONIZATION COMPLIANCE (%)",
            "SYSTEMS WITH STORAGE ABOVE 80%",
            "SYSTEMS WITH RAM ABOVE 85%",
            "OPEN CRITICAL INCIDENTS",
            "PENDING MAINTENANCE ACTIVITIES",
            "OVERDUE ACTION ITEMS",
            "DR DRILL COMPLIANCE",
        }
        self.assertEqual({item["name"] for item in payload["indicators"]}, expected_names)
        for item in payload["indicators"]:
            self.assertIn("current_value", item)
            self.assertIn("previous_month", item)
            self.assertIn("status", item)
            self.assertIn("remarks", item)

    def test_application_status_counts_towards_system_indicators(self):
        from inventory.models import Application
        from .models import ApplicationProfile

        for system_status in ("HEALTHY", "HEALTHY", "WARNING", "CRITICAL", "INACTIVE", None):
            application = Application.objects.create(
                name=f"App {system_status}", business_criticality="HIGH", rpo_requirement_min=15, rto_requirement_min=60
            )
            ApplicationProfile.objects.create(application=application, system_status=system_status)

        self.client.force_authenticate(user=self.user)
        payload = self.client.get("/api/dashboard/systems-summary/").json()
        values = {item["name"]: item["current_value"] for item in payload["indicators"]}
        self.assertEqual(values["OPERATIONAL SYSTEMS"], 2)
        self.assertEqual(values["SYSTEMS WITH WARNING STATUS"], 1)
        self.assertEqual(values["SYSTEMS WITH CRITICAL ISSUES"], 1)
        self.assertEqual(values["OPEN CRITICAL INCIDENTS"], 0)


class EndpointAuthSecurityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username="staff_user", password="StrongPassword!123", is_staff=True
        )

    def test_private_router_endpoints_reject_unauthenticated_requests(self):
        from .urls import router

        for prefix, _, _ in router.registry:
            url = f"/api/{prefix}/"
            get_res = self.client.get(url)
            self.assertIn(
                get_res.status_code,
                (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
                f"Expected auth rejection on GET {url}, got {get_res.status_code}",
            )
            post_res = self.client.post(url, {}, format="json")
            self.assertIn(
                post_res.status_code,
                (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
                f"Expected auth rejection on POST {url}, got {post_res.status_code}",
            )

    def test_import_endpoints_reject_unauthenticated_requests(self):
        for url in ("/api/computers/import-excel/", "/api/printers/import-excel/"):
            res = self.client.post(url, {}, format="multipart")
            self.assertIn(
                res.status_code,
                (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
            )

    def test_import_endpoints_validate_file_type_and_size(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        self.client.force_authenticate(user=self.staff_user)
        bad_file = SimpleUploadedFile("payload.exe", b"MZ", content_type="application/octet-stream")
        res = self.client.post("/api/computers/import-excel/", {"file": bad_file}, format="multipart")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        oversized = SimpleUploadedFile("huge.csv", b"a" * (11 * 1024 * 1024), content_type="text/csv")
        res_size = self.client.post("/api/printers/import-excel/", {"file": oversized}, format="multipart")
        self.assertEqual(res_size.status_code, status.HTTP_400_BAD_REQUEST)

    def test_can_delete_if_superuser_blocks_non_superuser_delete(self):
        from rest_framework.test import APIRequestFactory
        from .views import CanDeleteIfSuperUser

        factory = APIRequestFactory()
        perm = CanDeleteIfSuperUser()

        anon_get = factory.get("/api/computers/")
        anon_get.user = type("Anon", (), {"is_authenticated": False, "is_superuser": False})()
        self.assertFalse(perm.has_permission(anon_get, None))

        staff_get = factory.get("/api/computers/")
        staff_get.user = self.staff_user
        self.assertTrue(perm.has_permission(staff_get, None))

        staff_del = factory.delete("/api/computers/1/")
        staff_del.user = self.staff_user
        self.assertFalse(perm.has_permission(staff_del, None))

    def test_user_serializer_rejects_missing_password_without_default(self):
        from rest_framework.exceptions import ValidationError as DRFValidationError
        from .serializers import UserSerializer

        serializer = UserSerializer(data={"username": "no_pass_user", "email": "nopass@example.com"})
        with self.assertRaises(DRFValidationError):
            serializer.create({"username": "no_pass_user", "email": "nopass@example.com"})

    def test_public_endpoints_remain_accessible_without_auth(self):
        res_devices = self.client.get("/api/public/devices/")
        self.assertEqual(res_devices.status_code, status.HTTP_200_OK)

        res_login = self.client.post("/api/login/", {}, format="json")
        self.assertEqual(res_login.status_code, status.HTTP_400_BAD_REQUEST)


class RateLimitingTests(TestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.client = APIClient()

    def test_throttle_scopes_configured(self):
        from django.conf import settings

        rates = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
        for scope in ("anon", "user", "login", "token_refresh", "public_write", "public_lookup"):
            self.assertIn(scope, rates)

    def test_login_endpoint_is_throttled(self):
        for _ in range(5):
            res = self.client.post("/api/login/", {}, format="json")
            self.assertNotEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        blocked = self.client.post("/api/login/", {}, format="json")
        self.assertEqual(blocked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_public_report_endpoint_is_throttled(self):
        for _ in range(10):
            res = self.client.post("/api/public/report-issue/", {}, format="json")
            self.assertNotEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        blocked = self.client.post("/api/public/report-issue/", {}, format="json")
        self.assertEqual(blocked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_public_lookup_endpoint_is_throttled(self):
        for _ in range(30):
            res = self.client.get("/api/public/staff-lookup/", {"staff_code": "A"})
            self.assertNotEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        blocked = self.client.get("/api/public/staff-lookup/", {"staff_code": "A"})
        self.assertEqual(blocked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)


class ServiceApiKeyTests(TestCase):
    def test_generate_stores_hash_only_and_verifies(self):
        from .models import ServiceApiKey, parse_api_key_prefix

        key, raw = ServiceApiKey.generate(name="dc1-agent", scope="monitoring:write")
        self.assertNotEqual(key.key_hash, raw)
        self.assertNotIn(raw, key.key_hash)
        self.assertEqual(parse_api_key_prefix(raw), key.prefix)
        self.assertTrue(key.verify(raw))
        self.assertFalse(key.verify(raw + "x"))
        self.assertTrue(key.has_scope("monitoring:write"))
        self.assertFalse(key.has_scope("backup:write"))
        self.assertTrue(key.is_valid())

    def test_expired_and_inactive_keys_are_rejected(self):
        from datetime import timedelta
        from django.utils import timezone
        from .models import ServiceApiKey

        expired, _ = ServiceApiKey.generate(
            name="expired", expires_at=timezone.now() - timedelta(minutes=1)
        )
        self.assertFalse(expired.is_valid())

        revoked, _ = ServiceApiKey.generate(name="revoked")
        revoked.is_active = False
        revoked.save(update_fields=["is_active"])
        self.assertFalse(revoked.is_valid())

    def test_authentication_header_and_scope_permission(self):
        from rest_framework.exceptions import AuthenticationFailed
        from rest_framework.test import APIRequestFactory
        from .authentication import HasServiceApiKeyScope, ServiceApiKeyAuthentication
        from .models import ServiceApiKey

        key, raw = ServiceApiKey.generate(name="agent", scope="monitoring:write")
        factory = APIRequestFactory()
        auth = ServiceApiKeyAuthentication()

        # Missing header returns None (allows JWT fallback)
        self.assertIsNone(auth.authenticate(factory.get("/api/resource-snapshots/")))

        # Valid key returns (None, key) and updates last_used_at
        req = factory.post("/api/resource-snapshots/", HTTP_X_API_KEY=raw)
        user, auth_obj = auth.authenticate(req)
        self.assertIsNone(user)
        self.assertEqual(auth_obj.pk, key.pk)
        key.refresh_from_db()
        self.assertIsNotNone(key.last_used_at)

        # Scope enforcement
        perm = HasServiceApiKeyScope()
        req.user = type("Anon", (), {"is_authenticated": False})()
        req.auth = auth_obj
        allowed_view = type("V", (), {"required_api_key_scope": "monitoring:write"})()
        denied_view = type("V", (), {"required_api_key_scope": "admin:delete"})()
        self.assertTrue(perm.has_permission(req, allowed_view))
        self.assertFalse(perm.has_permission(req, denied_view))

        # Invalid secret fails
        bad_req = factory.get("/api/resource-snapshots/", HTTP_X_API_KEY=raw[:-1] + ("A" if raw[-1] != "A" else "B"))
        with self.assertRaises(AuthenticationFailed):
            auth.authenticate(bad_req)


class EncryptionAndCookieSecurityTests(TestCase):
    def test_redact_sensitive_masks_nested_secrets(self):
        from .crypto import redact_sensitive

        payload = {
            "username": "alice",
            "password": "secret-value",
            "nested": {
                "api_key": "nrb_123_abc",
                "refresh_token": "tok",
                "items": [{"clientSecret": "shh", "name": "ok"}],
            },
        }
        redacted = redact_sensitive(payload)
        self.assertEqual(redacted["username"], "alice")
        self.assertEqual(redacted["password"], "[REDACTED]")
        self.assertEqual(redacted["nested"]["api_key"], "[REDACTED]")
        self.assertEqual(redacted["nested"]["refresh_token"], "[REDACTED]")
        self.assertEqual(redacted["nested"]["items"][0]["clientSecret"], "[REDACTED]")
        self.assertEqual(redacted["nested"]["items"][0]["name"], "ok")

    def test_audit_log_serializer_redacts_json_values(self):
        from .serializers import AuditLogSerializer

        serializer = AuditLogSerializer()
        cleaned = serializer.validate_new_values({"password": "p1", "host_name": "srv-01"})
        self.assertEqual(cleaned["password"], "[REDACTED]")
        self.assertEqual(cleaned["host_name"], "srv-01")

    def test_encrypt_decrypt_round_trip_if_cryptography_installed(self):
        try:
            from cryptography.fernet import Fernet
        except ImportError:
            self.skipTest("cryptography package not installed in this environment")

        from django.test import override_settings
        from .crypto import blind_index, decrypt_value, encrypt_value

        k1 = Fernet.generate_key().decode()
        k2 = Fernet.generate_key().decode()
        with override_settings(FIELD_ENCRYPTION_KEY=k1, FIELD_ENCRYPTION_KEYS=[]):
            token = encrypt_value("sensitive-pii")
            self.assertTrue(token.startswith("enc:v1:"))
            self.assertNotIn("sensitive-pii", token)
            self.assertEqual(decrypt_value(token), "sensitive-pii")
            self.assertEqual(blind_index("STF-100"), blind_index(" stf-100 "))

        # Rotation: k2 is newest, k1 still decrypts older ciphertexts
        with override_settings(FIELD_ENCRYPTION_KEYS=[k2, k1]):
            self.assertEqual(decrypt_value(token), "sensitive-pii")

    def test_logout_clears_refresh_cookie(self):
        from django.conf import settings

        res = self.client.post("/api/logout/", {}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn(settings.REFRESH_COOKIE_NAME, res.cookies)
        self.assertEqual(res.cookies[settings.REFRESH_COOKIE_NAME].value, "")


class InputValidationAndSqlInjectionTests(TestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.client = APIClient()

    def test_public_lookup_rejects_oversized_inputs(self):
        res_q = self.client.get("/api/public/devices/", {"q": "a" * 101})
        self.assertEqual(res_q.status_code, status.HTTP_400_BAD_REQUEST)

        res_staff = self.client.get("/api/public/staff-lookup/", {"staff_code": "S" * 51})
        self.assertEqual(res_staff.status_code, status.HTTP_400_BAD_REQUEST)

        res_track_code = self.client.post(
            "/api/public/track-issue/", {"staff_code": "S" * 51}, format="json"
        )
        self.assertEqual(res_track_code.status_code, status.HTTP_400_BAD_REQUEST)

        res_track_phone = self.client.post(
            "/api/public/track-issue/", {"name": "a", "phone": "1" * 31}, format="json"
        )
        self.assertEqual(res_track_phone.status_code, status.HTTP_400_BAD_REQUEST)

    def test_sqli_payloads_are_handled_safely_as_literals(self):
        sqli_payload = "' OR 1=1; DROP TABLE computer; --"
        res_devices = self.client.get("/api/public/devices/", {"q": sqli_payload})
        self.assertEqual(res_devices.status_code, status.HTTP_200_OK)
        self.assertEqual(res_devices.json(), [])

        res_track = self.client.post(
            "/api/public/track-issue/",
            {"staff_code": sqli_payload},
            format="json",
        )
        self.assertEqual(res_track.status_code, status.HTTP_200_OK)
        self.assertEqual(res_track.json(), [])

        # Confirm the table is untouched
        self.assertEqual(Computer.objects.count(), 0)


class ITDepartmentAccessControlTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.it_dept = Department.objects.create(name="IT")
        self.banking_dept = Department.objects.create(name="BANKING")
        self.it_user = User.objects.create_user(
            username="it_admin", password="StrongPassword!123", is_staff=True
        )
        self.non_it_user = User.objects.create_user(
            username="BANK-01", password="StrongPassword!123", is_staff=True
        )
        Staff.objects.create(
            department=self.banking_dept,
            staff_code="BANK-01",
            name="Banking Officer",
            role="Officer",
        )
        self.plain_user = User.objects.create_user(
            username="general_user", password="StrongPassword!123", is_staff=False
        )

    def test_non_it_staff_blocked_from_systems_endpoints(self):
        endpoints = [
            "/api/servers/",
            "/api/applications/",
            "/api/resource-snapshots/",
            "/api/backup-records/",
            "/api/dr-setups/",
            "/api/dashboard/systems-summary/",
        ]
        for user in (self.non_it_user, self.plain_user):
            self.client.force_authenticate(user=user)
            for url in endpoints:
                res = self.client.get(url)
                self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, f"Expected 403 for {user.username} on {url}")
            post_res = self.client.post("/api/applications/", {"name": "App", "business_criticality": "HIGH", "rpo_requirement_min": 15, "rto_requirement_min": 60}, format="json")
            self.assertEqual(post_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_it_staff_can_read_and_post_systems_endpoints(self):
        self.client.force_authenticate(user=self.it_user)
        res = self.client.post(
            "/api/applications/",
            {"name": "Core Banking", "business_criticality": "CRITICAL", "rpo_requirement_min": 15, "rto_requirement_min": 60},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        summary_res = self.client.get("/api/dashboard/systems-summary/")
        self.assertEqual(summary_res.status_code, status.HTTP_200_OK)

    def test_application_supports_full_inventory_profile_fields(self):
        self.client.force_authenticate(user=self.it_user)
        payload = {
            "application_code": "APP-MBS-01",
            "name": "MBS",
            "business_function": "Core Member Banking",
            "business_criticality": "CRITICAL",
            "application_owner": "Banking Dept",
            "technical_focal_person": "Ram Sharma",
            "environment": "production",
            "server_name": "mbs-prod-01",
            "hostname": "app-prod-01.example.com",
            "vm_name": "VM-MBS-01",
            "vm_host": "ESXi-Host-01",
            "operating_system": "Ubuntu",
            "os_version": "22.04 LTS",
            "primary_dc": "Baluwatar DC",
            "dr_site": "Biratnagar DR",
            "internal_ip": "192.0.2.15",
            "public_ip": "202.45.144.10",
            "cpu_vcpu": "16 vCPU",
            "total_ram_gb": "64",
            "total_storage_gb": "1000",
            "used_storage_gb": "400",
            "database_type": "PostgreSQL 16",
            "application_version": "4.2.1",
            "dependencies": "SSO, Active Directory",
            "fallback_system": "Manual Ledger",
            "vendor_name": "NRB Internal",
            "support_contract_expiry": "2027-07-15",
            "production_go_live_date": "2024-01-10",
            "last_review_date": "2026-12-01",
            "system_status": "HEALTHY",
            "remarks": "Primary production system",
        }
        res = self.client.post("/api/applications/", payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        data = res.json()
        self.assertEqual(data["application_code"], "APP-MBS-01")
        self.assertEqual(data["free_storage_gb"], 600.0)
        self.assertEqual(data["storage_utilization_pct"], 40.0)
        self.assertEqual(data["database_type"], "PostgreSQL 16")
        self.assertEqual(data["system_status"], "HEALTHY")

        list_res = self.client.get("/api/applications/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.json()[0]["hostname"], "app-prod-01.example.com")

    def test_application_normalizes_na_and_healthly_values(self):
        self.client.force_authenticate(user=self.it_user)
        payload = {
            "application_code": "NRB Android Application",
            "name": "NRB Android Application",
            "business_function": "Public facing informational app of NRB",
            "business_criticality": "",
            "application_owner": "OFG",
            "technical_focal_person": "n/a",
            "environment": "Android",
            "internal_ip": "n/a",
            "public_ip": "n/a",
            "total_ram_gb": "n/a",
            "total_storage_gb": "n/a",
            "used_storage_gb": "n/a",
            "support_contract_expiry": "n/a",
            "system_status": "Healthly",
        }
        res = self.client.post("/api/applications/", payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        data = res.json()
        self.assertIsNone(data["internal_ip"])
        self.assertIsNone(data["total_ram_gb"])
        self.assertEqual(data["system_status"], "HEALTHY")
        self.assertEqual(data["environment"], "Android")


class InventoryEditTrackingTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.dept = Department.objects.create(name="IT")
        self.user = User.objects.create_user(
            username="editor", password="StrongPassword!123", is_staff=True, first_name="Edit", last_name="Or"
        )
        self.client.force_authenticate(user=self.user)

    def test_application_edit_is_stamped_only_when_changed(self):
        created = self.client.post(
            "/api/applications/",
            {"name": "MBS", "hostname": "old", "total_storage_gb": 100, "used_storage_gb": 50},
            format="json",
        ).json()
        self.assertIsNone(created["edited_at"])
        url = f"/api/applications/{created['id']}/"

        same = self.client.patch(url, {"name": "MBS", "hostname": "old", "total_storage_gb": "100.00"}, format="json")
        self.assertEqual(same.status_code, status.HTTP_200_OK)
        self.assertIsNone(same.json()["edited_at"])

        changed = self.client.patch(url, {"hostname": "new"}, format="json").json()
        self.assertEqual(changed["hostname"], "new")
        self.assertIsNotNone(changed["edited_at"])
        self.assertEqual(changed["edited_by"], "Edit Or")
        listed = self.client.get("/api/applications/").json()[0]
        self.assertEqual(listed["edited_at"], changed["edited_at"])

        self.client.patch(url, {"hostname": "newer"}, format="json")
        self.assertGreater(self.client.get(url).json()["edited_at"], changed["edited_at"])

    def test_partial_update_checks_storage_against_stored_total(self):
        app = self.client.post(
            "/api/applications/", {"name": "MBS", "total_storage_gb": 100, "used_storage_gb": 50}, format="json"
        ).json()
        res = self.client.patch(f"/api/applications/{app['id']}/", {"used_storage_gb": 150}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_server_edit_is_stamped(self):
        server = self.client.post(
            "/api/servers/",
            {
                "department": self.dept.id, "ims_code": "SRV-1", "name": "app-01", "hosting_type": "Cloud",
                "server_type": "VM", "operating_system": "Ubuntu", "environment": "production",
                "ownership_type": "NRB Owned", "status": "ACTIVE",
            },
            format="json",
        ).json()
        self.assertIsNone(server["edited_at"])
        res = self.client.patch(f"/api/servers/{server['id']}/", {"status": "INACTIVE"}, format="json").json()
        self.assertEqual(res["status"], "INACTIVE")
        self.assertIsNotNone(res["edited_at"])
        self.assertEqual(res["edited_by"], "Edit Or")

    def test_staff_can_edit_but_not_delete(self):
        app = self.client.post("/api/applications/", {"name": "MBS"}, format="json").json()
        res = self.client.delete(f"/api/applications/{app['id']}/")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)


class EndpointQueryTests(TestCase):
    def test_every_endpoint_can_be_listed_searched_and_filtered(self):
        from .urls import router

        client = APIClient()
        client.force_authenticate(
            User.objects.create_superuser(username="query_admin", password="StrongPassword!123")
        )
        # This test makes more requests than the per-minute limit allows.
        with patch("rest_framework.throttling.SimpleRateThrottle.allow_request", return_value=True):
            for prefix, _, _ in router.registry:
                for query in ("", "?search=x"):
                    with self.subTest(url=f"{prefix}/{query}"):
                        response = client.get(f"/api/{prefix}/{query}")
                        self.assertEqual(response.status_code, status.HTTP_200_OK)


class VendorLinkTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(
            User.objects.create_user(username="vendor_staff", password="StrongPassword!123", is_staff=True)
        )
        self.vendor = Vendor.objects.create(name="ABC Traders", phone="111", email="abc@example.com")

    def test_form_links_existing_vendor_without_changing_it(self):
        for url in ("/api/computers/", "/api/printers/"):
            with self.subTest(url=url):
                response = self.client.post(
                    url, {"vendor_name": "abc traders", "phone": "999"}, format="json"
                )
                self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
                self.assertEqual(response.data["vendor"], self.vendor.id)
                self.assertEqual(response.data["vendor_name"], "ABC Traders")
                self.assertEqual(response.data["phone"], "111")
                self.assertEqual(response.data["vendor_email"], "abc@example.com")
        self.vendor.refresh_from_db()
        self.assertEqual(self.vendor.phone, "111")
        self.assertEqual(Vendor.objects.count(), 1)

    def test_form_creates_changes_and_clears_vendor(self):
        computer = Computer.objects.create(host_name="PC-1", vendor=self.vendor)
        url = f"/api/computers/{computer.id}/"

        self.client.patch(url, {"host_name": "PC-2"}, format="json")
        computer.refresh_from_db()
        self.assertEqual(computer.vendor, self.vendor)

        response = self.client.patch(
            url,
            {"vendor_name": "New Vendor", "contact_person": "Sita", "vendor_email": "new@example.com"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(response.data["contact_person"], "Sita")
        self.assertEqual(Vendor.objects.get(name="New Vendor").email, "new@example.com")

        response = self.client.patch(url, {"vendor_name": None}, format="json")
        self.assertIsNone(response.data["vendor"])
        self.assertIsNone(response.data["vendor_name"])

    def test_search_finds_devices_by_vendor(self):
        Computer.objects.create(host_name="PC-1", vendor=self.vendor)
        Computer.objects.create(host_name="PC-2")
        response = self.client.get("/api/computers/?search=abc trad")
        self.assertEqual([row["host_name"] for row in response.data], ["PC-1"])

    def test_import_creates_and_updates_devices_with_vendor(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        header = "Department,IMS Code,Brand,Model,Serial Number,Vendor Name,Vendor Email,Status\n"
        cases = (("computers", Computer, "OptiPlex 7090"), ("printers", Printer, "LaserJet 4103"))
        for prefix, model, model_name in cases:
            with self.subTest(prefix=prefix):
                for vendor, created in (("ABC Traders", 1), (f"{prefix} supplier", 0)):
                    row = f"IT,IMS-1,HP,{model_name},SN-1,{vendor},x@example.com,Active\n"
                    response = self.client.post(
                        f"/api/{prefix}/import-excel/",
                        {"file": SimpleUploadedFile("devices.csv", (header + row).encode())},
                        format="multipart",
                    )
                    self.assertEqual(response.data["errors"], [])
                    self.assertEqual(response.data["created_count"], created)
                    self.assertEqual(response.data["updated_count"], 1 - created)
                    self.assertEqual(model.objects.get(serial_no="SN-1").vendor.name, vendor)
        self.vendor.refresh_from_db()
        self.assertEqual(self.vendor.email, "abc@example.com")


class PublicDepartmentListTests(TestCase):
    def test_lists_only_id_and_name_without_signing_in(self):
        department = Department.objects.create(name="Banking")
        Department.objects.create(name="Closed").delete()
        response = APIClient().get("/api/public/departments/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json(), [{"id": department.id, "name": "Banking"}])


class SeedDataTests(TestCase):
    def test_seeds_empty_inventory_and_keeps_later_edits(self):
        call_command("seed_data", stdout=StringIO())
        kept, removed = Computer.objects.order_by("id")[:2]
        Computer.objects.filter(pk=kept.pk).update(host_name="EDITED")
        removed.delete()

        call_command("seed_data", stdout=StringIO())
        kept.refresh_from_db()
        removed.refresh_from_db()
        self.assertEqual(kept.host_name, "EDITED")
        self.assertTrue(removed.is_deleted)

    def test_does_not_seed_when_records_exist(self):
        Department.objects.create(name="Banking")
        call_command("seed_data", stdout=StringIO())
        self.assertFalse(Computer.objects.exists())
