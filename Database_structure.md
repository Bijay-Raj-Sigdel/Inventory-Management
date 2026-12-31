# NRB IT Support & IT Inventory System
## Database Architecture & Schema Specification Documentation

- **Target RDBMS**: PostgreSQL 16 (`django.db.backends.postgresql`), the version used by the Docker Compose files
- **Application Framework**: Django 6.x / Django REST Framework
- **Architecture Pattern**: Normalized relational data model; the nine hardware tables add soft delete through `BaseModel`
- **Schema state**: migrations `inventory.0024_match_sql_ddl` and `api.0004_inventoryedit`

---

## 1. System Architecture & Base Model Specification

Models live in two Django apps:

| Module | Tables |
|:---|:---|
| `inventory/models/hardware.py` | `department`, `brand`, `vendor`, `computer_model`, `printer_model`, `computer`, `printer`, `computer_log`, `disposal_record` |
| `inventory/models/governance.py` | `staff`, `project`, `application`, `data_center`, `approval`, `audit_log` |
| `inventory/models/software.py` | `software`, `software_version`, `license`, `installation`, `installation_history` |
| `inventory/models/infrastructure.py` | `server`, `ip_address`, `repository`, `project_repository`, `deployment`, `access_grant`, `support_visit`, `api`, `api_consumer`, `resource_snapshot` |
| `inventory/models/backup_dr.py` | `backup_record`, `backup_run`, `restore_test`, `dr_setup`, `dr_issue`, `dr_drill`, `dr_status_log` |
| `api/models.py` | `api_service_key`, `api_application_profile`, `api_inventory_edit` |

Table names have no app prefix: the `inventory` models set `db_table` explicitly to match the reference SQL schema. Django's own tables (`auth_*`, `django_*`, `token_blacklist_*`) are not covered here.

Only the nine hardware tables inherit from the abstract `BaseModel` (`inventory/models/base.py`), which adds audit timestamps, a status, and soft delete. All other tables have a plain `id` key (`project_repository` has a composite key instead), and deleting a row removes it permanently.

### `BaseModel` (Abstract Base Class)

| Field Name | Django ORM Field | PostgreSQL Type | Nullable | Default | Description |
|:---|:---|:---|:---:|:---|:---|
| `id` | `BigAutoField` | `BIGINT` | No | Auto | Surrogate Primary Key for each entity |
| `created_at` | `DateTimeField` | `TIMESTAMP WITH TIME ZONE` | No | `auto_now_add=True`, `statement_timestamp()` | Timestamp when the record was initially created |
| `updated_at` | `DateTimeField` | `TIMESTAMP WITH TIME ZONE` | No | `auto_now=True`, `statement_timestamp()` | Timestamp of last modification |
| `status` | `CharField(max_length=20)` | `VARCHAR(20)` | No | `'ACTIVE'` | Operational status of the record |
| `is_deleted` | `BooleanField` | `BOOLEAN` | No | `False` | Soft deletion flag (records are hidden rather than dropped) |
| `deleted_at` | `DateTimeField` | `TIMESTAMP WITH TIME ZONE` | Yes | `None` | Timestamp when soft delete occurred |

#### Soft Delete Logic
```python
def delete(self, using=None, keep_parents=False):
    self.is_deleted = True
    self.deleted_at = timezone.now()
    self.save(update_fields=["is_deleted", "deleted_at", "updated_at"])
```

This runs when a single record is deleted. `QuerySet.delete()` bypasses it and removes the rows. The API hides soft-deleted rows from its lists.

#### Reading the Tables Below
- **Defaults**: PostgreSQL itself sets defaults only for `created_at`, `updated_at` (`statement_timestamp()`), and `is_deleted` (`false`). Every other default is applied by Django, so raw SQL inserts must supply those values.
- **Delete rules**: `CASCADE`, `SET NULL`, and protect are carried out by Django. The foreign keys in PostgreSQL have no delete action, so a raw SQL delete of a referenced row fails.
- **Choices**: these are checked by Django and the API, not by PostgreSQL, unless a table constraint is listed.

---

## 2. Entity-Relationship Diagrams (ERD)

### 2.1. Hardware Inventory

```mermaid
erDiagram
    DEPARTMENT ||--o{ COMPUTER : "houses"
    DEPARTMENT ||--o{ PRINTER : "houses"
    DEPARTMENT ||--o{ COMPUTER_LOG : "location reference"
    DEPARTMENT ||--o{ DISPOSAL_RECORD : "owning department"

    BRAND ||--o{ COMPUTER_MODEL : "makes"
    BRAND ||--o{ PRINTER_MODEL : "makes"

    COMPUTER_MODEL ||--o{ COMPUTER : "defines specs"
    PRINTER_MODEL ||--o{ PRINTER : "defines specs"

    VENDOR ||--o{ COMPUTER : "supplies"
    VENDOR ||--o{ PRINTER : "supplies"

    COMPUTER ||--o{ COMPUTER_LOG : "audit/service history"
    COMPUTER ||--o{ DISPOSAL_RECORD : "disposal history"
    PRINTER ||--o{ DISPOSAL_RECORD : "disposal history"

    DEPARTMENT {
        bigint id PK
        varchar name
        varchar status
        boolean is_deleted
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    BRAND {
        bigint id PK
        varchar name UK
        varchar status
        boolean is_deleted
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    COMPUTER_MODEL {
        bigint id PK
        bigint brand_id FK
        varchar name
        varchar computer_type
    }

    COMPUTER {
        bigint id PK
        bigint department_id FK
        bigint model_id FK
        bigint vendor_id FK
        varchar ims_code
        varchar serial_no
        varchar processor
        varchar ram
        varchar storage_type
        varchar storage_capacity
        inet ip_address
        varchar operating_system
        varchar host_name
        varchar hotfix_id
        date hotfix_date
        date purchase_date
        date warranty_end_date
        varchar fiscal_year
        varchar domain
        text installed_applications
        varchar antivirus
        text security_hardening
        varchar status
    }

    PRINTER_MODEL {
        bigint id PK
        bigint brand_id FK
        varchar name
        varchar printer_type
    }

    PRINTER {
        bigint id PK
        bigint department_id FK
        bigint model_id FK
        bigint vendor_id FK
        varchar ims_code
        varchar printer_name
        varchar serial_no
        inet ip_address
        varchar printer_function
        date purchase_date
        date warranty_end_date
        varchar fiscal_year
        varchar domain
        text installed_applications
        varchar antivirus
        text security_hardening
        varchar host_name
        varchar status
    }

    VENDOR {
        bigint id PK
        varchar name
        varchar contact_person
        varchar office_address
        varchar phone
        varchar email
        varchar contract_ref
    }

    COMPUTER_LOG {
        bigint id PK
        varchar log_id
        bigint computer_id FK
        varchar computer_ims
        bigint department_id FK
        varchar log_type
        text description
        varchar authorized_by
        varchar performer_role
        varchar assigned_user
        varchar staff_code
        inet ip_address
        varchar action_source
        varchar start_time
        varchar end_time
        timestamptz log_date
        varchar resolution_status
        text action_taken
    }

    DISPOSAL_RECORD {
        bigint id PK
        varchar disposal_id
        varchar asset_type
        bigint computer_id FK
        bigint printer_id FK
        bigint department_id FK
        varchar asset_ims_code
        varchar asset_serial_no
        varchar asset_name
        varchar disposal_method
        varchar disposal_reason
        date disposal_date
        varchar approved_by
        varchar approval_reference_no
        numeric salvage_value
        boolean data_sanitized
        varchar sanitization_method
        varchar sanitized_by
        varchar certificate_no
        text notes
    }
```

