"""
Custom PostgreSQL migration installing the cross-table triggers from Part C
of Dummy Postgres.sql:
  1. trg_check_installation (enforces license requirement, software match, seat count)
  2. trg_check_license (blocks decommissioning or cutting seats below live installs)
"""

from django.db import migrations


TRIGGER_SQL = """
CREATE OR REPLACE FUNCTION check_installation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    sw_id   BIGINT;
    is_open BOOLEAN;
    lic     license%ROWTYPE;
    in_use  INTEGER;
BEGIN
    IF NEW.uninstall_date IS NOT NULL THEN
        RETURN NEW;
    END IF;

    SELECT s.id, s.is_open_source INTO sw_id, is_open
    FROM software_version v JOIN software s ON s.id = v.software_id
    WHERE v.id = NEW.software_version_id;

    IF NEW.license_id IS NULL THEN
        IF NOT is_open THEN
            RAISE EXCEPTION 'A licence is required for this software';
        END IF;
        RETURN NEW;
    END IF;

    -- Lock the licence row so concurrent installs cannot exceed seat_count
    SELECT * INTO lic FROM license WHERE id = NEW.license_id FOR UPDATE;

    IF lic.software_id <> sw_id THEN
        RAISE EXCEPTION 'Licence is for different software';
    END IF;
    IF lic.decommissioned_date IS NOT NULL THEN
        RAISE EXCEPTION 'Licence is decommissioned';
    END IF;

    SELECT count(*) INTO in_use FROM installation
    WHERE license_id = NEW.license_id
      AND uninstall_date IS NULL
      AND (NEW.id IS NULL OR id <> NEW.id);

    IF lic.seat_count IS NOT NULL AND in_use >= lic.seat_count THEN
        RAISE EXCEPTION 'No free seats on this licence';
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_check_installation ON installation;
CREATE TRIGGER trg_check_installation
BEFORE INSERT OR UPDATE ON installation
FOR EACH ROW EXECUTE FUNCTION check_installation();

CREATE OR REPLACE FUNCTION check_license() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    in_use INTEGER;
BEGIN
    SELECT count(*) INTO in_use FROM installation
    WHERE license_id = NEW.id AND uninstall_date IS NULL;

    IF NEW.decommissioned_date IS NOT NULL AND in_use > 0 THEN
        RAISE EXCEPTION 'Licence still has % live installs', in_use;
    END IF;
    IF NEW.seat_count IS NOT NULL AND in_use > NEW.seat_count THEN
        RAISE EXCEPTION 'Seat count is below the % live installs', in_use;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_check_license ON license;
CREATE TRIGGER trg_check_license
BEFORE UPDATE ON license
FOR EACH ROW EXECUTE FUNCTION check_license();
"""

REVERSE_SQL = """
DROP TRIGGER IF EXISTS trg_check_installation ON installation;
DROP FUNCTION IF EXISTS check_installation();
DROP TRIGGER IF EXISTS trg_check_license ON license;
DROP FUNCTION IF EXISTS check_license();
"""


class Migration(migrations.Migration):
    dependencies = [
        ('inventory', '0022_application_datacenter_project_software_and_more'),
    ]

    operations = [
        migrations.RunSQL(sql=TRIGGER_SQL, reverse_sql=REVERSE_SQL),
    ]


