import os
from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django.utils.crypto import get_random_string

ENV = {
    "DJANGO_SUPERUSER_USERNAME": "firstadmin",
    "DJANGO_SUPERUSER_PASSWORD": get_random_string(20),
    "DJANGO_SUPERUSER_EMAIL": "admin@example.com",
}


class EnsureSuperuserTests(TestCase):
    def run_command(self, **overrides):
        out, err = StringIO(), StringIO()
        with patch.dict(os.environ, {**ENV, **overrides}):
            call_command("ensure_superuser", stdout=out, stderr=err)
        return out.getvalue(), err.getvalue()

    def superusers(self):
        return get_user_model().objects.filter(is_superuser=True)

    def test_creates_once_and_keeps_existing_password(self):
        self.run_command()
        self.run_command(
            DJANGO_SUPERUSER_USERNAME="other", DJANGO_SUPERUSER_PASSWORD=get_random_string(20)
        )
        user = self.superusers().get()
        self.assertEqual(user.username, "firstadmin")
        self.assertTrue(user.is_staff)
        self.assertTrue(user.check_password(ENV["DJANGO_SUPERUSER_PASSWORD"]))

    def test_skips_missing_or_weak_password(self):
        for password in ("", "12345678"):
            _, err = self.run_command(DJANGO_SUPERUSER_PASSWORD=password)
            self.assertIn("No superuser created", err)
        self.assertFalse(self.superusers().exists())

    def test_does_not_promote_regular_user(self):
        get_user_model().objects.create_user("firstadmin", password="x")
        _, err = self.run_command()
        self.assertIn("regular user", err)
        self.assertFalse(self.superusers().exists())