### 2.2. Systems, Software, Backup and DR

Relationships only; the columns are listed in section 3.

```mermaid
erDiagram
    DEPARTMENT ||--o{ STAFF : "employs"
    DEPARTMENT ||--o{ SERVER : "owns"
    DEPARTMENT ||--o{ REPOSITORY : "owns"
    DEPARTMENT ||--o{ API : "owns"
    VENDOR |o--o{ SERVER : "supplies"
    VENDOR |o--o{ REPOSITORY : "supplies"
    VENDOR |o--o{ LICENSE : "sells"
    VENDOR |o--o{ API : "provides"
    VENDOR ||--o{ ACCESS_GRANT : "receives"
    VENDOR |o--o{ SUPPORT_VISIT : "makes"

    STAFF ||--o{ APPROVAL : "requests"
    STAFF |o--o{ APPROVAL : "approves"
    STAFF ||--o{ AUDIT_LOG : "performs"
    STAFF ||--o{ SUPPORT_VISIT : "supervises"
    STAFF ||--o{ INSTALLATION : "installs"
    STAFF ||--o{ BACKUP_RECORD : "is responsible for"
    STAFF ||--o{ DR_ISSUE : "is responsible for"

    SOFTWARE ||--o{ SOFTWARE_VERSION : "has"
    SOFTWARE ||--o{ LICENSE : "is licensed by"
    SOFTWARE_VERSION ||--o{ INSTALLATION : "is installed as"
    LICENSE |o--o{ INSTALLATION : "covers"
    SERVER ||--o{ INSTALLATION : "hosts"
    INSTALLATION ||--o{ INSTALLATION_HISTORY : "has"
    SOFTWARE_VERSION |o--o{ INSTALLATION_HISTORY : "from version"
    SOFTWARE_VERSION ||--o{ INSTALLATION_HISTORY : "to version"

    PROJECT ||--o{ PROJECT_REPOSITORY : "includes"
    REPOSITORY ||--o{ PROJECT_REPOSITORY : "belongs to"
    REPOSITORY ||--o{ DEPLOYMENT : "is deployed by"
    SERVER ||--o{ DEPLOYMENT : "receives"
    SERVER ||--o{ IP_ADDRESS : "is assigned"
    REPOSITORY |o--o{ ACCESS_GRANT : "target"
    SERVER |o--o{ ACCESS_GRANT : "target"
    REPOSITORY |o--o{ API : "implements"
    SERVER |o--o{ API : "hosts"
    API ||--o{ API_CONSUMER : "is used by"
    REPOSITORY |o--o{ API_CONSUMER : "consumer"
    SERVER |o--o{ API_CONSUMER : "consumer"
    SERVER |o--o{ RESOURCE_SNAPSHOT : "is measured by"
    COMPUTER |o--o{ RESOURCE_SNAPSHOT : "is measured by"

    APPLICATION ||--o{ BACKUP_RECORD : "is backed up by"
    SERVER ||--o{ BACKUP_RECORD : "is backed up by"
    BACKUP_RECORD ||--o{ BACKUP_RUN : "has"
    BACKUP_RECORD ||--o{ RESTORE_TEST : "has"

    APPLICATION ||--o| DR_SETUP : "has"
    DATA_CENTER ||--o{ DR_SETUP : "primary or DR site"
    SERVER ||--o{ DR_SETUP : "primary or DR server"
    DR_SETUP ||--o{ DR_ISSUE : "has"
    DR_SETUP ||--o{ DR_DRILL : "has"
    DR_SETUP ||--o{ DR_STATUS_LOG : "has"

    APPLICATION ||--o| API_APPLICATION_PROFILE : "is detailed by"
    APPLICATION |o--o| API_INVENTORY_EDIT : "last edit"
    SERVER |o--o| API_INVENTORY_EDIT : "last edit"
```

---

## 3. Data Dictionary & Detailed Table Definitions

Sections 3.1 to 3.9 cover the hardware tables, 3.10 onwards the systems tables.

