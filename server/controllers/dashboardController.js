import pool from "../config/database.js";

export async function getProducts(req, res, next) {
  try {
    const [products] = await pool.execute(`
      SELECT category, product_name, placeholder_price
      FROM products
      ORDER BY category, product_name
    `);
    return res.json({ products });
  } catch (error) {
    return next(error);
  }
}

export async function getCustomerQuotations(req, res, next) {
  try {
    const [quotations] = await pool.execute(
      `
        SELECT
          q.quotation_id,
          q.created_at AS date_submitted,
          q.status,
          q.delivery_method,
          q.delivery_address,
          q.bus_terminal,
          q.item_total,
          q.delivery_fee,
          q.final_total,
          q.payment_status,
          q.payment_receipt_path,
          q.payment_reject_reason,
          COUNT(DISTINCT qi.item_id) AS total_items
        FROM quotations AS q
        LEFT JOIN quotation_items AS qi
          ON qi.quotation_id = q.quotation_id
        WHERE q.customer_id = ?
        GROUP BY q.quotation_id, q.created_at, q.status, q.delivery_method,
                 q.delivery_address, q.bus_terminal, q.item_total, q.delivery_fee,
                 q.final_total, q.payment_status, q.payment_receipt_path,
                 q.payment_reject_reason
        ORDER BY q.created_at DESC
      `,
      [req.user.id],
    );
    return res.json({ quotations });
  } catch (error) {
    return next(error);
  }
}

export async function getCustomerQuotationDetails(req, res, next) {
  const quotationId = /^[1-9]\d{0,9}$/.test(req.params.id) ? Number(req.params.id) : null;
  if (quotationId === null) {
    return res.status(400).json({ message: "A valid quotation ID is required" });
  }

  try {
    const [rows] = await pool.execute(
      `
        SELECT
          q.quotation_id,
          q.created_at AS date_submitted,
          q.status,
          q.delivery_method,
          q.delivery_address,
          q.bus_terminal,
          q.item_total,
          q.delivery_fee,
          q.final_total,
          q.payment_status,
          q.payment_receipt_path,
          q.payment_reject_reason,
          q.reject_reason,
          qi.item_id,
          qi.service_type,
          qi.item_details,
          qi.quantity,
          a.artwork_id,
          a.artwork_path
        FROM quotations AS q
        LEFT JOIN quotation_items AS qi
          ON qi.quotation_id = q.quotation_id
        LEFT JOIN artwork AS a
          ON a.item_id = qi.item_id
        WHERE q.quotation_id = ?
          AND q.customer_id = ?
        ORDER BY qi.item_id, a.artwork_id
      `,
      [quotationId, req.user.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    const firstRow = rows[0];
    const itemsById = new Map();
    for (const row of rows) {
      if (row.item_id === null) continue;

      let item = itemsById.get(row.item_id);
      if (!item) {
        item = {
          item_id: row.item_id,
          service_type: row.service_type,
          item_details:
            typeof row.item_details === "string"
              ? JSON.parse(row.item_details)
              : row.item_details,
          quantity: row.quantity,
          artwork: [],
        };
        itemsById.set(row.item_id, item);
      }

      if (row.artwork_path) {
        item.artwork.push({
          artwork_id: row.artwork_id,
          artwork_path: row.artwork_path,
        });
      }
    }

    return res.json({
      quotation_id: firstRow.quotation_id,
      date_submitted: firstRow.date_submitted,
      status: firstRow.status,
      delivery_method: firstRow.delivery_method,
      delivery_address: firstRow.delivery_address,
      bus_terminal: firstRow.bus_terminal,
      item_total: firstRow.item_total,
      delivery_fee: firstRow.delivery_fee,
      final_total: firstRow.final_total,
      payment_status: firstRow.payment_status,
      payment_receipt_path: firstRow.payment_receipt_path,
      payment_reject_reason: firstRow.payment_reject_reason,
      reject_reason: firstRow.reject_reason,
      items: [...itemsById.values()],
    });
  } catch (error) {
    return next(error);
  }
}
