import { basename, extname } from "node:path";
import pool from "../config/database.js";
import { uploadDirectory } from "../middleware/uploadArtwork.js";
import { isValidStatusTransition, quotationStatuses } from "../utils/quotationStatus.js";
import { notifyCustomer } from "../utils/pushNotifications.js";
import { insertAccount } from "./authController.js";

// XAMPP's MariaDB returns JSON columns as text, while MySQL returns objects.
function readDetails(value) {
  if (typeof value !== "string") return value || {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function estimatedPrice(value) {
  const details = readDetails(value);
  const price = Number(details.estimated_price ?? details.Estimated_price);
  return Number.isFinite(price) ? price : 0;
}

function sumEstimatedPrices(items) {
  return items.reduce((sum, item) => sum + estimatedPrice(item.details), 0);
}

const readId = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : null);

export async function listQuotations(req, res) {
  const [quotations] = await pool.execute(`
    SELECT quotation_id AS id, name, company, contact_number AS phone, delivery_method AS deliveryMethod,
           delivery_address AS deliveryAddress, bus_terminal AS busTerminal, delivery_address AS address, remark,
           item_total AS itemTotal, delivery_fee AS deliveryFee, final_total AS finalTotal,
           payment_status AS paymentStatus, payment_receipt_path AS paymentReceiptPath,
           receipt_uploaded_at AS receiptUploadedAt, reject_reason AS rejectReason,
           payment_reject_reason AS paymentRejectReason,
           status, created_at AS createdAt,
           product AS legacyProduct, quantity AS legacyQuantity, items AS legacyItems
    FROM quotations
    ORDER BY created_at DESC, quotation_id DESC
  `);
  const [items] = await pool.execute(`
    SELECT item_id AS id, quotation_id AS quotationId, service_type AS serviceType,
           item_details AS details, quantity
    FROM quotation_items
    ORDER BY item_id
  `);

  const itemsByQuotation = new Map();
  for (const { quotationId, details, ...item } of items) {
    const list = itemsByQuotation.get(quotationId) || [];
    list.push({ ...item, details: readDetails(details) });
    itemsByQuotation.set(quotationId, list);
  }

  const itemTotals = new Map();
  for (const [quotationId, quotationItems] of itemsByQuotation) {
    itemTotals.set(quotationId, sumEstimatedPrices(quotationItems));
  }

  const [history] = await pool.execute(`
    SELECT history_id AS id, quotation_id AS quotationId, status, changed_by AS changedBy,
           changed_at AS changedAt
    FROM quotation_status_history
    ORDER BY changed_at ASC, history_id ASC
  `);
  const historyByQuotation = new Map();
  for (const row of history) {
    const list = historyByQuotation.get(row.quotationId) || [];
    list.push(row);
    historyByQuotation.set(row.quotationId, list);
  }

  return res.json({
    quotations: quotations.map((quotation) => ({
      ...quotation,
      items: itemsByQuotation.get(quotation.id) || [],
      itemTotal: itemTotals.get(quotation.id) ?? 0,
      item_total: itemTotals.get(quotation.id) ?? 0,
      statusHistory: historyByQuotation.get(quotation.id) || [],
    })),
  });
}

export async function updateQuotationStatus(req, res) {
  const id = readId(req.params.quotationId);
  const status = req.body?.status;
  const rejectReason = typeof req.body?.reject_reason === "string"
    ? req.body.reject_reason.trim()
    : typeof req.body?.payment_reject_reason === "string"
      ? req.body.payment_reject_reason.trim()
      : "";
  if (!id || !quotationStatuses.includes(status)) {
    return res.status(400).json({ message: "Choose a valid status." });
  }
  if (["Rejected", "Payment Rejected"].includes(status) && !rejectReason) {
    return res.status(400).json({ message: "Rejection remark is required." });
  }

  const connection = await pool.getConnection();
  let transactionStarted = false;
  let quotation;
  let finalTotal;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const [rows] = await connection.execute(
      "SELECT * FROM quotations WHERE quotation_id = ? FOR UPDATE",
      [id],
    );
    quotation = rows[0];
    if (!quotation) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({ message: "Quotation not found." });
    }
    if (!isValidStatusTransition(quotation.status, status, quotation.delivery_method)) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({ message: "Invalid status transition." });
    }

    if (
      status === "Approved – Waiting for Payment" &&
      ["Bus", "Courier"].includes(quotation.delivery_method) &&
      (quotation.delivery_fee === null || !Number.isFinite(Number(quotation.delivery_fee)))
    ) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({ message: "Save the delivery fee before approving." });
    }

    if (status === "Approved – Waiting for Payment") {
      const [itemRows] = await connection.execute(
        "SELECT item_details AS details FROM quotation_items WHERE quotation_id = ?",
        [id],
      );
      const itemTotal = sumEstimatedPrices(itemRows);
      const deliveryFee = quotation.delivery_method === "Pickup"
        ? 0
        : Number(quotation.delivery_fee);
      finalTotal = itemTotal + deliveryFee;
      await connection.execute(
        `UPDATE quotations
         SET status = ?, item_total = ?, delivery_fee = ?, final_total = ?
         WHERE quotation_id = ?`,
        [status, itemTotal, deliveryFee, finalTotal, id],
      );
    } else if (status === "Rejected") {
      await connection.execute(
        "UPDATE quotations SET status = ?, reject_reason = ? WHERE quotation_id = ?",
        [status, rejectReason, id],
      );
    } else if (status === "Payment Rejected") {
      await connection.execute(
        `UPDATE quotations
         SET status = ?, payment_status = 'Rejected', payment_reject_reason = ?
         WHERE quotation_id = ?`,
        [status, rejectReason, id],
      );
    } else if (status === "In Production") {
      await connection.execute(
        "UPDATE quotations SET status = ?, payment_status = 'Paid' WHERE quotation_id = ?",
        [status, id],
      );
    } else {
      await connection.execute(
        "UPDATE quotations SET status = ? WHERE quotation_id = ?",
        [status, id],
      );
    }

    await connection.execute(
      "INSERT INTO quotation_status_history (quotation_id, status, changed_by) VALUES (?, ?, ?)",
      [id, status, req.user?.email || null],
    );
    await connection.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Failed to roll back quotation status update:", rollbackError);
      }
    }
    throw error;
  } finally {
    connection.release();
  }

  const customerId = quotation.customer_id;
  if (status === "Approved – Waiting for Payment") {
    await notifyCustomer(
      customerId,
      id,
      "quotation_approved",
      "Quotation approved",
      `Quotation #${id} approved. Total: RM ${Number(finalTotal).toFixed(2)}. Please pay now.`,
    );
  } else if (status === "In Production") {
    await notifyCustomer(
      customerId,
      id,
      "payment_confirmed",
      "Payment confirmed",
      "Payment confirmed. Your order is now in production.",
    );
  } else if (status === "Payment Rejected") {
    await notifyCustomer(
      customerId,
      id,
      "payment_rejected",
      "Payment rejected",
      `Payment rejected: ${rejectReason}. Please re-upload receipt.`,
    );
  } else if (status === "Ready for Pickup") {
    await notifyCustomer(
      customerId,
      id,
      "ready_for_pickup",
      "Order ready for pickup",
      "Your order is ready for pickup at Lot 26, Jalan Pasir Hor, Kg Telaga Limau Pendek, 15150 Kota Bharu, Kelantan. Open daily, 9am–9pm.",
    );
  } else if (status === "Waiting for Delivery") {
    const instructions = quotation.delivery_method === "Bus"
      ? `Bus terminal: ${quotation.bus_terminal || "Please contact us for details"}.`
      : `Delivery address: ${quotation.delivery_address || "Please contact us for details"}.`;
    await notifyCustomer(
      customerId,
      id,
      "waiting_for_delivery",
      "Order waiting for delivery",
      `Your order is waiting for delivery. ${instructions}`,
    );
  } else if (status === "Completed") {
    await notifyCustomer(
      customerId,
      id,
      "order_completed",
      "Order completed",
      "Your order is completed.",
    );
  }

  return res.json({ id, status });
}