### 3.1. `Department` (Table: `department`)
Organizes company departments (e.g. IT, Banking Operations, Human Resources, Forex).

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Unique department ID |
| `name` | `VARCHAR(100)` | No | | Department name |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `status` | `VARCHAR(20)` | No | `DEFAULT 'ACTIVE'` | Status flag |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.2. `Brand` (Table: `brand`)
Stores hardware manufacturers and original equipment vendors.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Unique brand ID |
| `name` | `VARCHAR(100)` | No | `UNIQUE` | Unique brand name (e.g., Lenovo, Dell, HP) |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `status` | `VARCHAR(20)` | No | `DEFAULT 'ACTIVE'` | Status flag |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.3. `ComputerModel` (Table: `computer_model`)
Defines computer specifications catalogs.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Unique computer model ID |
| `brand_id` | `BIGINT` | No | `FOREIGN KEY (brand_id) REFERENCES brand(id) ON DELETE CASCADE` | Associated brand |
| `name` | `VARCHAR(150)` | No | | Model name (e.g., ThinkPad T14, OptiPlex 7090) |
| `computer_type` | `VARCHAR(20)` | No | Choices: `DESKTOP`, `LAPTOP`, `ALL_IN_ONE`, `MINI_PC`, `SERVER` | Hardware form factor |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `status` | `VARCHAR(20)` | No | `DEFAULT 'ACTIVE'` | Status flag |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.4. `Computer` (Table: `computer`)
Physical computer inventory tracking hardware, networking, security posture, and vendor procurement details.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Primary key |
| `department_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES department(id) ON DELETE SET NULL` | Assigned department |
| `model_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES computer_model(id) ON DELETE SET NULL` | Hardware model |
| `vendor_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES vendor(id) ON DELETE SET NULL` | Supplier |
| `ims_code` | `VARCHAR(50)` | Yes | | Internal inventory management / tag code |
| `serial_no` | `VARCHAR(100)` | Yes | | Manufacturer hardware serial number |
| `processor` | `VARCHAR(150)` | Yes | | Processor model (e.g. Core i7-12700, Ryzen 7) |
| `ram` | `VARCHAR(20)` | Yes | Choices: `4GB`, `8GB`, `16GB`, `32GB` | Memory capacity |
| `storage_type` | `VARCHAR(20)` | Yes | Choices: `HDD`, `SSD` | Primary disk drive type |
| `storage_capacity`| `VARCHAR(30)` | Yes | Choices: `128 GB`, `256 GB`, `512 GB`, `1 TB`, `2 TB` | Storage capacity |
| `ip_address` | `INET` | Yes | | Assigned IPv4 or IPv6 network address |
| `operating_system`| `VARCHAR(50)` | Yes | Choices: `WINDOWS_10`, `WINDOWS_11`, `WINDOWS_7`, `MACOS`, `OTHER` | Operating system |
| `host_name` | `VARCHAR(150)` | Yes | | Computer hostname on network |
| `hotfix_id` | `VARCHAR(100)` | Yes | | Installed security patch / hotfix ID |
| `hotfix_date` | `DATE` | Yes | | Hotfix installation date |
| `purchase_date` | `DATE` | Yes | | Procurement / purchase date |
| `warranty_end_date`| `DATE` | Yes | | Warranty expiration date |
| `fiscal_year` | `VARCHAR(20)` | Yes | | Procurement fiscal year (e.g. 2080/81) |
| `domain` | `VARCHAR(150)` | Yes | | Active directory domain |
| `installed_applications`| `TEXT` | Yes | | Installed software inventory |
| `antivirus` | `VARCHAR(200)` | Yes | | Installed endpoint protection & status |
| `security_hardening` | `TEXT` | Yes | | Security baseline hardening notes |
| `status` | `VARCHAR(20)` | Yes | Choices: `ACTIVE`, `INACTIVE`, `REPAIR`, `DISPOSED` (Default: `'ACTIVE'`) | Lifecycle status |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.5. `PrinterModel` (Table: `printer_model`)
Defines printer model specifications catalogs.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Unique printer model ID |
| `brand_id` | `BIGINT` | No | `FOREIGN KEY REFERENCES brand(id) ON DELETE CASCADE` | Associated brand |
| `name` | `VARCHAR(150)` | No | | Model name (e.g. LaserJet Pro MFP M428) |
| `printer_type` | `VARCHAR(20)` | No | Choices: `LASER`, `INKJET`, `DOT_MATRIX`, `THERMAL`, `OTHER` | Technology type |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `status` | `VARCHAR(20)` | No | `DEFAULT 'ACTIVE'` | Status flag |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.6. `Printer` (Table: `printer`)
Physical printer and multifunctional scanner assets.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Primary key |
| `department_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES department(id) ON DELETE SET NULL` | Assigned department |
| `model_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES printer_model(id) ON DELETE SET NULL` | Hardware printer model |
| `vendor_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES vendor(id) ON DELETE SET NULL` | Supplier |
| `ims_code` | `VARCHAR(50)` | Yes | | Internal inventory management tag |
| `printer_name` | `VARCHAR(150)` | Yes | `DEFAULT 'Printer'` | Friendly asset name / label |
| `serial_no` | `VARCHAR(100)` | Yes | | Serial number |
| `ip_address` | `INET` | Yes | | Network IP address |
| `printer_function`| `VARCHAR(100)` | Yes | | Functions: Print, Scan, Copy, Network Print |
| `purchase_date` | `DATE` | Yes | | Date purchased |
| `warranty_end_date`| `DATE` | Yes | | Warranty expiration date |
| `fiscal_year` | `VARCHAR(20)` | Yes | | Procurement fiscal year |
| `domain` | `VARCHAR(150)` | Yes | | Network domain |
| `installed_applications`| `TEXT` | Yes | | Management software & driver details |
| `antivirus` | `VARCHAR(200)` | Yes | | Device firmware security / protection status |
| `security_hardening` | `TEXT` | Yes | | Hardening checklist notes |
| `host_name` | `VARCHAR(150)` | Yes | | Network host name |
| `status` | `VARCHAR(20)` | Yes | Choices: `ACTIVE`, `INACTIVE`, `REPAIR`, `DISPOSED` (Default: `'ACTIVE'`) | Operational status |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.7. `Vendor` (Table: `vendor`)
Supplier and service provider registry.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Primary key |
| `name` | `VARCHAR(200)` | No | | Company / Vendor name |
| `contact_person` | `VARCHAR(100)` | Yes | | Point of contact person |
| `office_address` | `VARCHAR(200)` | Yes | | Company office address |
| `phone` | `VARCHAR(30)` | Yes | | Business telephone |
| `email` | `VARCHAR(254)` | Yes | | Business email |
| `contract_ref` | `VARCHAR(100)` | Yes | | Contract or AMC reference |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `status` | `VARCHAR(20)` | No | `DEFAULT 'ACTIVE'` | Status |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.8. `ComputerLog` (Table: `computer_log`)
Comprehensive IT support log tracking remote actions, software updates, repairs, security checks, and hardware maintenance.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Primary key |
| `log_id` | `VARCHAR(50)` | Yes | Auto-generated: `LOG-{YYYY}-{8800 + id}` | Formal audit ticket number |
| `computer_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES computer(id) ON DELETE CASCADE` | Linked computer |
| `computer_ims` | `VARCHAR(100)` | Yes | | Direct IMS code snapshot |
| `department_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES department(id) ON DELETE SET NULL` | Incident department |
| `log_type` | `VARCHAR(30)` | No | Choices: `UPDATE`, `ERROR`, `MAINTENANCE`, `ASSIGNMENT`, `SECURITY`, `OTHER`, `SOFTWARE`, `NETWORK` | Log categorization |
| `description` | `TEXT` | No | | Issue description / ticket summary |
| `authorized_by` | `VARCHAR(150)` | Yes | | Approving official |
| `performer_role` | `VARCHAR(150)` | Yes | `DEFAULT 'Senior Systems Administrator'` | Role of IT personnel executing action |
| `assigned_user` | `VARCHAR(150)` | Yes | | Staff member assigned to computer |
| `staff_code` | `VARCHAR(50)` | Yes | | Employee ID / staff identification code |
| `ip_address` | `INET` | Yes | | Client IP address during service |
| `action_source` | `VARCHAR(100)` | Yes | `DEFAULT 'Team Viewer'` | Action channel (TeamViewer, On-site, etc.) |
| `start_time` | `VARCHAR(50)` | Yes | | Time intervention began |
| `end_time` | `VARCHAR(50)` | Yes | | Time intervention completed |
| `log_date` | `TIMESTAMPTZ` | No | `DEFAULT timezone.now` | Event timestamp |
| `resolution_status`| `VARCHAR(30)` | No | Choices: `RESOLVED`, `UNRESOLVED`, `IN_PROGRESS`, `REFERRED_TO_DISPOSAL` | Current resolution state |
| `action_taken` | `TEXT` | Yes | | Detailed remedial work done |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `status` | `VARCHAR(20)` | No | `DEFAULT 'ACTIVE'` | Record status |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

