import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
  const path = `/dashboard/${view}`;
  return customerId ? `${path}?customer_id=${encodeURIComponent(customerId)}` : path;
}

function quotationRequestPath(customerId) {
  return customerId
    ? `/request-quotation?customer_id=${encodeURIComponent(customerId)}`
    : "/request-quotation";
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
    const query = new URLSearchParams({ customer_id: customerId });
    getJson(
      `/api/customer/quotations/${encodeURIComponent(quotationId)}?${query}`,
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

function QuotationHistory({ customerId }) {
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
    const query = new URLSearchParams({ customer_id: customerId });
    getJson(`/api/customer/quotations?${query}`, controller.signal)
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
        <ErrorBanner message="A customer ID is required to load quotation history. For this prototype, open the dashboard with ?customer_id=1 (replace 1 with the customer ID)." />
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

export default function CustomerDashboard({ user, userMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const customerId = new URLSearchParams(location.search).get("customer_id");
  const quotationDraft = location.state?.quotationDraft;
  const { pathname } = location;
  const isHistory = pathname === "/dashboard/quotations";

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
        <DashboardNavigation
          pathname={pathname}
          customerId={customerId}
          quotationDraft={quotationDraft}
          onRequestQuotation={onRequestQuotation}
        />
        {isHistory ? (
          <QuotationHistory customerId={customerId} />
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
