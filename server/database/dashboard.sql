-- Tables the customer dashboard reads.
-- Import into the same database as schema.sql, after schema.sql.
-- Safe to import more than once. It does not delete anything.

CREATE TABLE IF NOT EXISTS products (
  product_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category VARCHAR(100) NOT NULL,
  product_name VARCHAR(150) NOT NULL,
  -- Text, so the page shows "RM XX.XX" until the real prices are filled in.
  placeholder_price VARCHAR(20) NOT NULL DEFAULT 'RM XX.XX',
  PRIMARY KEY (product_id),
  UNIQUE KEY uq_products_category_name (category, product_name)
) ENGINE=InnoDB;

INSERT IGNORE INTO products (category, product_name) VALUES
  ('Clothing', 'T-Shirt'),
  ('Clothing', 'Polo Shirt'),
  ('Clothing', 'Hoodie'),
  ('Clothing', 'Sweatshirt'),
  ('Clothing', 'Jacket'),
  ('Clothing', 'Jersey'),
  ('Clothing', 'Apron'),
  ('Banner', 'Banner'),
  ('Banner', 'Bunting'),
  ('Banner', 'Backdrop'),
  ('Banner', 'Roll-Up Banner'),
  ('Sticker', 'Transparent Sticker'),
  ('Sticker', 'Waterproof Sticker'),
  ('Sticker', 'Label Sticker'),
  ('Sticker', 'PVC Outdoor Sticker'),
  ('Booklet', 'Wire-O-Ring Booklet'),
  ('Booklet', 'Perfect Binding Booklet'),
  ('Booklet', 'Saddle Stitch Booklet'),
  ('Flyers / Brochures', 'A4 Flyer / Brochure'),
  ('Flyers / Brochures', 'A5 Flyer / Brochure'),
  ('Flyers / Brochures', 'DL Flyer / Brochure'),
  ('Gifts & Corporate Items', 'Mug'),
  ('Gifts & Corporate Items', 'Keychain'),
  ('Gifts & Corporate Items', 'Lanyard'),
  ('Gifts & Corporate Items', 'Notebook'),
  ('Gifts & Corporate Items', 'Pen'),
  ('Gifts & Corporate Items', 'Tumbler'),
  ('Gifts & Corporate Items', 'USB Drive'),
  ('Gifts & Corporate Items', 'Calendar'),
  ('Gifts & Corporate Items', 'Non-Woven Bag'),
  ('Name Card', 'Standard Name Card'),
  ('Name Card', 'Custom Name Card');

-- Used by Quotation History.
SET @column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'quotations'
    AND column_name = 'customer_id'
);
SET @add_column_sql := IF(
  @column_exists = 0,
  'ALTER TABLE quotations ADD COLUMN customer_id INT UNSIGNED NULL',
  'SELECT 1'
);
PREPARE add_column_stmt FROM @add_column_sql;
EXECUTE add_column_stmt;
DEALLOCATE PREPARE add_column_stmt;

CREATE TABLE IF NOT EXISTS artwork (
  artwork_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  item_id INT UNSIGNED NULL,
  artwork_path VARCHAR(512) NULL,
  PRIMARY KEY (artwork_id),
  KEY idx_artwork_item_id (item_id)
) ENGINE=InnoDB;

-- A database from Sprint 1 may already have an older artwork table.
SET @column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'artwork'
    AND column_name = 'item_id'
);
SET @add_column_sql := IF(
  @column_exists = 0,
  'ALTER TABLE artwork ADD COLUMN item_id INT UNSIGNED NULL',
  'SELECT 1'
);
PREPARE add_column_stmt FROM @add_column_sql;
EXECUTE add_column_stmt;
DEALLOCATE PREPARE add_column_stmt;

SET @column_exists := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'artwork'
    AND column_name = 'artwork_path'
);
SET @add_column_sql := IF(
  @column_exists = 0,
  'ALTER TABLE artwork ADD COLUMN artwork_path VARCHAR(512) NULL',
  'SELECT 1'
);
PREPARE add_column_stmt FROM @add_column_sql;
EXECUTE add_column_stmt;
DEALLOCATE PREPARE add_column_stmt;
