// Keep in step with server/utils/quotationStatus.js.
export const statusOptions = [
  { value: "Quotation Requested", badge: "pending" },
  { value: "Approved – Waiting for Payment", badge: "received" },
  { value: "Rejected", badge: "cancelled" },
  { value: "Pending Payment Verification", badge: "pending" },
  { value: "Payment Rejected", badge: "cancelled" },
  { value: "In Production", badge: "in-progress" },
  { value: "Ready for Pickup", badge: "delivered" },
  { value: "Waiting for Delivery", badge: "delivered" },
  { value: "Completed", badge: "completed" },
  { value: "Cancelled", badge: "cancelled" },
];

// Quotations with these statuses need no more work.
const closedStatuses = ["Completed", "Rejected", "Cancelled"];

export const isOpen = (quotation) => !closedStatuses.includes(quotation.status);

export const badgeFor = (status) =>
  statusOptions.find((option) => option.value === status)?.badge ?? "pending";

// Open quotations, oldest first.
export function prioritise(quotations) {
  return quotations
    .filter(isOpen)
    .sort(
      (a, b) =>
        String(a.createdAt).localeCompare(String(b.createdAt)) ||
        a.id - b.id,
    );
}

export function summarise(quotation) {
  if (quotation.items.length > 0) {
    return quotation.items
      .map((item) => (item.quantity ? `${item.serviceType} × ${item.quantity}` : item.serviceType))
      .join(", ");
  }
  // Older records were saved without separate items.
  const product = quotation.legacyProduct || quotation.legacyItems;
  if (!product) return "No items listed";
  return quotation.legacyQuantity ? `${product} × ${quotation.legacyQuantity}` : product;
}