### 3.9. `DisposalRecord` (Table: `disposal_record`)
Tracks asset decommissioning, physical destruction, data sanitization certificates, and auction records.

| Column | PostgreSQL Type | Nullable | Modifiers / Constraints | Description |
|:---|:---|:---:|:---|:---|
| `id` | `BIGINT` | No | `PRIMARY KEY` (identity) | Primary key |
| `disposal_id` | `VARCHAR(50)` | Yes | Auto-generated: `DSP-{YYYY}-{id}` | Official disposal record reference code |
| `asset_type` | `VARCHAR(20)` | No | Choices: `COMPUTER`, `PRINTER` (Default: `'COMPUTER'`) | Asset category |
| `computer_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES computer(id) ON DELETE SET NULL` | Reference to Computer asset |
| `printer_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES printer(id) ON DELETE SET NULL` | Reference to Printer asset |
| `department_id` | `BIGINT` | Yes | `FOREIGN KEY REFERENCES department(id) ON DELETE SET NULL` | Releasing department |
| `asset_ims_code`| `VARCHAR(100)` | Yes | | Snapshot of asset IMS code |
| `asset_serial_no`| `VARCHAR(100)` | Yes | | Snapshot of asset serial number |
| `asset_name` | `VARCHAR(200)` | Yes | | Snapshot of asset descriptive name |
| `disposal_method`| `VARCHAR(50)` | No | Choices: `AUCTION`, `E_WASTE`, `DONATION`, `SCRAP`, `DESTROYED`, `WRITE_OFF`, `RETURN_TO_VENDOR` | Decommission method |
| `disposal_reason`| `VARCHAR(50)` | No | Choices: `OBSOLETE`, `BEYOND_ECONOMIC_REPAIR`, `PHYSICAL_DAMAGE`, `UPGRADED`, `SECURITY_DECOMMISSION`, `LOST_STOLEN` | Justification for disposal |
| `disposal_date` | `DATE` | No | `DEFAULT timezone.now` | Disposal execution date |
| `approved_by` | `VARCHAR(150)` | Yes | | Executive who authorized disposal |
| `approval_reference_no`| `VARCHAR(100)` | Yes | | Formal memo / approval document number |
| `salvage_value` | `NUMERIC(12, 2)`| No | `DEFAULT 0.00` | Recovered financial value |
| `data_sanitized` | `BOOLEAN` | No | `DEFAULT TRUE` | Confirmation of storage wipe/destruction |
| `sanitization_method`| `VARCHAR(50)` | No | Choices: `NIST_800_88`, `DOD_5220_22_M`, `PHYSICAL_DESTRUCTION`, `STORAGE_REMOVED`, `FACTORY_RESET`, `NA` | Data eradication standard |
| `sanitized_by` | `VARCHAR(150)` | Yes | | IT Security officer performing wipe |
| `certificate_no`| `VARCHAR(100)` | Yes | | Sanitization / disposal certificate number |
| `notes` | `TEXT` | Yes | | Auditor notes |
| `created_at` | `TIMESTAMPTZ` | No | `auto_now_add=True` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `auto_now=True` | Modification timestamp |
| `status` | `VARCHAR(20)` | No | `DEFAULT 'ACTIVE'` | Record status |
| `is_deleted` | `BOOLEAN` | No | `DEFAULT FALSE` | Soft delete indicator |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `DEFAULT NULL` | Soft delete timestamp |

---

**Governance**

### 3.10. `Staff` (Table: `staff`)
People responsible for assets, backups, DR issues, and approvals. Separate from login accounts (`auth_user`).

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `department_id` | `BIGINT` | No | FK to `department` (protect) |
| `staff_code` | `VARCHAR(50)` | No | Employee code. Matched case-insensitively against a login username to decide IT access; not unique in the database |
| `name` | `VARCHAR(150)` | No |  |
| `role` | `VARCHAR(30)` | No | Job role (free text) |

---

### 3.11. `Project` (Table: `project`)
Groups source-code repositories.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `name` | `VARCHAR(150)` | No |  |

---

### 3.12. `Application` (Table: `application`)
Business applications with their recovery requirements. Operational details live in `api_application_profile` (3.39).

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `name` | `VARCHAR(150)` | No |  |
| `business_criticality` | `VARCHAR(20)` | No | e.g. `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` |
| `rpo_requirement_min` | `INTEGER` | No | Maximum acceptable data loss, in minutes (API default 60) |
| `rto_requirement_min` | `INTEGER` | No | Maximum acceptable downtime, in minutes (API default 120) |

---

### 3.13. `DataCenter` (Table: `data_center`)
Primary and DR sites.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `name` | `VARCHAR(100)` | No |  |
| `location` | `VARCHAR(150)` | No |  |

---

