import os

from django.conf import settings
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from inventory.management.commands.import_computers import import_computers_data
from inventory.management.commands.import_printer import import_printers_data

ALLOWED_IMPORT_EXTENSIONS = {".xlsx", ".xls", ".csv"}


def _validate_import_file(file_obj):
    if not file_obj:
        return "No file was uploaded."
    ext = os.path.splitext(file_obj.name or "")[1].lower()
    if ext not in ALLOWED_IMPORT_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_IMPORT_EXTENSIONS))
        return f"Unsupported file type '{ext}'. Allowed types: {allowed}."
    max_mb = getattr(settings, "MAX_IMPORT_FILE_SIZE_MB", 10)
    max_bytes = max_mb * 1024 * 1024
    if file_obj.size and file_obj.size > max_bytes:
        return f"File exceeds maximum allowed size of {max_mb} MB."
    return None


class BulkImportComputerView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, *args, **kwargs):
        file_obj = request.FILES.get("file")
        error = _validate_import_file(file_obj)
        if error:
            return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)

        try:
            # Directly execute the import_computers command logic
            result = import_computers_data(file_obj)
            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"error": f"Failed to process file: {str(e)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )


class BulkImportPrinterView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, *args, **kwargs):
        file_obj = request.FILES.get("file")
        error = _validate_import_file(file_obj)
        if error:
            return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)

        try:
            # Directly execute the import_printer command logic
            result = import_printers_data(file_obj)
            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"error": f"Failed to process file: {str(e)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )
