// Keep in step with src/quotationPriority.js.
export const quotationStatuses = [
  "Quotation Requested",
  "Approved – Waiting for Payment",
  "Pending Payment Verification",
  "Payment Rejected",
  "In Production",
  "Ready for Pickup",
  "Waiting for Delivery",
  "Completed",
  "Rejected",
  "Cancelled",
];

export function isValidStatusTransition(currentStatus, nextStatus, deliveryMethod) {
  const transitions = {
    "Quotation Requested": ["Approved – Waiting for Payment", "Rejected"],
    "Approved – Waiting for Payment": ["Cancelled"],
    "Pending Payment Verification": ["In Production", "Payment Rejected"],
    "In Production": ["Cancelled"],
    "Ready for Pickup": ["Completed"],
    "Waiting for Delivery": ["Completed"],
  };

  if (currentStatus === "In Production") {
    const readyStatus = deliveryMethod === "Pickup"
      ? "Ready for Pickup"
      : ["Bus", "Courier"].includes(deliveryMethod)
        ? "Waiting for Delivery"
        : null;
    if (readyStatus) transitions[currentStatus].push(readyStatus);
  }

  return transitions[currentStatus]?.includes(nextStatus) ?? false;
}