### 3.14. `Approval` (Table: `approval`)
Approval decisions for changes, licenses, or maintenance.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `requested_by` | `BIGINT` | No | FK to `staff` (protect) |
| `approved_by` | `BIGINT` | Yes | FK to `staff` (protect) |
| `subject_type` | `VARCHAR(30)` | No | Kind of record being approved; with `subject_id`, a loose reference with no foreign key |
| `subject_id` | `BIGINT` | No | ID of the record being approved |
| `decision` | `VARCHAR(20)` | No | `PENDING` counts towards the pending maintenance indicator |
| `decided_at` | `TIMESTAMPTZ` | No |  |

---

### 3.15. `AuditLog` (Table: `audit_log`)
Change history with before and after snapshots. Rows are written through the API; nothing in the application records them automatically.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `staff_id` | `BIGINT` | No | FK to `staff` (protect) |
| `entity_type` | `VARCHAR(30)` | No | Kind of record changed; with `entity_id`, a loose reference with no foreign key |
| `entity_id` | `BIGINT` | No | ID of the record changed |
| `action` | `VARCHAR(20)` | No |  |
| `old_values` | `JSONB` | No | Snapshot before the change; sensitive keys are redacted by the API |
| `new_values` | `JSONB` | No | Snapshot after the change; sensitive keys are redacted by the API |
| `logged_at` | `TIMESTAMPTZ` | No |  |

---

**Software and Licensing**

### 3.16. `Software` (Table: `software`)
Software product catalog.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `name` | `VARCHAR(150)` | No | `UNIQUE` |
| `type` | `VARCHAR(30)` | No |  |
| `is_open_source` | `BOOLEAN` | No | When false, a live installation must have a license |
| `purchase_date` | `DATE` | Yes |  |

---

### 3.17. `SoftwareVersion` (Table: `software_version`)
Releases of a product and their support dates.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `software_id` | `BIGINT` | No | FK to `software` (protect) |
| `version_number` | `VARCHAR(30)` | No |  |
| `release_date` | `DATE` | Yes |  |
| `end_of_support_date` | `DATE` | Yes |  |
| `status` | `VARCHAR(20)` | No |  |

**Table constraint**: `uq_software_version_number`: `UNIQUE (software_id, version_number)`

---

### 3.18. `License` (Table: `license`)
License entitlements. Seat rules are enforced by triggers (section 6).

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `software_id` | `BIGINT` | No | FK to `software` (protect) |
| `vendor_id` | `BIGINT` | Yes | FK to `vendor` (protect) |
| `license_type` | `VARCHAR(30)` | No | `purchased` requires a vendor |
| `seat_count` | `INTEGER` | Yes | Null means unlimited seats |
| `expiry_date` | `DATE` | Yes |  |
| `fiscal_year` | `SMALLINT` | No |  |
| `status` | `VARCHAR(20)` | No |  |
| `decommissioned_date` | `DATE` | Yes | Cannot be set while live installations use the license |

**Table constraint**: `chk_license_purchased_requires_vendor`: a `purchased` license must have a vendor

---

### 3.19. `Installation` (Table: `installation`)
Software versions installed on servers. License rules are enforced by triggers (section 6).

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `server_id` | `BIGINT` | No | FK to `server` (protect) |
| `software_version_id` | `BIGINT` | No | FK to `software_version` (protect) |
| `license_id` | `BIGINT` | Yes | FK to `license` (protect). Required for software that is not open source |
| `installed_by` | `BIGINT` | No | FK to `staff` (protect) |
| `install_date` | `DATE` | No |  |
| `uninstall_date` | `DATE` | Yes | Null means the installation is live and uses a seat |
| `compliance_status` | `VARCHAR(20)` | No |  |

---

### 3.20. `InstallationHistory` (Table: `installation_history`)
Version changes of an installation.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `installation_id` | `BIGINT` | No | FK to `installation` (protect) |
| `from_version_id` | `BIGINT` | Yes | FK to `software_version` (protect) |
| `to_version_id` | `BIGINT` | No | FK to `software_version` (protect) |
| `changed_at` | `TIMESTAMPTZ` | No |  |
| `change_type` | `VARCHAR(20)` | No | e.g. upgrade, downgrade, patch |

---

**Infrastructure**

### 3.21. `Server` (Table: `server`)
Physical and virtual servers.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `department_id` | `BIGINT` | No | FK to `department` (protect) |
| `vendor_id` | `BIGINT` | Yes | FK to `vendor` (protect) |
| `ims_code` | `VARCHAR(50)` | No | Inventory code; not unique in the database |
| `name` | `VARCHAR(150)` | No |  |
| `hosting_type` | `VARCHAR(30)` | No |  |
| `server_type` | `VARCHAR(10)` | No | `VM` or `PHYSICAL` |
| `provider` | `VARCHAR(100)` | Yes |  |
| `region` | `VARCHAR(50)` | Yes |  |
| `operating_system` | `VARCHAR(50)` | No |  |
| `environment` | `VARCHAR(20)` | No | `production`, `staging`, `development`, `dr` |
| `ownership_type` | `VARCHAR(20)` | No |  |
| `status` | `VARCHAR(20)` | No | `ACTIVE`, `INACTIVE`, `MAINTENANCE` |

---

### 3.22. `IpAddress` (Table: `ip_address`)
IP address assignments of a server over time.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `server_id` | `BIGINT` | No | FK to `server` (protect) |
| `address` | `INET` | No |  |
| `ip_type` | `VARCHAR(10)` | No |  |
| `assigned_date` | `DATE` | No |  |
| `released_date` | `DATE` | Yes | Null while the address is assigned |

---

### 3.23. `Repository` (Table: `repository`)
Source-code repositories.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `department_id` | `BIGINT` | No | FK to `department` (protect) |
| `vendor_id` | `BIGINT` | Yes | FK to `vendor` (protect) |
| `name` | `VARCHAR(150)` | No |  |
| `url` | `VARCHAR(500)` | No |  |
| `hosting_provider` | `VARCHAR(50)` | No |  |
| `visibility` | `VARCHAR(10)` | No | e.g. public or private |
| `ownership_type` | `VARCHAR(20)` | No |  |
| `last_commit_date` | `DATE` | Yes |  |
| `status` | `VARCHAR(20)` | No |  |
| `decommissioned_date` | `DATE` | Yes |  |
| `decommission_reason` | `VARCHAR(255)` | Yes |  |

---

### 3.24. `ProjectRepository` (Table: `project_repository`)
Many-to-many link between projects and repositories. It has no `id` column.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `project_id` | `BIGINT` | No | Part of the composite primary key. FK to `project` (protect) |
| `repository_id` | `BIGINT` | No | Part of the composite primary key. FK to `repository` (protect) |

