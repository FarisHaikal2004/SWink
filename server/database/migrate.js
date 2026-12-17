import pool from "../config/database.js";

// Adds columns introduced after the first setup, so an existing database keeps working.
export async function addMissingColumns() {
  const columns = [
    ["needed_by", "DATE NULL"],
    ["delivery_method", "VARCHAR(50) NULL"],
    ["delivery_address", "TEXT NULL"],
    ["delivery_fee", "DECIMAL(10,2) NULL"],
    ["final_total", "DECIMAL(10,2) NULL"],
  ];

  for (const [name, definition] of columns) {
    try {
      await pool.query(`ALTER TABLE quotations ADD COLUMN ${name} ${definition}`);
      console.log(`Database updated: added quotations.${name}`);
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
  }
}
