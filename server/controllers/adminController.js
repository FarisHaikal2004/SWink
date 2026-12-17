import { basename, extname } from "node:path";
import pool from "../config/database.js";
import { uploadDirectory } from "../middleware/uploadArtwork.js";
import { quotationStatuses } from "../utils/quotationStatus.js";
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

const readId = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : null);

export async function listQuotations(req, res) {
  const [quotations] = await pool.execute(`
    SELECT quotation_id AS id, name, company, contact_number AS phone, delivery_method AS deliveryMethod,
           delivery_address AS deliveryAddress, delivery_address AS address, remark,
           status, DATE_FORMAT(needed_by, '%Y-%m-%d') AS neededBy, created_at AS createdAt,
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

  return res.json({
    quotations: quotations.map((quotation) => ({
      ...quotation,
      items: itemsByQuotation.get(quotation.id) || [],
    })),
  });
}

export async function updateQuotationStatus(req, res) {
  const id = readId(req.params.quotationId);
  const status = req.body?.status;
  if (!id || !quotationStatuses.includes(status)) {
    return res.status(400).json({ message: "Choose a valid status." });
  }

  const [result] = await pool.execute(
    "UPDATE quotations SET status = ? WHERE quotation_id = ?",
    [status, id],
  );
  if (result.affectedRows === 0) {
    return res.status(404).json({ message: "Quotation not found." });
  }
  return res.json({ id, status });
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