**Table constraint**: `PRIMARY KEY (project_id, repository_id)`

---

### 3.25. `Deployment` (Table: `deployment`)
Which repository is deployed on which server, and when.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `repository_id` | `BIGINT` | No | FK to `repository` (protect) |
| `server_id` | `BIGINT` | No | FK to `server` (protect) |
| `deployed_date` | `DATE` | No |  |

---

### 3.26. `AccessGrant` (Table: `access_grant`)
Vendor access to one repository or one server.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `repository_id` | `BIGINT` | Yes | FK to `repository` (protect) |
| `server_id` | `BIGINT` | Yes | FK to `server` (protect) |
| `vendor_id` | `BIGINT` | No | FK to `vendor` (protect) |
| `account_name` | `VARCHAR(150)` | No |  |
| `access_level` | `VARCHAR(30)` | No |  |
| `revoked_date` | `DATE` | Yes | Null while access is in force |

**Table constraint**: `chk_access_grant_single_target`: exactly one of `repository_id`, `server_id`

---

### 3.27. `SupportVisit` (Table: `support_visit`)
On-site and remote vendor support visits.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `vendor_id` | `BIGINT` | Yes | FK to `vendor` (protect) |
| `staff_id` | `BIGINT` | No | FK to `staff` (protect) |
| `visitor_name` | `VARCHAR(150)` | No |  |
| `visit_type` | `VARCHAR(20)` | No |  |
| `reason` | `TEXT` | No |  |
| `started_at` | `TIMESTAMPTZ` | No |  |
| `ended_at` | `TIMESTAMPTZ` | Yes |  |
| `subject_type` | `VARCHAR(30)` | Yes | Kind of record visited; with `subject_id`, a loose reference with no foreign key |
| `subject_id` | `BIGINT` | Yes | ID of the record visited |
| `cause_of_issue` | `TEXT` | Yes |  |
| `solution` | `TEXT` | Yes |  |
| `remarks` | `TEXT` | Yes |  |
| `duration` | `INTERVAL` | Yes | Stored generated column: `ended_at - started_at` |

---

### 3.28. `Api` (Table: `api`)
Internal and external APIs.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `department_id` | `BIGINT` | No | FK to `department` (protect) |
| `vendor_id` | `BIGINT` | Yes | FK to `vendor` (protect) |
| `repository_id` | `BIGINT` | Yes | FK to `repository` (protect) |
| `server_id` | `BIGINT` | Yes | FK to `server` (protect) |
| `name` | `VARCHAR(150)` | No |  |
| `base_url` | `VARCHAR(500)` | No |  |
| `version` | `VARCHAR(20)` | No |  |
| `environment` | `VARCHAR(20)` | No |  |
| `provider_type` | `VARCHAR(20)` | No |  |
| `direction` | `VARCHAR(10)` | No | Inbound or outbound |
| `exposure` | `VARCHAR(20)` | No |  |
| `auth_method` | `VARCHAR(30)` | No |  |
| `sensitive_data` | `BOOLEAN` | No | Whether the API carries sensitive data |
| `status` | `VARCHAR(20)` | No |  |
| `deprecation_date` | `DATE` | Yes |  |
| `decommissioned_date` | `DATE` | Yes |  |
| `decommission_reason` | `VARCHAR(255)` | Yes |  |

---

### 3.29. `ApiConsumer` (Table: `api_consumer`)
Who consumes an API.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `api_id` | `BIGINT` | No | FK to `api` (protect) |
| `repository_id` | `BIGINT` | Yes | FK to `repository` (protect) |
| `server_id` | `BIGINT` | Yes | FK to `server` (protect) |
| `external_consumer` | `VARCHAR(150)` | Yes | Name of a consumer outside the inventory |

**Table constraint**: `chk_api_consumer_single_target`: exactly one of `repository_id`, `server_id`, `external_consumer`

---

### 3.30. `ResourceSnapshot` (Table: `resource_snapshot`)
Point-in-time RAM and disk usage of a server or a computer. CPU usage is not recorded.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `server_id` | `BIGINT` | Yes | FK to `server` (protect) |
| `computer_id` | `BIGINT` | Yes | FK to `computer` (protect) |
| `collected_at` | `TIMESTAMPTZ` | No | Dashboards use the newest snapshot per server or computer |
| `physical_disk_bytes` | `BIGINT` | No |  |
| `mounted_total_bytes` | `BIGINT` | No | Total mounted storage |
| `mounted_used_bytes` | `BIGINT` | No | Used mounted storage |
| `ram_total_mb` | `INTEGER` | No |  |
| `ram_used_mb` | `INTEGER` | No |  |

**Table constraint**: `chk_resource_snapshot_single_target`: exactly one of `server_id`, `computer_id`

---

**Backup and Disaster Recovery**

### 3.31. `BackupRecord` (Table: `backup_record`)
Backup policy of an application on a server.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `server_id` | `BIGINT` | No | FK to `server` (protect) |
| `application_id` | `BIGINT` | No | FK to `application` (protect) |
| `responsible_officer_id` | `BIGINT` | No | FK to `staff` (protect) |
| `backup_type` | `VARCHAR(30)` | No |  |
| `backup_category` | `VARCHAR(20)` | No | Choices: `application`, `database`, `file` |
| `backup_frequency` | `VARCHAR(30)` | No |  |
| `scheduled_time` | `TIME` | No |  |
| `destination` | `VARCHAR(100)` | No |  |
| `location` | `VARCHAR(150)` | No |  |
| `offsite_status` | `VARCHAR(20)` | No |  |
| `immutable_status` | `VARCHAR(20)` | No |  |
| `retention_days` | `INTEGER` | No | Days each backup is kept |
| `encryption_status` | `VARCHAR(20)` | No |  |
| `next_review_date` | `DATE` | No |  |
| `remarks` | `TEXT` | Yes |  |

**Table constraint**: `chk_backup_category_valid`: `backup_category` is `application`, `database`, or `file`

---

### 3.32. `BackupRun` (Table: `backup_run`)
Result of one backup execution.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `backup_record_id` | `BIGINT` | No | FK to `backup_record` (protect) |
| `started_at` | `TIMESTAMPTZ` | No |  |
| `status` | `VARCHAR(20)` | No | `SUCCESS`, `WARNING`, `FAILED` |
| `size_gb` | `NUMERIC(10, 2)` | No |  |
| `failure_details` | `TEXT` | Yes |  |

