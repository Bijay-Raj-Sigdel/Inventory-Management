import os

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = (
        "Create the first superuser from DJANGO_SUPERUSER_USERNAME, _PASSWORD and _EMAIL. "
        "Does nothing if a superuser already exists, so it is safe to run on every start."
    )

    def handle(self, *args, **options):
        User = get_user_model()
        if User.objects.filter(is_superuser=True).exists():
            self.stdout.write("A superuser already exists; nothing to do.")
            return

        username = os.environ.get("DJANGO_SUPERUSER_USERNAME", "").strip()
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD", "")
        email = os.environ.get("DJANGO_SUPERUSER_EMAIL", "").strip()

        # Problems are reported without failing, so they cannot stop the server from starting.
        if not username or not password:
            self.stderr.write(
                "No superuser created: set DJANGO_SUPERUSER_USERNAME and "
                "DJANGO_SUPERUSER_PASSWORD."
            )
            return
        if User.objects.filter(username=username).exists():
            self.stderr.write(
                f"No superuser created: '{username}' already exists as a regular user."
            )
            return
        try:
            validate_password(password, User(username=username, email=email))
        except ValidationError as exc:
            self.stderr.write("No superuser created: " + " ".join(exc.messages))
            return

        User.objects.create_superuser(username=username, email=email, password=password)
        self.stdout.write(self.style.SUCCESS(f"Superuser '{username}' created."))
