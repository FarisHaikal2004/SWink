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
}