---

### 3.33. `RestoreTest` (Table: `restore_test`)
Restore verification of a backup policy.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `backup_record_id` | `BIGINT` | No | FK to `backup_record` (protect) |
| `tested_at` | `TIMESTAMPTZ` | No |  |
| `result` | `VARCHAR(20)` | No | `PASS`, `FAIL` |
| `remarks` | `TEXT` | Yes |  |

---

### 3.34. `DrSetup` (Table: `dr_setup`)
DR topology of an application; one setup per application.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `application_id` | `BIGINT` | No | `UNIQUE`. FK to `application` (protect) |
| `primary_dc_id` | `BIGINT` | No | FK to `data_center` (protect) |
| `dr_dc_id` | `BIGINT` | No | FK to `data_center` (protect) |
| `primary_server_id` | `BIGINT` | No | FK to `server` (protect) |
| `dr_server_id` | `BIGINT` | No | FK to `server` (protect) |
| `replication_method` | `VARCHAR(30)` | No |  |

**Table constraint**: `chk_dr_setup_distinct_sites_and_servers`: the primary and DR data centers differ, and so do the servers

---

### 3.35. `DrIssue` (Table: `dr_issue`)
Issues affecting a DR setup.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `dr_setup_id` | `BIGINT` | No | FK to `dr_setup` (protect) |
| `description` | `TEXT` | No |  |
| `status` | `VARCHAR(20)` | No |  |
| `responsible_officer_id` | `BIGINT` | No | FK to `staff` (protect) |
| `target_resolution_date` | `DATE` | No |  |
| `resolved_date` | `DATE` | Yes | Null while unresolved |
| `remarks` | `TEXT` | Yes |  |

---

### 3.36. `DrDrill` (Table: `dr_drill`)
DR drill results.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `dr_setup_id` | `BIGINT` | No | FK to `dr_setup` (protect) |
| `drill_date` | `DATE` | No |  |
| `result` | `VARCHAR(20)` | No |  |
| `rto_actual_min` | `INTEGER` | Yes | Recovery time achieved, in minutes; compared with `application.rto_requirement_min` |
| `restored_at` | `TIMESTAMPTZ` | Yes |  |
| `remarks` | `TEXT` | Yes |  |

---

### 3.37. `DrStatusLog` (Table: `dr_status_log`)
Periodic health, replication, and failover readiness checks.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `dr_setup_id` | `BIGINT` | No | FK to `dr_setup` (protect) |
| `checked_at` | `TIMESTAMPTZ` | No |  |
| `primary_site_status` | `VARCHAR(20)` | No |  |
| `dr_site_status` | `VARCHAR(20)` | No |  |
| `sync_status` | `VARCHAR(20)` | No |  |
| `last_successful_sync_at` | `TIMESTAMPTZ` | No |  |
| `replication_lag_sec` | `INTEGER` | No | Replication lag in seconds |
| `rpo_actual_min` | `INTEGER` | No | Data loss window in minutes; compared with `application.rpo_requirement_min` |
| `failover_readiness` | `VARCHAR(20)` | No |  |
| `remarks` | `TEXT` | Yes |  |

---

**Tables Owned by the `api` App**

### 3.38. `ServiceApiKey` (Table: `api_service_key`)
Hashed keys for machine-to-machine clients. No endpoint accepts these keys yet.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `name` | `VARCHAR(100)` | No |  |
| `prefix` | `VARCHAR(16)` | No | `UNIQUE`. Public lookup part of the key |
| `key_hash` | `VARCHAR(64)` | No | `UNIQUE`. SHA-256 of the full key; the key itself is never stored |
| `scope` | `VARCHAR(128)` | No | Comma-separated scopes, or `*`; defaults to `monitoring:write` |
| `is_active` | `BOOLEAN` | No |  |
| `expires_at` | `TIMESTAMPTZ` | Yes | Null means no expiry |
| `last_used_at` | `TIMESTAMPTZ` | Yes |  |
| `created_by_id` | `INTEGER` | Yes | FK to `auth_user` (set null) |
| `created_at` | `TIMESTAMPTZ` | No |  |

---

### 3.39. `ApplicationProfile` (Table: `api_application_profile`)
Operational details of an application, matching the 33-column Excel system inventory sheet. Kept apart so that `application` stays identical to the reference SQL schema.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `application_id` | `BIGINT` | No | `UNIQUE`. FK to `application` (cascade) |
| `application_code` | `VARCHAR(150)` | Yes | Display ID; the API returns `APP-{id}` when blank |
| `business_function` | `VARCHAR(255)` | Yes |  |
| `application_owner` | `VARCHAR(150)` | Yes |  |
| `technical_focal_person` | `VARCHAR(150)` | Yes |  |
| `environment` | `VARCHAR(50)` | Yes |  |
| `server_name` | `VARCHAR(150)` | Yes | Free text, not a link to `server` |
| `hostname` | `VARCHAR(150)` | Yes |  |
| `vm_name` | `VARCHAR(150)` | Yes |  |
| `vm_host` | `VARCHAR(150)` | Yes |  |
| `operating_system` | `VARCHAR(100)` | Yes |  |
| `os_version` | `VARCHAR(100)` | Yes |  |
| `primary_dc` | `VARCHAR(150)` | Yes | Free text, not a link to `data_center` |
| `dr_site` | `VARCHAR(150)` | Yes |  |
| `internal_ip` | `INET` | Yes |  |
| `public_ip` | `INET` | Yes |  |
| `cpu_vcpu` | `VARCHAR(50)` | Yes |  |
| `total_ram_gb` | `NUMERIC(10, 2)` | Yes |  |
| `total_storage_gb` | `NUMERIC(12, 2)` | Yes |  |
| `used_storage_gb` | `NUMERIC(12, 2)` | Yes | The API rejects a value above `total_storage_gb` |
| `database_type` | `VARCHAR(100)` | Yes |  |
| `application_version` | `VARCHAR(50)` | Yes |  |
| `dependencies` | `TEXT` | Yes |  |
| `fallback_system` | `VARCHAR(150)` | Yes |  |
| `vendor_name` | `VARCHAR(200)` | Yes | Free text, not a link to `vendor` |
| `support_contract_expiry` | `DATE` | Yes |  |
| `production_go_live_date` | `DATE` | Yes |  |
| `last_review_date` | `DATE` | Yes |  |
| `system_status` | `VARCHAR(50)` | Yes | `HEALTHY`, `WARNING`, `CRITICAL`; feeds the dashboard indicators |
| `remarks` | `TEXT` | Yes |  |

