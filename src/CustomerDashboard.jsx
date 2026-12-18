import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import EnableNotificationsButton from "./EnableNotificationsButton.jsx";
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from "./components.jsx";

const categories = [
  { label: "Clothing", value: "Clothing", aliases: ["Clothing"] },
  { label: "Banner", value: "Banner", aliases: ["Banner"] },
  { label: "Sticker", value: "Sticker", aliases: ["Sticker"] },
  { label: "Booklet", value: "Booklet", aliases: ["Booklet"] },
  {
    label: "Flyers",
    value: "Flyers / Brochures",
    aliases: ["Flyers", "Flyers / Brochures"],
  },
  {
    label: "Gifts",
    value: "Gifts & Corporate Items",
    aliases: ["Gifts", "Gifts & Corporate Items"],
  },
  { label: "Name Card", value: "Name Card", aliases: ["Name Card"] },
];

function dashboardPath(view, customerId) {
  return `/dashboard/${view}`;
}

function quotationRequestPath(customerId) {
  return "/request-quotation";
}

async function getJson(url, signal) {
  let response;
  try {
    response = await fetch(url, { signal });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Could not reach the server. Please try again.");
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.message || "Could not load this information.");
  }
  return result;
}

function formatPrice(price) {
  const amount = Number(price);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-MY", {
        style: "currency",
        currency: "MYR",
      }).format(amount)
    : String(price ?? "XX.XX");
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-MY", { dateStyle: "medium" }).format(date);
}

