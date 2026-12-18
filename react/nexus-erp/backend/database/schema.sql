-- =====================================================================
--  NEXUS ERP · CRM · HRM · SCM · CMS  —  MySQL 8 schema
--  Run:  npm run db:init   (or import this file in phpMyAdmin)
--  Charset utf8mb4 so emojis / ₹ / Hindi / Marathi text are stored safely.
-- =====================================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
--  1. ADMINISTRATION
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(60)  NOT NULL UNIQUE,
  description   VARCHAR(255) NULL,
  permissions   TEXT         NULL COMMENT 'JSON text e.g. {"invoices":["view","create"]}',
  status        VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(160) NOT NULL UNIQUE,
  phone          VARCHAR(20)  NULL,
  password_hash  VARCHAR(255) NOT NULL,
  role_id        INT UNSIGNED NULL,
  avatar_url     VARCHAR(500) NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'active',
  last_login_at  DATETIME     NULL,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_users_role (role_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  `key`       VARCHAR(100) PRIMARY KEY,
  `value`     TEXT NULL,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_logs (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NULL,
  action       VARCHAR(30)  NOT NULL,
  module       VARCHAR(60)  NOT NULL,
  record_id    BIGINT UNSIGNED NULL,
  description  VARCHAR(500) NULL,
  ip           VARCHAR(60)  NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_logs_module (module, record_id),
  KEY idx_logs_created (created_at),
  CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  url         VARCHAR(500) NOT NULL,
  file_name   VARCHAR(255) NULL,
  alt         VARCHAR(255) NULL,
  mime        VARCHAR(100) NULL,
  size        INT UNSIGNED NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  2. MASTERS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS taxes (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(60)  NOT NULL,
  rate        DECIMAL(6,2) NOT NULL DEFAULT 0,
  type        VARCHAR(20)  NOT NULL DEFAULT 'GST',
  status      VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS currencies (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code           VARCHAR(3)    NOT NULL UNIQUE,
  name           VARCHAR(60)   NOT NULL,
  symbol         VARCHAR(10)   NOT NULL,
  exchange_rate  DECIMAL(12,4) NOT NULL DEFAULT 1,
  is_default     TINYINT(1)    NOT NULL DEFAULT 0,
  status         VARCHAR(20)   NOT NULL DEFAULT 'active',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS units (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(60) NOT NULL,
  short_name  VARCHAR(15) NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_modes (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(60)  NOT NULL,
  description  VARCHAR(255) NULL,
  status       VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  3. CRM
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(150)  NOT NULL,
  company           VARCHAR(150)  NULL,
  email             VARCHAR(160)  NULL,
  phone             VARCHAR(20)   NULL,
  gstin             VARCHAR(15)   NULL,
  type              VARCHAR(20)   NOT NULL DEFAULT 'business',
  billing_address   TEXT          NULL,
  shipping_address  TEXT          NULL,
  city              VARCHAR(80)   NULL,
  state             VARCHAR(80)   NULL,
  pincode           VARCHAR(10)   NULL,
  country           VARCHAR(80)   NULL DEFAULT 'India',
  credit_limit      DECIMAL(14,2) NULL DEFAULT 0,
  status            VARCHAR(20)   NOT NULL DEFAULT 'active',
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_customers_name (name),
  KEY idx_customers_status (status),
  KEY idx_customers_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leads (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(150)  NOT NULL,
  company         VARCHAR(150)  NULL,
  email           VARCHAR(160)  NULL,
  phone           VARCHAR(20)   NULL,
  source          VARCHAR(30)   NULL,
  status          VARCHAR(20)   NOT NULL DEFAULT 'new',
  assigned_to     INT UNSIGNED  NULL,
  value           DECIMAL(14,2) NULL DEFAULT 0,
  follow_up_date  DATE          NULL,
  notes           TEXT          NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_leads_status (status),
  KEY idx_leads_assigned (assigned_to),
  CONSTRAINT fk_leads_user FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS deals (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(200)  NOT NULL,
  customer_id  INT UNSIGNED  NULL,
  value        DECIMAL(14,2) NOT NULL DEFAULT 0,
  stage        VARCHAR(20)   NOT NULL DEFAULT 'prospect',
  probability  TINYINT UNSIGNED NULL DEFAULT 10,
  close_date   DATE          NULL,
  owner_id     INT UNSIGNED  NULL,
  notes        TEXT          NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_deals_stage (stage),
  CONSTRAINT fk_deals_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  CONSTRAINT fk_deals_owner    FOREIGN KEY (owner_id)    REFERENCES users(id)     ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tickets (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ticket_no    VARCHAR(30)  NULL UNIQUE,
  customer_id  INT UNSIGNED NULL,
  subject      VARCHAR(255) NOT NULL,
  priority     VARCHAR(20)  NOT NULL DEFAULT 'medium',
  status       VARCHAR(20)  NOT NULL DEFAULT 'open',
  assigned_to  INT UNSIGNED NULL,
  description  TEXT         NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_tickets_status (status, priority),
  CONSTRAINT fk_tickets_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  CONSTRAINT fk_tickets_user     FOREIGN KEY (assigned_to) REFERENCES users(id)     ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  4. FINANCE / ERP
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS accounts (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code             VARCHAR(20)   NOT NULL UNIQUE,
  name             VARCHAR(150)  NOT NULL,
  type             VARCHAR(20)   NOT NULL COMMENT 'asset|liability|equity|income|expense',
  opening_balance  DECIMAL(14,2) NOT NULL DEFAULT 0,
  description      VARCHAR(255)  NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'active',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoices (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_no        VARCHAR(40)   NULL UNIQUE,
  customer_id       INT UNSIGNED  NOT NULL,
  invoice_date      DATE          NOT NULL,
  due_date          DATE          NULL,
  reference_no      VARCHAR(60)   NULL COMMENT 'PO / order reference',
  place_of_supply   VARCHAR(80)   NULL,
  currency          VARCHAR(3)    NOT NULL DEFAULT 'INR',
  billing_address   TEXT          NULL,
  shipping_address  TEXT          NULL,
  subtotal          DECIMAL(14,2) NOT NULL DEFAULT 0,
  discount_total    DECIMAL(14,2) NOT NULL DEFAULT 0,
  taxable_total     DECIMAL(14,2) NOT NULL DEFAULT 0,
  tax_total         DECIMAL(14,2) NOT NULL DEFAULT 0,
  cgst              DECIMAL(14,2) NOT NULL DEFAULT 0,
  sgst              DECIMAL(14,2) NOT NULL DEFAULT 0,
  igst              DECIMAL(14,2) NOT NULL DEFAULT 0,
  shipping_charge   DECIMAL(14,2) NOT NULL DEFAULT 0,
  round_off         DECIMAL(8,2)  NOT NULL DEFAULT 0,
  grand_total       DECIMAL(14,2) NOT NULL DEFAULT 0,
  amount_paid       DECIMAL(14,2) NOT NULL DEFAULT 0,
  balance_due       DECIMAL(14,2) NOT NULL DEFAULT 0,
  status            VARCHAR(20)   NOT NULL DEFAULT 'draft' COMMENT 'draft|sent|partial|paid|overdue|cancelled',
  notes             TEXT          NULL,
  terms             TEXT          NULL,
  created_by        INT UNSIGNED  NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_invoices_status (status),
  KEY idx_invoices_date (invoice_date),
  KEY idx_invoices_customer (customer_id),
  CONSTRAINT fk_invoices_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_invoices_user     FOREIGN KEY (created_by)  REFERENCES users(id)     ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoice_items (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id      INT UNSIGNED  NOT NULL,
  product_id      INT UNSIGNED  NULL,
  description     VARCHAR(500)  NOT NULL,
  hsn             VARCHAR(12)   NULL,
  qty             DECIMAL(12,3) NOT NULL DEFAULT 1,
  unit            VARCHAR(15)   NULL,
  rate            DECIMAL(14,2) NOT NULL DEFAULT 0,
  discount_pct    DECIMAL(5,2)  NOT NULL DEFAULT 0,
  tax_rate        DECIMAL(5,2)  NOT NULL DEFAULT 0,
  taxable_amount  DECIMAL(14,2) NOT NULL DEFAULT 0,
  tax_amount      DECIMAL(14,2) NOT NULL DEFAULT 0,
  amount          DECIMAL(14,2) NOT NULL DEFAULT 0,
  sort_order      SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  KEY idx_items_invoice (invoice_id),
  CONSTRAINT fk_items_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_no    VARCHAR(30)   NULL UNIQUE,
  invoice_id    INT UNSIGNED  NULL,
  customer_id   INT UNSIGNED  NULL,
  payment_date  DATE          NOT NULL,
  amount        DECIMAL(14,2) NOT NULL,
  mode          VARCHAR(30)   NULL,
  reference     VARCHAR(100)  NULL,
  notes         TEXT          NULL,
  status        VARCHAR(20)   NOT NULL DEFAULT 'received',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_payments_date (payment_date),
  CONSTRAINT fk_payments_invoice  FOREIGN KEY (invoice_id)  REFERENCES invoices(id)  ON DELETE SET NULL,
  CONSTRAINT fk_payments_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS expenses (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  expense_no    VARCHAR(30)   NULL UNIQUE,
  expense_date  DATE          NOT NULL,
  category      VARCHAR(40)   NOT NULL,
  vendor        VARCHAR(150)  NULL,
  amount        DECIMAL(14,2) NOT NULL,
  tax_amount    DECIMAL(14,2) NOT NULL DEFAULT 0,
  payment_mode  VARCHAR(30)   NULL,
  reference     VARCHAR(100)  NULL,
  notes         TEXT          NULL,
  status        VARCHAR(20)   NOT NULL DEFAULT 'paid',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_expenses_date (expense_date),
  KEY idx_expenses_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_orders (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  po_no          VARCHAR(30)   NULL UNIQUE,
  supplier_id    INT UNSIGNED  NOT NULL,
  warehouse_id   INT UNSIGNED  NULL,
  order_date     DATE          NOT NULL,
  expected_date  DATE          NULL,
  total          DECIMAL(14,2) NOT NULL DEFAULT 0,
  status         VARCHAR(20)   NOT NULL DEFAULT 'draft',
  notes          TEXT          NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_po_supplier  FOREIGN KEY (supplier_id)  REFERENCES suppliers(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_po_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  5. HRM
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  code         VARCHAR(10)  NULL,
  head_id      INT UNSIGNED NULL COMMENT 'employees.id (no FK to avoid circular dependency)',
  description  VARCHAR(255) NULL,
  status       VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS designations (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  department_id  INT UNSIGNED NULL,
  level          VARCHAR(20)  NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_desig_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employees (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  emp_code         VARCHAR(20)   NULL UNIQUE,
  first_name       VARCHAR(80)   NOT NULL,
  last_name        VARCHAR(80)   NOT NULL,
  email            VARCHAR(160)  NOT NULL UNIQUE,
  phone            VARCHAR(20)   NULL,
  gender           VARCHAR(10)   NULL,
  dob              DATE          NULL,
  department_id    INT UNSIGNED  NULL,
  designation_id   INT UNSIGNED  NULL,
  join_date        DATE          NOT NULL,
  employment_type  VARCHAR(20)   NOT NULL DEFAULT 'full_time',
  salary           DECIMAL(12,2) NULL DEFAULT 0,
  city             VARCHAR(80)   NULL,
  address          TEXT          NULL,
  photo_url        VARCHAR(500)  NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'active',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_emp_status (status),
  CONSTRAINT fk_emp_dept  FOREIGN KEY (department_id)  REFERENCES departments(id)  ON DELETE SET NULL,
  CONSTRAINT fk_emp_desig FOREIGN KEY (designation_id) REFERENCES designations(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id  INT UNSIGNED NOT NULL,
  att_date     DATE         NOT NULL,
  check_in     TIME         NULL,
  check_out    TIME         NULL,
  work_hours   DECIMAL(5,2) NULL,
  status       VARCHAR(20)  NOT NULL DEFAULT 'present',
  notes        VARCHAR(255) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_att_emp_date (employee_id, att_date),
  CONSTRAINT fk_att_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leaves (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id  INT UNSIGNED NOT NULL,
  leave_type   VARCHAR(20)  NOT NULL,
  from_date    DATE         NOT NULL,
  to_date      DATE         NOT NULL,
  days         DECIMAL(5,1) NULL,
  reason       TEXT         NULL,
  status       VARCHAR(20)  NOT NULL DEFAULT 'pending',
  approved_by  INT UNSIGNED NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_emp  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_leave_user FOREIGN KEY (approved_by) REFERENCES users(id)     ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payroll (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id  INT UNSIGNED  NOT NULL,
  pay_month    CHAR(7)       NOT NULL COMMENT 'YYYY-MM',
  basic        DECIMAL(12,2) NOT NULL DEFAULT 0,
  hra          DECIMAL(12,2) NOT NULL DEFAULT 0,
  allowances   DECIMAL(12,2) NOT NULL DEFAULT 0,
  deductions   DECIMAL(12,2) NOT NULL DEFAULT 0,
  tax          DECIMAL(12,2) NOT NULL DEFAULT 0,
  net_pay      DECIMAL(12,2) NOT NULL DEFAULT 0,
  status       VARCHAR(20)   NOT NULL DEFAULT 'draft',
  paid_on      DATE          NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payroll_emp_month (employee_id, pay_month),
  CONSTRAINT fk_payroll_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  6. SUPPLY CHAIN / INVENTORY
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL,
  slug         VARCHAR(120) NULL UNIQUE,
  description  VARCHAR(255) NULL,
  status       VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sku             VARCHAR(40)   NOT NULL UNIQUE,
  name            VARCHAR(200)  NOT NULL,
  category_id     INT UNSIGNED  NULL,
  unit_id         INT UNSIGNED  NULL,
  hsn             VARCHAR(12)   NULL,
  description     TEXT          NULL,
  purchase_price  DECIMAL(14,2) NOT NULL DEFAULT 0,
  sale_price      DECIMAL(14,2) NOT NULL DEFAULT 0,
  tax_rate        DECIMAL(5,2)  NOT NULL DEFAULT 18,
  stock_qty       DECIMAL(12,3) NOT NULL DEFAULT 0,
  reorder_level   DECIMAL(12,3) NOT NULL DEFAULT 0,
  image_url       VARCHAR(500)  NULL,
  status          VARCHAR(20)   NOT NULL DEFAULT 'active',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_products_name (name),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_products_unit     FOREIGN KEY (unit_id)     REFERENCES units(id)      ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS warehouses (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(20)  NOT NULL UNIQUE,
  name        VARCHAR(120) NOT NULL,
  location    VARCHAR(255) NULL,
  manager     VARCHAR(120) NULL,
  phone       VARCHAR(20)  NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS suppliers (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(150) NOT NULL,
  contact_person  VARCHAR(120) NULL,
  email           VARCHAR(160) NULL,
  phone           VARCHAR(20)  NULL,
  gstin           VARCHAR(15)  NULL,
  city            VARCHAR(80)  NULL,
  state           VARCHAR(80)  NULL,
  payment_terms   VARCHAR(20)  NULL,
  address         TEXT         NULL,
  status          VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_movements (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id     INT UNSIGNED  NOT NULL,
  warehouse_id   INT UNSIGNED  NULL,
  type           VARCHAR(10)   NOT NULL COMMENT 'in|out|adjust',
  qty            DECIMAL(12,3) NOT NULL,
  movement_date  DATE          NOT NULL,
  reference      VARCHAR(100)  NULL,
  notes          VARCHAR(255)  NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_stock_date (movement_date),
  CONSTRAINT fk_stock_product   FOREIGN KEY (product_id)   REFERENCES products(id)   ON DELETE CASCADE,
  CONSTRAINT fk_stock_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  7. CMS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pages (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title             VARCHAR(200) NOT NULL,
  slug              VARCHAR(220) NOT NULL UNIQUE,
  content           LONGTEXT     NULL,
  meta_title        VARCHAR(200) NULL,
  meta_description  VARCHAR(320) NULL,
  status            VARCHAR(20)  NOT NULL DEFAULT 'draft',
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS posts (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(220) NOT NULL,
  slug            VARCHAR(240) NOT NULL UNIQUE,
  excerpt         VARCHAR(500) NULL,
  content         LONGTEXT     NULL,
  category        VARCHAR(40)  NULL,
  tags            VARCHAR(255) NULL,
  featured_image  VARCHAR(500) NULL,
  author_id       INT UNSIGNED NULL,
  status          VARCHAR(20)  NOT NULL DEFAULT 'draft',
  published_at    DATE         NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_posts_status (status, published_at),
  CONSTRAINT fk_posts_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS banners (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(200) NOT NULL,
  subtitle     VARCHAR(300) NULL,
  image_url    VARCHAR(500) NULL,
  button_text  VARCHAR(60)  NULL,
  link         VARCHAR(500) NULL,
  position     VARCHAR(30)  NOT NULL DEFAULT 'home_hero',
  sort_order   SMALLINT     NOT NULL DEFAULT 0,
  status       VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faqs (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  question    VARCHAR(300) NOT NULL,
  answer      TEXT         NOT NULL,
  category    VARCHAR(60)  NULL,
  sort_order  SMALLINT     NOT NULL DEFAULT 0,
  status      VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS testimonials (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(120) NOT NULL,
  designation  VARCHAR(120) NULL,
  company      VARCHAR(150) NULL,
  rating       TINYINT UNSIGNED NOT NULL DEFAULT 5,
  photo_url    VARCHAR(500) NULL,
  message      TEXT         NOT NULL,
  status       VARCHAR(20)  NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  8. MAILBOX (Gmail-style, SMTP send + IMAP receive)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS emails (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id         INT UNSIGNED NULL,
  folder           VARCHAR(20)  NOT NULL DEFAULT 'inbox' COMMENT 'inbox|sent|drafts|archive|spam|trash',
  message_id       VARCHAR(255) NULL UNIQUE COMMENT 'RFC Message-ID (dedupe for IMAP sync)',
  in_reply_to      VARCHAR(255) NULL,
  from_name        VARCHAR(160) NULL,
  from_email       VARCHAR(160) NULL,
  to_emails        TEXT         NULL,
  cc               TEXT         NULL,
  bcc              TEXT         NULL,
  subject          VARCHAR(500) NULL,
  body_html        LONGTEXT     NULL,
  body_text        LONGTEXT     NULL,
  is_read          TINYINT(1)   NOT NULL DEFAULT 0,
  is_starred       TINYINT(1)   NOT NULL DEFAULT 0,
  has_attachments  TINYINT(1)   NOT NULL DEFAULT 0,
  labels           VARCHAR(255) NULL,
  sent_at          DATETIME     NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_emails_folder (folder, is_read),
  KEY idx_emails_date (sent_at),
  CONSTRAINT fk_emails_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_attachments (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email_id   BIGINT UNSIGNED NOT NULL,
  filename   VARCHAR(255) NOT NULL,
  url        VARCHAR(500) NOT NULL,
  mime       VARCHAR(100) NULL,
  size       INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_attach_email FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