---

### 3.40. `InventoryEdit` (Table: `api_inventory_edit`)
Who last edited an application or a server, and when. No row means the record was never edited.

| Column | PostgreSQL Type | Nullable | Constraints and Notes |
|:---|:---|:---:|:---|
| `id` | `BIGINT` | No | Primary key (identity) |
| `application_id` | `BIGINT` | Yes | `UNIQUE`. FK to `application` (cascade) |
| `server_id` | `BIGINT` | Yes | `UNIQUE`. FK to `server` (cascade) |
| `edited_by_id` | `INTEGER` | Yes | FK to `auth_user` (set null) |
| `edited_at` | `TIMESTAMPTZ` | No | Updated only when an edit changes the record |

**Table constraint**: `api_inventory_edit_one_target`: exactly one of `application_id`, `server_id`

---

## 4. Enumerations & Value Choices Reference

### Form Factors & Asset Types
- **Computer Types**: `DESKTOP`, `LAPTOP`, `ALL_IN_ONE`, `MINI_PC`, `SERVER`
- **Printer Types**: `LASER`, `INKJET`, `DOT_MATRIX`, `THERMAL`, `OTHER`
- **Asset Types**: `COMPUTER`, `PRINTER`

### Hardware Configurations
- **RAM Options**: `4GB`, `8GB`, `16GB`, `32GB`
- **Storage Types**: `HDD`, `SSD`
- **Storage Capacities**: `128 GB`, `256 GB`, `512 GB`, `1 TB`, `2 TB`
- **Operating Systems**: `WINDOWS_10`, `WINDOWS_11`, `WINDOWS_7`, `MACOS`, `OTHER`

### Statuses & Workflows
- **Asset Status**: `ACTIVE`, `INACTIVE`, `REPAIR`, `DISPOSED`
- **Log Types**: `UPDATE`, `ERROR`, `MAINTENANCE`, `ASSIGNMENT`, `SECURITY`, `OTHER`, `SOFTWARE`, `NETWORK`
- **Log Resolution**: `RESOLVED`, `UNRESOLVED`, `IN_PROGRESS`, `REFERRED_TO_DISPOSAL`

### Decommission & Security Sanitization
- **Disposal Methods**: `AUCTION` (Sale), `E_WASTE` (Recycling), `DONATION` (Transfer), `SCRAP` (Cannibalize Parts), `DESTROYED` (Physical Destruction), `WRITE_OFF` (Loss), `RETURN_TO_VENDOR` (Buyback)
- **Disposal Reasons**: `OBSOLETE`, `BEYOND_ECONOMIC_REPAIR`, `PHYSICAL_DAMAGE`, `UPGRADED`, `SECURITY_DECOMMISSION`, `LOST_STOLEN`
- **Sanitization Standards**: `NIST_800_88` (NIST SP 800-88 Purge/Clear), `DOD_5220_22_M` (DoD 5220.22-M 3-Pass Wipe), `PHYSICAL_DESTRUCTION` (Degaussing/Shredding), `STORAGE_REMOVED`, `FACTORY_RESET`, `NA`

### Systems, Backup & DR
Apart from the backup category, these columns are free text. The values below are the ones the web forms offer; the dashboard compares them case-insensitively, so API clients should use the same ones.

- **Server Type**: `VM`, `PHYSICAL`
- **Server Environment**: `production`, `staging`, `development`, `dr`
- **Server Status**: `ACTIVE`, `INACTIVE`, `MAINTENANCE`
- **Application Criticality**: `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`
- **Backup Category** (enforced): `application`, `database`, `file`
- **Offsite and Immutable Status**: `YES`, `NO`
- **Encryption Status**: `ENCRYPTED`, `UNENCRYPTED`
- **Backup Run Status**: `SUCCESS`, `WARNING`, `FAILED`
- **Restore Test and DR Drill Result**: `PASS`, `FAIL`
- **DR Site Status** (primary and DR): `UP`, `DEGRADED`, `DOWN`
- **DR Sync Status**: `SYNCED`, `WARNING`, `CRITICAL`
- **Failover Readiness**: `READY`, `NOT_READY`
- **DR Issue Status**: `OPEN`, `IN_PROGRESS`, `RESOLVED`

---

## 5. Automated ID Generation Logic

Both `ComputerLog` and `DisposalRecord` generate human-readable institutional tracking identifiers automatically in their overridden `save()` lifecycle:

```python
# ComputerLog Auto-ID Format: LOG-YYYY-XXXX (where XXXX is 8800 + primary key)
if is_new and not self.log_id:
    year = self.log_date.year if self.log_date else timezone.now().year
    self.log_id = f"LOG-{year}-{8800 + self.id}"
    ComputerLog.objects.filter(pk=self.pk).update(log_id=self.log_id)

# DisposalRecord Auto-ID Format: DSP-YYYY-X
if is_new and not self.disposal_id:
    year = self.disposal_date.year if self.disposal_date else timezone.now().year
    self.disposal_id = f"DSP-{year}-{self.id}"
    DisposalRecord.objects.filter(pk=self.pk).update(disposal_id=self.disposal_id)
```

---

## 6. License Triggers

Migration `inventory.0023_add_license_triggers` installs two PostgreSQL triggers. They also apply to raw SQL. The installation trigger locks the license row so that concurrent installations cannot exceed the seat count. The API checks the same rules first to return readable errors.

| Trigger | Fires | Rejects |
|:---|:---|:---|
| `trg_check_installation` on `installation` | Before insert or update, for live installations (`uninstall_date` is null) | No license for software that is not open source; a license for different software; a decommissioned license; no free seats |
| `trg_check_license` on `license` | Before update | Decommissioning a license that still has live installations; a seat count below the number of live installations |

---

## 7. Changing the Schema

1. Edit the models and run `python manage.py makemigrations`.
2. Review the generated migration and apply it with `python manage.py migrate`. The backend container also applies pending migrations each time it starts.
3. Run `python manage.py makemigrations --check --dry-run` to confirm that models and migrations agree.
4. Update this document.

Triggers are raw SQL, so `makemigrations` does not detect changes to them. Write a `RunSQL` migration instead.
