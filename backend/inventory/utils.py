from .models import Vendor


def get_or_create_vendor(name, **details):
    """
    Return the vendor with this name (ignoring case), creating it when missing.

    `details` are used only for a new vendor. Vendors are shared between devices,
    so saving one device never changes an existing vendor.
    """
    name = (name or "").strip()
    if not name:
        return None
    vendor = Vendor.objects.filter(name__iexact=name, is_deleted=False).order_by("id").first()
    return vendor or Vendor.objects.create(name=name, **details)