export async function updateQuotationDeliveryFee(req, res) {
  const id = readId(req.params.quotationId);
  const fee = Number(req.body?.delivery_fee);
  if (!id) return res.status(400).json({ message: "Invalid quotation ID." });
  if (!Number.isFinite(fee) || fee < 0) {
    return res.status(400).json({ message: "Delivery fee must be zero or a positive amount." });
  }

  const [rows] = await pool.execute(
    "SELECT quotation_id FROM quotations WHERE quotation_id = ?",
    [id],
  );
  if (!rows[0]) return res.status(404).json({ message: "Quotation not found." });
  const [itemRows] = await pool.execute(
    "SELECT item_details AS details FROM quotation_items WHERE quotation_id = ?",
    [id],
  );
  const itemTotal = sumEstimatedPrices(itemRows);
  const finalTotal = itemTotal + fee;
  await pool.execute(
    "UPDATE quotations SET item_total = ?, delivery_fee = ?, final_total = ? WHERE quotation_id = ?",
    [itemTotal, fee, finalTotal, id],
  );
  return res.json({ id, item_total: itemTotal, delivery_fee: fee, final_total: finalTotal });
}

export async function downloadArtwork(req, res) {
  const id = readId(req.params.itemId);
  const [rows] = id
    ? await pool.execute(
        "SELECT quotation_id AS quotationId, artwork_path AS artworkPath FROM quotation_items WHERE item_id = ?",
        [id],
      )
    : [[]];
  if (!rows[0]) {
    return res.status(404).json({ message: "Artwork not found." });
  }

  // Only the file name is used, so a stored path can never reach outside uploads.
  const fileName = basename(rows[0].artworkPath);
  const downloadName = `quotation-${rows[0].quotationId}-item-${id}${extname(fileName)}`;
  return res.download(fileName, downloadName, { root: uploadDirectory }, (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({ message: "The artwork file is no longer on the server." });
    }
  });
}

export async function listAdmins(req, res) {
  const [admins] = await pool.execute(
    "SELECT user_id AS id, name, email FROM users WHERE role = 'admin' ORDER BY user_id",
  );
  return res.json({ admins });
}

export async function createAdmin(req, res) {
  const { name, email, password } = req.body;
  const admin = await insertAccount({ name, email, password, role: "admin" });
  if (!admin) {
    return res.status(409).json({
      message: "An account with this email already exists. Use a different email.",
    });
  }

  console.log(`Admin ${req.user.email} added admin ${admin.email}`);
  return res.status(201).json({ admin });
}
