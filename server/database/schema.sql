CREATE TABLE IF NOT EXISTS quotations (
  quotation_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product VARCHAR(255) NULL,
  quantity INT NULL,
  name VARCHAR(255) NULL,
  company VARCHAR(255) NULL,
  address TEXT NULL,
  contact_number VARCHAR(50) NULL,
  items TEXT NULL,
  remark TEXT NULL,
  needed_by DATE NULL,
  delivery_method VARCHAR(50) NULL,
  delivery_address TEXT NULL,
  bus_terminal VARCHAR(255) NULL,
  item_total DECIMAL(10,2) NULL,
  delivery_fee DECIMAL(10,2) NULL,
  final_total DECIMAL(10,2) NULL,
  payment_status VARCHAR(50) NULL,
  payment_receipt_path VARCHAR(512) NULL,
  receipt_uploaded_at DATETIME NULL,
  reject_reason TEXT NULL,
  payment_reject_reason TEXT NULL,
  customer_id INT UNSIGNED NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Quotation Requested',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (quotation_id)
) ENGINE=InnoDB;

ALTER TABLE quotations
  MODIFY product VARCHAR(255) NULL,
  MODIFY quantity INT NULL,
  MODIFY name VARCHAR(255) NULL,
  MODIFY company VARCHAR(255) NULL,
  MODIFY address TEXT NULL,
  MODIFY contact_number VARCHAR(50) NULL,
  MODIFY items TEXT NULL;

SET @remark_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'remark'
);
SET @add_remark_sql := IF(
  @remark_column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN remark TEXT NULL',
  'SELECT 1'
);
PREPARE add_remark_stmt FROM @add_remark_sql;
EXECUTE add_remark_stmt;
DEALLOCATE PREPARE add_remark_stmt;

SET @needed_by_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'needed_by'
);
SET @add_needed_by_sql := IF(
  @needed_by_column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN needed_by DATE NULL',
  'SELECT 1'
);
PREPARE add_needed_by_stmt FROM @add_needed_by_sql;
EXECUTE add_needed_by_stmt;
DEALLOCATE PREPARE add_needed_by_stmt;

SET @delivery_method_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'delivery_method'
);
SET @add_delivery_method_sql := IF(
  @delivery_method_column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN delivery_method VARCHAR(50) NULL',
  'SELECT 1'
);
PREPARE add_delivery_method_stmt FROM @add_delivery_method_sql;
EXECUTE add_delivery_method_stmt;
DEALLOCATE PREPARE add_delivery_method_stmt;

SET @delivery_address_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'delivery_address'
);
SET @add_delivery_address_sql := IF(
  @delivery_address_column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN delivery_address TEXT NULL',
  'SELECT 1'
);
PREPARE add_delivery_address_stmt FROM @add_delivery_address_sql;
EXECUTE add_delivery_address_stmt;
DEALLOCATE PREPARE add_delivery_address_stmt;

SET @bus_terminal_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'bus_terminal'
);
SET @add_bus_terminal_sql := IF(
  @bus_terminal_column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN bus_terminal VARCHAR(255) NULL',
  'SELECT 1'
);
PREPARE add_bus_terminal_stmt FROM @add_bus_terminal_sql;
EXECUTE add_bus_terminal_stmt;
DEALLOCATE PREPARE add_bus_terminal_stmt;

SET @delivery_fee_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'delivery_fee'
);
SET @add_delivery_fee_sql := IF(
  @delivery_fee_column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN delivery_fee DECIMAL(10,2) NULL',
  'SELECT 1'
);
PREPARE add_delivery_fee_stmt FROM @add_delivery_fee_sql;
EXECUTE add_delivery_fee_stmt;
DEALLOCATE PREPARE add_delivery_fee_stmt;

SET @final_total_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'final_total'
);
SET @add_final_total_sql := IF(
  @final_total_column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN final_total DECIMAL(10,2) NULL',
  'SELECT 1'
);
PREPARE add_final_total_stmt FROM @add_final_total_sql;
EXECUTE add_final_total_stmt;
DEALLOCATE PREPARE add_final_total_stmt;

CREATE TABLE IF NOT EXISTS quotation_status_history (
  history_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quotation_id INT UNSIGNED NOT NULL,
  status VARCHAR(50) NOT NULL,
  changed_by VARCHAR(255) NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (history_id),
  KEY idx_status_history_quotation_id (quotation_id),
  CONSTRAINT fk_status_history_quotation
    FOREIGN KEY (quotation_id) REFERENCES quotations (quotation_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quotation_items (
  item_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quotation_id INT UNSIGNED NOT NULL,
  service_type VARCHAR(100) NOT NULL,
  item_details JSON NOT NULL,
  quantity INT UNSIGNED NULL,
  artwork_path VARCHAR(512) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (item_id),
  KEY idx_quotation_items_quotation_id (quotation_id),
  CONSTRAINT fk_quotation_items_quotation
    FOREIGN KEY (quotation_id) REFERENCES quotations (quotation_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- Login accounts. Sign-up on the website always creates the 'user' role.
CREATE TABLE IF NOT EXISTS users (
  user_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash CHAR(64) NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  PRIMARY KEY (token_hash),
  KEY idx_user_sessions_user_id (user_id),
  CONSTRAINT fk_user_sessions_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_push_subscriptions_customer_id (customer_id),
  CONSTRAINT fk_push_subscriptions_customer
    FOREIGN KEY (customer_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NOT NULL,
  quotation_id INT UNSIGNED NULL,
  type VARCHAR(64) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_customer_unread (customer_id, is_read, created_at),
  KEY idx_notifications_quotation_id (quotation_id),
  CONSTRAINT fk_notifications_customer
    FOREIGN KEY (customer_id) REFERENCES users (user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_notifications_quotation
    FOREIGN KEY (quotation_id) REFERENCES quotations (quotation_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
