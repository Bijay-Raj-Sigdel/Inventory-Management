from django.core.management import call_command
from django.core.management.base import BaseCommand

from inventory.models import Brand, Computer, ComputerModel, Department, Printer, PrinterModel, Vendor

FIXTURE = "fixtures/brands_departments_models.json"
SEEDED_MODELS = (Department, Brand, Vendor, ComputerModel, PrinterModel, Computer, Printer)


class Command(BaseCommand):
    help = "Load the seed data, but only into an empty inventory so that existing records are never reset."

    def handle(self, *args, **options):
        # Soft-deleted rows count too: deleting every record must not bring the seed data back.
        if any(model.objects.exists() for model in SEEDED_MODELS):
            self.stdout.write("Inventory already has records; seed data not loaded.")
            return
        call_command("loaddata", FIXTURE, stdout=self.stdout)
