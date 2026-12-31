from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from api.models import ServiceApiKey


class Command(BaseCommand):
    help = "Create a hashed server-side ServiceApiKey and print the plaintext key once."

    def add_arguments(self, parser):
        parser.add_argument("name", type=str, help="Human-readable label for the key.")
        parser.add_argument(
            "--scope",
            type=str,
            default="monitoring:write",
            help="Comma-separated scopes (default: monitoring:write).",
        )
        parser.add_argument(
            "--days",
            type=int,
            default=90,
            help="Expiry window in days (0 for no expiry, default: 90).",
        )

    def handle(self, *args, **options):
        expires_at = None
        if options["days"] > 0:
            expires_at = timezone.now() + timedelta(days=options["days"])

        api_key, raw_key = ServiceApiKey.generate(
            name=options["name"],
            scope=options["scope"],
            expires_at=expires_at,
        )
        self.stdout.write(self.style.SUCCESS(f"Created API key '{api_key.name}' (scope={api_key.scope})"))
        self.stdout.write(self.style.WARNING("Store this key securely — it will NOT be shown again:"))
        self.stdout.write(raw_key)
