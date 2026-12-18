async function request(path, options) {
  let response;
  try {
    response = await fetch(`/api/admin/${path}`, options);
  } catch {
    throw new Error("Could not reach the server. Please check your connection and try again.");
  }

  // The login has expired, so go back to the login page.
  if (response.status === 401) window.location.assign("/login");

  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new Error(
      response.status < 500 && result?.message
        ? result.message
        : "Something went wrong on the server. Please try again.",
    );
  }
  return result;
}

const withJson = (method, body) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export async function fetchQuotations() {
  return (await request("quotations")).quotations;
}

export function saveQuotationStatus(id, status, rejectReason) {
  return request(
    `quotations/${id}/status`,
    withJson("PATCH", {
      status,
      ...(rejectReason === undefined ? {} : { reject_reason: rejectReason }),
    }),
  );
}

export function saveDeliveryFee(id, deliveryFee) {
  return request(`quotations/${id}/price`, withJson("PATCH", { delivery_fee: deliveryFee }));
}

export const artworkUrl = (itemId) => `/api/admin/quotation-items/${itemId}/artwork`;
export const paymentReceiptUrl = (quotationId) =>
  `/api/admin/quotations/${quotationId}/payment-receipt`;

export async function fetchAdmins() {
  return (await request("admins")).admins;
}

export async function addAdmin(values) {
  return (await request("admins", withJson("POST", values))).admin;
}