function DashboardNavigation({
  pathname,
  customerId,
  quotationDraft,
  onRequestQuotation,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const links = [
    { label: "Products", path: dashboardPath("products", customerId) },
    { label: "Quotation History", path: dashboardPath("quotations", customerId) },
  ];

  return (
    <nav
      aria-label="Customer dashboard"
      className="mb-6 flex flex-wrap gap-2 border-b border-border pb-4"
    >
      {links.map((link) => {
        const active =
          pathname === link.path.split("?")[0] ||
          (pathname === "/" && link.path.startsWith("/dashboard/products")) ||
          (pathname === "/dashboard" && link.path.startsWith("/dashboard/products"));
        return (
          <button
            key={link.label}
            type="button"
            onClick={() => navigate(link.path, { state: location.state })}
            aria-current={active ? "page" : undefined}
            className={`min-h-11 rounded-lg px-4 py-2 text-sm font-medium transition ${
              active
                ? "bg-primary text-neutral-900"
                : "text-text-secondary hover:bg-neutral-800 hover:text-text-primary"
            }`}
          >
            {link.label}
          </button>
        );
      })}
      <span className="flex-1" />
      <button
        type="button"
        onClick={() =>
          onRequestQuotation(quotationRequestPath(customerId), {
            quotationDraft,
          })
        }
        className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition hover:bg-neutral-800 hover:text-text-primary"
      >
        New Quotation Request
      </button>
    </nav>
  );
}

function ProductCatalogue({ customerId, quotationDraft, onRequestQuotation }) {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getJson("/api/products", controller.signal)
      .then((result) => setProducts(Array.isArray(result.products) ? result.products : []))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const categoryProducts = selectedCategory
    ? products.filter((product) =>
        selectedCategory.aliases.includes(product.category),
      )
    : [];

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Product Catalogue
        </h1>
        <p className="mt-2 text-sm leading-6 text-text-secondary">
          Browse our product categories and request a quotation for the items you need.
        </p>
      </div>

      {error && (
        <ErrorBanner
          message={error}
          onDismiss={() => setError("")}
        />
      )}

      {loading ? (
        <div className="flex min-h-40 items-center justify-center gap-3 text-text-secondary">
          <LoadingSpinner />
          Loading products...
        </div>
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="categories-heading">
            <h2 id="categories-heading" className="mb-3 text-lg font-semibold">
              Categories
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((category) => (
                <button
                  key={category.value}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={selectedCategory?.value === category.value}
                  className={`min-h-11 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                    selectedCategory?.value === category.value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-surface text-text-primary hover:border-primary/60"
                  }`}
                >
                  {category.label}
                </button>
              ))}
            </div>
          </section>

          <section aria-live="polite">
            {selectedCategory ? (
              <>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">
                    {selectedCategory.label} Products
                  </h2>
                  <SecondaryButton
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                  >
                    All categories
                  </SecondaryButton>
                </div>
                {categoryProducts.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {categoryProducts.map((product) => (
                      <Card
                        key={`${product.category}-${product.product_name}`}
                        className="flex flex-col gap-3 p-4"
                      >
                        <h3 className="text-base font-semibold">
                          {product.product_name}
                        </h3>
                        <p className="text-sm text-text-secondary">
                          Starting from {formatPrice(product.placeholder_price)}
                          <span className="mt-1 block text-xs text-text-muted">
                            Price varies by quantity
                          </span>
                        </p>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card className="p-4">
                    <EmptyState
                      heading={`No ${selectedCategory.label.toLowerCase()} products yet`}
                      description="Products in this category will appear here when available."
                    />
                  </Card>
                )}
              </>
            ) : (
              <Card className="flex min-h-48 items-center justify-center p-5">
                <EmptyState
                  heading="Choose a category"
                  description="Select a category to browse its available products."
                />
              </Card>
            )}
          </section>
        </div>
      )}

      <PrimaryButton
        type="button"
        onClick={() =>
          onRequestQuotation(quotationRequestPath(customerId), {
            serviceType: selectedCategory?.value,
            quotationDraft,
          })
        }
        className="mt-7 w-full"
      >
        Request Quotation
      </PrimaryButton>
    </>
  );
}

function QuotationDetailsModal({ quotationId, customerId, onClose }) {
  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getJson(
      `/api/customer/quotations/${encodeURIComponent(quotationId)}`,
      controller.signal,
    )
      .then(setQuotation)
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [quotationId, customerId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="quotation-detail-heading"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-2xl sm:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="quotation-detail-heading" className="text-xl font-bold">
              Quotation #{quotationId}
            </h2>
            {quotation && (
              <p className="mt-1 text-sm text-text-secondary">
                Submitted {formatDate(quotation.date_submitted)}
              </p>
            )}
          </div>
          <SecondaryButton type="button" onClick={onClose}>
            Close
          </SecondaryButton>
        </div>

        {loading ? (
          <div className="flex min-h-32 items-center justify-center gap-3 text-text-secondary">
            <LoadingSpinner />
            Loading quotation details...
          </div>
        ) : error ? (
          <ErrorBanner message={error} />
        ) : (
          <>
            <div className="mb-4">
              <StatusBadge status={quotation.status}>
                {quotation.status}
              </StatusBadge>
            </div>
            <ProgressTimeline quotation={quotation} />
            {quotation.payment_reject_reason && (
              <ErrorBanner message={`Payment rejection remark: ${quotation.payment_reject_reason}`} />
            )}
            <Card className="mb-4 p-4">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-text-muted">Delivery Method</dt>
                  <dd className="text-text-primary">{quotation.delivery_method || "Not provided"}</dd>
                </div>
                {quotation.delivery_method === "Courier" && (
                  <div>
                    <dt className="text-text-muted">Delivery Address</dt>
                    <dd className="whitespace-pre-wrap text-text-primary">{quotation.delivery_address || "Not provided"}</dd>
                  </div>
                )}
                {quotation.delivery_method === "Bus" && (
                  <div>
                    <dt className="text-text-muted">Bus Terminal</dt>
                    <dd className="text-text-primary">{quotation.bus_terminal || "Not provided"}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-text-muted">Item Total</dt>
                  <dd className="font-semibold">{formatPrice(quotation.item_total)}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Delivery Fee</dt>
                  <dd className="font-semibold">{formatPrice(quotation.delivery_fee)}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Total Price</dt>
                  <dd className="font-semibold text-primary">{formatPrice(quotation.final_total)}</dd>
                </div>
              </dl>
            </Card>
            {quotation.items.length === 0 ? (
              <p className="text-sm text-text-muted">No items were found.</p>
            ) : (
              <div className="space-y-3">
                {quotation.items.map((item) => (
                  <Card key={item.item_id} className="p-4">
                    <h3 className="font-semibold">
                      {item.service_type}
                      {item.quantity ? ` · Qty ${item.quantity}` : ""}
                    </h3>
                    <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                      {Object.entries(item.item_details || {}).map(([key, value]) => (
                        <div key={key} className="min-w-0 text-sm">
                          <dt className="capitalize text-text-muted">
                            {key.replace(/([A-Z])/g, " $1")}
                          </dt>
                          <dd className="break-words text-text-primary">
                            {Array.isArray(value) ? value.join(", ") : String(value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {item.artwork?.length > 0 && (
                      <div className="mt-4 border-t border-border pt-3">
                        <h4 className="text-sm font-medium">Uploaded artwork</h4>
                        <ul className="mt-2 space-y-1">
                          {item.artwork.map((file, index) => (
                            <li
                              key={`${file.artwork_path}-${index}`}
                              className="break-all text-sm text-text-secondary"
                            >
                              {file.artwork_path}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function ProgressTimeline({ quotation }) {
  const steps = [
    "Approved",
    "Paid",
    "In Production",
    quotation.delivery_method === "Pickup" ? "Ready for Pickup" : "Waiting for Delivery",
    "Completed",
  ];
  const currentStep = {
    "Approved – Waiting for Payment": 0,
    "Pending Payment Verification": 0,
    "Payment Rejected": 0,
    "In Production": 2,
    "Ready for Pickup": 3,
    "Waiting for Delivery": 3,
    Completed: 4,
  }[quotation.status] ?? -1;

  return (
    <section aria-label="Order progress" className="mb-4 rounded-xl border border-border bg-neutral-900 p-4">
      <h3 className="font-semibold">Order progress</h3>
      {["Rejected", "Cancelled"].includes(quotation.status) ? (
        <p className="mt-2 text-sm text-text-secondary">{quotation.status}</p>
      ) : (
        <ol className="mt-3 grid gap-2 sm:grid-cols-5">
          {steps.map((step, index) => (
            <li
              key={step}
              className={`rounded-lg border px-3 py-2 text-xs ${
                index <= currentStep
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border text-text-muted"
              }`}
            >
              {step}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function NotificationBanners({ onPayNow }) {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getJson("/api/customer/notifications", controller.signal)
      .then((result) => setNotifications(result.notifications || []))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, []);

  async function dismiss(id) {
    try {
      const response = await fetch(`/api/customer/notifications/${id}/read`, { method: "PATCH" });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || "Could not dismiss this notification.");
      }
      setNotifications((current) => current.filter((notification) => notification.id !== id));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (!notifications.length && !error) return null;
  return (
    <section aria-label="Unread notifications" className="mb-5 space-y-3">
      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}
      {notifications.map((notification) => (
        <Card key={notification.id} className="flex flex-col gap-3 border-primary/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-primary">{notification.message}</p>
          <div className="flex shrink-0 flex-wrap gap-2">
            {notification.type === "quotation_approved" && notification.quotationId && (
              <PrimaryButton onClick={() => onPayNow(notification.quotationId)}>Pay Now</PrimaryButton>
            )}
            <SecondaryButton onClick={() => dismiss(notification.id)}>Dismiss</SecondaryButton>
          </div>
        </Card>
      ))}
    </section>
  );
}

function QuotationHistory({ customerId, onPayNow }) {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedQuotationId, setSelectedQuotationId] = useState(null);

  useEffect(() => {
    if (!customerId) {
      setQuotations([]);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");
    getJson("/api/customer/quotations", controller.signal)
      .then((result) =>
        setQuotations(Array.isArray(result.quotations) ? result.quotations : []),
      )
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [customerId]);

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Quotation History
        </h1>
        <p className="mt-2 text-sm leading-6 text-text-secondary">
          Review your submitted quotation requests and their details.
        </p>
      </div>

      {!customerId && (
        <ErrorBanner message="Log in as a customer to view quotation history." />
      )}
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="flex min-h-40 items-center justify-center gap-3 text-text-secondary">
          <LoadingSpinner />
          Loading quotation history...
        </div>
      ) : customerId && quotations.length === 0 && !error ? (
        <Card className="p-5">
          <EmptyState
            heading="No quotation requests yet"
            description="Requests you submit will appear here."
          />
        </Card>
      ) : customerId && quotations.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-border bg-neutral-900 text-text-secondary">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Quotation ID</th>
                  <th scope="col" className="px-4 py-3 font-medium">Date Submitted</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Total Items</th>
                  <th scope="col" className="px-4 py-3 font-medium">Next Step</th>
                  <th scope="col" className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {quotations.map((quotation) => (
                  <tr key={quotation.quotation_id}>
                    <td className="px-4 py-3 font-medium">
                      #{quotation.quotation_id}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {formatDate(quotation.date_submitted)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={quotation.status}>
                        {quotation.status}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3">{quotation.total_items}</td>
                    <td className="px-4 py-3">
                      {quotation.status === "Approved – Waiting for Payment" ? (
                        <PrimaryButton onClick={() => onPayNow(quotation.quotation_id)}>Pay Now</PrimaryButton>
                      ) : quotation.status === "Pending Payment Verification" ? (
                        <span className="text-sm text-text-secondary">Waiting for admin to verify payment</span>
                      ) : quotation.status === "Payment Rejected" ? (
                        <div className="space-y-2">
                          <p className="max-w-xs whitespace-pre-wrap text-sm text-red-200">
                            {quotation.payment_reject_reason || "Payment rejected"}
                          </p>
                          <SecondaryButton onClick={() => onPayNow(quotation.quotation_id)}>Re-upload Receipt</SecondaryButton>
                        </div>
                      ) : (
                        <span className="text-sm text-text-muted">{quotation.status}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <SecondaryButton
                        type="button"
                        onClick={() =>
                          setSelectedQuotationId(quotation.quotation_id)
                        }
                      >
                        View Details
                      </SecondaryButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {selectedQuotationId && customerId && (
        <QuotationDetailsModal
          quotationId={selectedQuotationId}
          customerId={customerId}
          onClose={() => setSelectedQuotationId(null)}
        />
      )}
    </>
  );
}

function CustomerPaymentPage({ quotationId }) {
  const [quotation, setQuotation] = useState(null);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getJson(`/api/customer/quotations/${encodeURIComponent(quotationId)}`, controller.signal)
      .then(setQuotation)
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [quotationId]);

  async function submitReceipt(event) {
    event.preventDefault();
    if (!file) {
      setError("Choose a payment receipt before continuing.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const body = new FormData();
      body.append("receipt", file);
      const response = await fetch(
        `/api/quotations/customer/${encodeURIComponent(quotationId)}/payment-receipt`,
        { method: "POST", body },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.message || "Could not upload the payment receipt.");
      }
      setQuotation((current) => ({
        ...current,
        status: result.status,
        payment_status: result.paymentStatus,
        payment_reject_reason: null,
      }));
      setFile(null);
      window.alert("Your payment will be reviewed by admin.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-40 items-center justify-center gap-3 text-text-secondary">
        <LoadingSpinner />
        Loading payment details...
      </div>
    );
  }
  if (!quotation) {
    return <ErrorBanner message={error || "Could not load this quotation."} />;
  }

  const acceptsReceipt = [
    "Approved – Waiting for Payment",
    "Payment Rejected",
  ].includes(quotation.status);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Payment for quotation #{quotation.quotation_id}
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Upload proof of payment to continue your order.
        </p>
      </div>
      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}

      <Card className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Quotation items</h2>
        <div className="mt-3 space-y-3">
          {quotation.items.map((item) => {
            const details = item.item_details || {};
            const estimatedPrice = details.estimated_price ?? details.Estimated_price;
            return (
              <article key={item.item_id} className="rounded-xl border border-border bg-neutral-900 p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="font-semibold">
                    {item.service_type}{item.quantity ? ` · Qty ${item.quantity}` : ""}
                  </h3>
                  <span className="font-medium text-primary">{formatPrice(estimatedPrice)}</span>
                </div>
                <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  {Object.entries(details).map(([key, value]) => (
                    <div key={key} className="text-sm">
                      <dt className="capitalize text-text-muted">{key.replace(/([A-Z])/g, " $1")}</dt>
                      <dd className="break-words text-text-primary">
                        {Array.isArray(value) ? value.join(", ") : String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            );
          })}
        </div>
        <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-text-muted">Item Total</dt>
            <dd className="font-semibold">{formatPrice(quotation.item_total)}</dd>
          </div>
          <div>
            <dt className="text-text-muted">Delivery Fee</dt>
            <dd className="font-semibold">{formatPrice(quotation.delivery_fee)}</dd>
          </div>
          <div>
            <dt className="text-text-muted">Final Total</dt>
            <dd className="font-bold text-primary">{formatPrice(quotation.final_total)}</dd>
          </div>
        </dl>
      </Card>

      <Card className="grid gap-5 p-4 sm:grid-cols-[180px_1fr] sm:p-5">
        <div className="flex flex-col items-center gap-2">
          <img
            src="/payment-qr-placeholder.svg"
            alt="Placeholder for SWink payment QR code"
            className="size-40 rounded-lg border border-border"
          />
          <span className="text-xs text-text-muted">QR code placeholder</span>
        </div>
        <div>
          <h2 className="text-lg font-semibold">Payment details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="inline text-text-muted">Bank Name: </dt><dd className="inline">[Bank Name]</dd></div>
            <div><dt className="inline text-text-muted">Account Number: </dt><dd className="inline">[Account Number]</dd></div>
            <div><dt className="inline text-text-muted">Account Name: </dt><dd className="inline">[Account Name]</dd></div>
          </dl>
        </div>
      </Card>

      {quotation.status === "Payment Rejected" && (
        <ErrorBanner
          message={`Payment rejected: ${quotation.payment_reject_reason || "Please upload a new receipt."}`}
        />
      )}
      {acceptsReceipt ? (
        <Card className="p-4 sm:p-5">
          <form onSubmit={submitReceipt}>
            <label htmlFor="payment-receipt" className="text-sm font-medium">
              Payment Receipt <span className="text-primary" aria-hidden="true">*</span>
            </label>
            <p className="mb-2 mt-1 text-xs text-text-muted">Required. JPG, PNG, or PDF; maximum 10 MB.</p>
            <input
              id="payment-receipt"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              required
              onChange={(event) => {
                setFile(event.currentTarget.files?.[0] || null);
                setError("");
              }}
              className="min-h-11 w-full rounded-lg border border-border bg-neutral-900 px-3 py-2 text-sm file:mr-3 file:min-h-8 file:rounded-md file:border-0 file:bg-neutral-700 file:px-3 file:font-semibold file:text-text-primary"
            />
            <PrimaryButton type="submit" loading={saving} className="mt-4">
              Confirm Payment
            </PrimaryButton>
          </form>
        </Card>
      ) : quotation.status === "Pending Payment Verification" ? (
        <p role="status" className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-text-primary">
          Waiting for admin to verify payment.
        </p>
      ) : (
        <p role="status" className="rounded-xl border border-border bg-neutral-900 px-4 py-3 text-sm text-text-secondary">
          Payment is not available for this quotation status: {quotation.status}.
        </p>
      )}
    </div>
  );
}

export default function CustomerDashboard({ user, userMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const customerId = user?.role === "user" ? String(user.id) : null;
  const quotationDraft = location.state?.quotationDraft;
  const { pathname } = location;
  const isHistory = pathname === "/dashboard/quotations";
  const isPayment = pathname.startsWith("/dashboard/payment/");
  const paymentQuotationId = isPayment ? pathname.split("/")[3] : null;

  function onPayNow(quotationId) {
    navigate(`/dashboard/payment/${encodeURIComponent(quotationId)}`);
  }

  function onRequestQuotation(path, state) {
    if (user?.role === "admin") {
      navigate("/admin");
      return;
    }

    if (user === null) {
      const queryIndex = path.indexOf("?");
      navigate("/login", {
        state: {
          from: {
            pathname: queryIndex === -1 ? path : path.slice(0, queryIndex),
            search: queryIndex === -1 ? "" : path.slice(queryIndex),
            state,
          },
        },
      });
      return;
    }

    navigate(path, { state });
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-10 pt-3 text-text-primary sm:px-6 sm:pt-6">
      <div className="mx-auto w-full max-w-6xl">
        <PageHeader userMenu={userMenu} />
        {user?.role === "user" && (
          <NotificationBanners onPayNow={onPayNow} />
        )}
        {user?.role === "user" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <EnableNotificationsButton />
          </div>
        )}
        <DashboardNavigation
          pathname={pathname}
          customerId={customerId}
          quotationDraft={quotationDraft}
          onRequestQuotation={onRequestQuotation}
        />
        {isPayment ? (
          <CustomerPaymentPage quotationId={paymentQuotationId} />
        ) : isHistory ? (
          <QuotationHistory customerId={customerId} onPayNow={onPayNow} />
        ) : (
          <ProductCatalogue
            customerId={customerId}
            quotationDraft={quotationDraft}
            onRequestQuotation={onRequestQuotation}
          />
        )}
      </div>
    </main>
  );
}
