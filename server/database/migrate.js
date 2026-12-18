import pool from "../config/database.js";

// Adds columns introduced after the first setup, so an existing database keeps working.
export async function addMissingColumns() {
  const columns = [
    ["needed_by", "DATE NULL"],
    ["delivery_method", "VARCHAR(50) NULL"],
    ["delivery_address", "TEXT NULL"],
    ["bus_terminal", "VARCHAR(255) NULL"],
    ["item_total", "DECIMAL(10,2) NULL"],
    ["delivery_fee", "DECIMAL(10,2) NULL"],
    ["final_total", "DECIMAL(10,2) NULL"],
    ["payment_status", "VARCHAR(50) NULL"],
    ["payment_receipt_path", "VARCHAR(512) NULL"],
    ["receipt_uploaded_at", "DATETIME NULL"],
    ["reject_reason", "TEXT NULL"],
    ["payment_reject_reason", "TEXT NULL"],
    ["customer_id", "INT UNSIGNED NULL"],
  ];

  for (const [name, definition] of columns) {
    try {
      await pool.query(`ALTER TABLE quotations ADD COLUMN ${name} ${definition}`);
      console.log(`Database updated: added quotations.${name}`);
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }

  }

  await pool.execute(`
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
    ) ENGINE=InnoDB
  `);

  await pool.execute(`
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
    ) ENGINE=InnoDB
  `);

  await pool.execute(`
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
    ) ENGINE=InnoDB
  `);

  await pool.execute(`
    UPDATE quotations
    SET status = CASE
      WHEN status = 'Approved' THEN 'Approved – Waiting for Payment'
      WHEN status = 'Ready' AND delivery_method = 'Pickup' THEN 'Ready for Pickup'
      WHEN status = 'Ready' AND delivery_method IN ('Bus', 'Courier') THEN 'Waiting for Delivery'
      WHEN status = 'Ready' THEN 'In Production'
      WHEN status IN ('Tailoring', 'Printing', 'Finishing') THEN 'In Production'
      ELSE status
    END
    WHERE status IN ('Approved', 'Ready', 'Tailoring', 'Printing', 'Finishing')
  `);
}
