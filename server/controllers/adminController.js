import { basename, extname } from "node:path";
import pool from "../config/database.js";
import { uploadDirectory } from "../middleware/uploadArtwork.js";
import { quotationStatuses } from "../utils/quotationStatus.js";
import {
  sendQuotationApprovedEmail,
  sendQuotationRejectedEmail,
} from "../utils/email.js";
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

  const [rows] = await pool.execute(
    `SELECT q.*, u.email AS customerEmail
     FROM quotations q
     LEFT JOIN users u ON u.user_id = q.customer_id
     WHERE q.quotation_id = ?`,
    [id],
  );
  if (!rows[0]) return res.status(404).json({ message: "Quotation not found." });
  const quotation = rows[0];

  if (status === "Approved" && ["Bus", "Courier"].includes(quotation.delivery_method) &&
      (quotation.delivery_fee === null || Number.isNaN(Number(quotation.delivery_fee)))) {
    return res.status(400).json({ message: "Save the delivery fee before approving." });
  }

  let paymentStatus = null;
  if (status === "In Production") paymentStatus = "Paid";
  if (status === "Payment Rejected") paymentStatus = "Rejected";

  let result;
  if (status === "Rejected") {
    [result] = await pool.execute(
      "UPDATE quotations SET status = ?, reject_reason = ? WHERE quotation_id = ?",
      [status, rejectReason, id],
    );
  } else if (status === "Payment Rejected") {
    [result] = await pool.execute(
      "UPDATE quotations SET status = ?, payment_status = ?, payment_reject_reason = ? WHERE quotation_id = ?",
      [status, paymentStatus, rejectReason, id],
    );
  } else if (paymentStatus) {
    [result] = await pool.execute(
      "UPDATE quotations SET status = ?, payment_status = ? WHERE quotation_id = ?",
      [status, paymentStatus, id],
    );
  } else {
    [result] = await pool.execute(
      "UPDATE quotations SET status = ? WHERE quotation_id = ?",
      [status, id],
    );
  }
  if (result.affectedRows === 0) {
    return res.status(404).json({ message: "Quotation not found." });
  }

  await pool.execute(
    "INSERT INTO quotation_status_history (quotation_id, status, changed_by) VALUES (?, ?, ?)",
    [id, status, req.user?.email || null],
  );

  if (status === "Approved") {
    const [itemRows] = await pool.execute(
      "SELECT item_details AS details FROM quotation_items WHERE quotation_id = ?",
      [id],
    );
    const itemTotal = sumEstimatedPrices(itemRows);
    const deliveryFee = quotation.delivery_method === "Pickup"
      ? 0
      : Number(quotation.delivery_fee);
    const finalTotal = itemTotal + deliveryFee;
    if (quotation.delivery_method === "Pickup") {
      await pool.execute(
        "UPDATE quotations SET item_total = ?, delivery_fee = 0, final_total = ? WHERE quotation_id = ?",
        [itemTotal, finalTotal, id],
      );
    } else {
      await pool.execute(
        "UPDATE quotations SET item_total = ?, final_total = ? WHERE quotation_id = ?",
        [itemTotal, finalTotal, id],
      );
    }
    await sendQuotationApprovedEmail({
      to: quotation.customerEmail,
      name: quotation.name,
      totalPrice: itemTotal + deliveryFee,
    });
  } else if (status === "Rejected" || status === "Payment Rejected") {
    await sendQuotationRejectedEmail({
      to: quotation.customerEmail,
      name: quotation.name,
      reason: rejectReason,
      paymentRejected: status === "Payment Rejected",
    });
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
