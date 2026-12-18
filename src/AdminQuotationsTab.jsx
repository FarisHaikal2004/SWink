import { useEffect, useRef, useState } from "react";
import { artworkUrl, fetchQuotations, paymentReceiptUrl, saveDeliveryFee, saveQuotationStatus } from "./adminApi.js";
import { Card, DestructiveButton, EmptyState, ErrorBanner, PrimaryButton, SecondaryButton, SelectDropdown, StatusBadge, TextInput } from "./components.jsx";
import { formatDate } from "./dates.js";
import LoadState from "./LoadState.jsx";
import { badgeFor, isOpen, statusOptions, summarise } from "./quotationPriority.js";
import useLoad from "./useLoad.js";

const label = (name) => name.replace(/([A-Z])/g, " $1");

function QuotationDetails({ quotation }) {
  return (
    <div className="mt-4 space-y-4 border-t border-border pt-4 text-sm">
      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs text-text-muted">Phone</dt>
          <dd>
            <a href={`tel:${quotation.phone}`} className="inline-flex min-h-11 items-center break-words text-primary underline underline-offset-4">
              {quotation.phone || "Not given"}
            </a>
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-text-muted">Address</dt>
          <dd className="whitespace-pre-wrap break-words">{quotation.address || "Not given"}</dd>
        </div>
        {quotation.items.length === 0 && quotation.legacyItems && (
          <div>
            <dt className="text-text-muted">Items</dt>
            <dd className="whitespace-pre-wrap break-words">{quotation.legacyItems}</dd>
          </div>
        )}
        {quotation.remark && (
          <div>
            <dt className="text-text-muted">Remark</dt>
            <dd className="whitespace-pre-wrap break-words">{quotation.remark}</dd>
          </div>
        )}
      </dl>

      {quotation.items.length > 0 && (
        <div className="mt-2 overflow-x-auto border-t border-border pt-4">
          <div className="min-w-[640px] rounded-lg border border-border sm:min-w-0">
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead className="bg-neutral-900 text-text-secondary">
              <tr>
                <th className="w-[5%] border-b border-border px-3 py-2.5 font-semibold">#</th>
                <th className="w-[16%] border-b border-border px-3 py-2.5 font-semibold">Service / Item</th>
                <th className="w-[39%] border-b border-border px-3 py-2.5 font-semibold">Specs</th>
                <th className="w-[8%] border-b border-border px-3 py-2.5 font-semibold">Qty</th>
                <th className="w-[17%] border-b border-border px-3 py-2.5 font-semibold">Estimated Price</th>
                <th className="w-[15%] border-b border-border px-3 py-2.5 font-semibold">Artwork</th>
              </tr>
            </thead>
            <tbody>
              {quotation.items.map((item, index) => {
                const details = item.details || {};
                const specifications = Object.entries(details).filter(
                  ([name, value]) =>
                    name !== "quantity" &&
                    name.toLowerCase() !== "estimated_price" &&
                    !(name === "kidsSizeQuantities" && !details.includeKids) &&
                    !(["includeKids", "hasCollar"].includes(name) && value !== true) &&
                    !(name === "addOns" && (!Array.isArray(value) || value.length === 0)),
                );
                const priceValue = details.estimated_price ?? details.Estimated_price;
                const price = Number(priceValue);

                return (
                  <tr key={item.id} className="text-text-secondary even:bg-neutral-900/40">
                    <td className="break-words border-b border-border px-3 py-2.5 align-middle">{index + 1}</td>
                    <td className="break-words border-b border-border px-3 py-2.5 align-middle font-medium text-text-primary">
                      {item.serviceType}
                    </td>
                    <td className="break-words border-b border-border px-3 py-2.5 align-middle">
                      <dl className="space-y-1">
                        {specifications.map(([name, value]) => {
                          let displayValue;
                          if (Array.isArray(value)) {
                            displayValue = value
                              .map((addOn) => typeof addOn === "object"
                                ? `${addOn.type}${addOn.quantity ? ` (${addOn.quantity})` : ""}`
                                : String(addOn))
                              .join(", ");
                          } else if (value && typeof value === "object") {
                            displayValue = Object.entries(value)
                              .filter(([, quantity]) => Number(quantity) > 0)
                              .map(([size, quantity]) => `${size}: ${quantity}`)
                              .join(", ") || "None";
                          } else if (name === "includeKids") {
                            displayValue = "Included";
                          } else if (name === "hasCollar") {
                            displayValue = "Yes";
                          } else {
                            displayValue = String(value);
                          }

                          return (
                            <div key={name} className="flex flex-wrap gap-x-1">
                              <dt className="font-medium text-text-primary">{label(name)}:</dt>
                              <dd className="break-words">{displayValue}</dd>
                            </div>
                          );
                        })}
                      </dl>
                    </td>
                    <td className="break-words border-b border-border px-3 py-2.5 align-middle">{item.quantity ?? details.quantity ?? "—"}</td>
                    <td className="break-words border-b border-border px-3 py-2.5 align-middle">
                      {priceValue !== null && priceValue !== "" && Number.isFinite(price)
                        ? new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(price)
                        : "Price on request"}
                    </td>
                    <td className="break-words border-b border-border px-3 py-2.5 align-middle">
                      <a
                        href={artworkUrl(item.id)}
                        download
                        className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
                      >
                        Download
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}

function QuotationCard({ quotation, focused, onStatusSaved, onFeeSaved }) {
  const [showDetails, setShowDetails] = useState(focused);
  const [saving, setSaving] = useState(false);
  const [savingFee, setSavingFee] = useState(false);
  const [error, setError] = useState("");
  const [rejectStatus, setRejectStatus] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [fee, setFee] = useState(
    quotation.deliveryFee === null || quotation.deliveryFee === undefined
      ? ""
      : String(quotation.deliveryFee),
  );
  const cardRef = useRef(null);
  const estimatedItemTotal = quotation.items.reduce((sum, item) => {
    const price = Number(item.details?.estimated_price ?? item.details?.Estimated_price);
    return sum + (Number.isFinite(price) ? price : 0);
  }, 0);
  const hasItemEstimates = quotation.items.some((item) => {
    const price = item.details?.estimated_price ?? item.details?.Estimated_price;
    return price !== undefined && price !== null && price !== "" && Number.isFinite(Number(price));
  });
  const itemTotal = hasItemEstimates
    ? estimatedItemTotal
    : Number(quotation.item_total ?? quotation.itemTotal ?? 0);
  const deliveryFee = Number(quotation.deliveryFee || 0);
  const enteredFee = fee.trim() === "" ? null : Number(fee);
  const displayedFee = enteredFee !== null && Number.isFinite(enteredFee) && enteredFee >= 0
    ? enteredFee
    : deliveryFee;
  const totalPrice = Number.isFinite(itemTotal) && Number.isFinite(displayedFee)
    ? itemTotal + displayedFee
    : null;
  const formatMoney = (value) =>
    new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(Number(value || 0));

  function requestRejection(status) {
    setRejectStatus(status);
    setRejectReason("");
    setRejectError("");
  }

  async function setStatus(status, reason) {
    setSaving(true);
    setError("");
    try {
      await saveQuotationStatus(quotation.id, status, reason);
      onStatusSaved(quotation.id, status, reason);
      setRejectStatus("");
      setRejectReason("");
      setRejectError("");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveFee() {
    const amount = Number(fee);
    if (fee.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setError("Enter a valid delivery fee.");
      return;
    }
    setSavingFee(true);
    setError("");
    try {
      const savedPrice = await saveDeliveryFee(quotation.id, amount);
      onFeeSaved(quotation.id, amount, savedPrice.item_total, savedPrice.final_total);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSavingFee(false);
    }
  }

  useEffect(() => {
    if (focused) cardRef.current?.scrollIntoView({ block: "start" });
  }, [focused]);

  async function submitRejection(event) {
    event.preventDefault();
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError("Please enter a rejection remark.");
      return;
    }
    await setStatus(rejectStatus, reason);
  }

  return (
    <Card ref={cardRef} className={`p-4 sm:p-5 ${focused ? "border-primary!" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold">
            #{quotation.id} {quotation.name || "Unnamed customer"}
          </h3>
          {quotation.company && (
            <p className="break-words text-sm text-text-secondary">{quotation.company}</p>
          )}
          <p className="mt-1 break-words text-sm text-text-secondary">{summarise(quotation)}</p>
          <p className="mt-1 text-xs text-text-muted">
            Submitted {formatDate(quotation.createdAt)}
          </p>
        </div>
        <StatusBadge status={badgeFor(quotation.status)}>{quotation.status}</StatusBadge>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SecondaryButton aria-expanded={showDetails} onClick={() => setShowDetails((open) => !open)}>
          {showDetails ? "Hide details" : "Show details"}
        </SecondaryButton>
      </div>
      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}

      <div className="mt-4 rounded-xl border border-border bg-neutral-900 p-4 text-sm">
        {quotation.deliveryMethod === "Pickup" && (
          <>
            <p>Delivery Method: Pickup — Lot 26, Jalan Pasir Hor, Kg Telaga Limau Pendek, 15150 Kota Bharu, Kelantan (Open 9am–9pm everyday)</p>
            <p className="mt-1 font-semibold">Delivery Fee: RM 0.00</p>
          </>
        )}
        {quotation.deliveryMethod === "Courier" && (
          <>
            <p>Delivery Method: Courier</p>
            <p className="mt-1">Delivery Address: {quotation.deliveryAddress || "Not provided"}</p>
          </>
        )}
        {quotation.deliveryMethod === "Bus" && (
          <>
            <p>Delivery Method: Bus</p>
            <p className="mt-1">Bus Terminal: {quotation.busTerminal || "Not provided"}</p>
          </>
        )}

        {quotation.status === "Quotation Requested" && ["Bus", "Courier"].includes(quotation.deliveryMethod) ? (
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:w-52">
              <TextInput
                label="Delivery Fee"
                type="number"
                min="0"
                step="0.01"
                required
                value={fee}
                onChange={(event) => setFee(event.target.value)}
              />
            </div>
            <PrimaryButton loading={savingFee} onClick={saveFee}>Save Delivery Fee</PrimaryButton>
          </div>
        ) : null}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <p>Item Total: <strong>{formatMoney(itemTotal)}</strong></p>
          <p>Delivery Fee: <strong>{formatMoney(quotation.deliveryMethod === "Pickup" ? 0 : displayedFee)}</strong></p>
          <p>Total Price: <strong className="text-primary">{formatMoney(totalPrice ?? 0)}</strong></p>
        </div>
      </div>

      {quotation.status === "Quotation Requested" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <PrimaryButton disabled={saving || (["Bus", "Courier"].includes(quotation.deliveryMethod) && (quotation.deliveryFee === null || quotation.deliveryFee === undefined))} onClick={() => setStatus("Approved – Waiting for Payment")}>
            Approve
          </PrimaryButton>
          <DestructiveButton disabled={saving} onClick={() => requestRejection("Rejected")}>Reject</DestructiveButton>
        </div>
      )}
      {quotation.status === "Approved – Waiting for Payment" && (
        <p role="status" className="mt-4 rounded-lg border border-border bg-neutral-900 px-4 py-3 text-sm text-text-secondary">
          Waiting for customer payment.
        </p>
      )}
      {quotation.status === "Pending Payment Verification" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={paymentReceiptUrl(quotation.id)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-neutral-800 px-4 py-2.5 text-sm font-semibold text-text-primary transition hover:bg-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            View Payment Receipt
          </a>
          <PrimaryButton disabled={saving} onClick={() => setStatus("In Production")}>Confirm Payment</PrimaryButton>
          <DestructiveButton disabled={saving} onClick={() => requestRejection("Payment Rejected")}>Reject Payment</DestructiveButton>
        </div>
      )}
      {quotation.status === "Payment Rejected" && (
        <div role="status" className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm">
          <p className="font-semibold text-red-200">Payment rejected. Waiting for the customer to upload a new receipt.</p>
          {quotation.paymentRejectReason && (
            <p className="mt-1 whitespace-pre-wrap text-red-100">Remark: {quotation.paymentRejectReason}</p>
          )}
        </div>
      )}
      {quotation.status === "In Production" && (
        <div className="mt-4 flex flex-wrap gap-2">
          {quotation.deliveryMethod === "Pickup" ? (
            <PrimaryButton disabled={saving} onClick={() => setStatus("Ready for Pickup")}>Ready for Pickup</PrimaryButton>
          ) : ["Bus", "Courier"].includes(quotation.deliveryMethod) ? (
            <PrimaryButton disabled={saving} onClick={() => setStatus("Waiting for Delivery")}>Waiting for Delivery</PrimaryButton>
          ) : (
            <p role="alert" className="text-sm text-danger">Set a valid delivery method before updating production status.</p>
          )}
        </div>
      )}
      {["Ready for Pickup", "Waiting for Delivery"].includes(quotation.status) && (
        <div className="mt-4">
          <PrimaryButton disabled={saving} onClick={() => setStatus("Completed")}>Mark Completed</PrimaryButton>
        </div>
      )}

      {rejectStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`reject-heading-${quotation.id}`}
            className="w-full max-w-lg rounded-2xl border border-border bg-surface p-5 shadow-2xl"
          >
          <form onSubmit={submitRejection} noValidate>
            <h4 id={`reject-heading-${quotation.id}`} className="mb-3 font-semibold">
              {rejectStatus === "Rejected" ? "Reject Quotation" : "Reject Payment Receipt"}
            </h4>
            <TextInput
              label="Rejection Remark"
              as="textarea"
              required
              value={rejectReason}
              onChange={(event) => {
                setRejectReason(event.target.value);
                if (rejectError) setRejectError("");
              }}
              error={rejectError}
              placeholder="Enter the reason for rejection"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <DestructiveButton type="submit" loading={saving}>Submit Rejection</DestructiveButton>
              <SecondaryButton type="button" disabled={saving} onClick={() => setRejectStatus("")}>Cancel</SecondaryButton>
            </div>
          </form>
          </section>
        </div>
      )}

      {showDetails && <QuotationDetails quotation={quotation} />}
      {showDetails && quotation.statusHistory?.length > 0 && (
        <div className="mt-4 border-t border-border pt-4">
          <h4 className="text-sm font-semibold">Status History</h4>
          <ol className="mt-3 space-y-2">
            {[...quotation.statusHistory].reverse().map((entry) => (
              <li key={entry.id} className="text-sm text-text-secondary">
                <span className="font-medium text-text-primary">{entry.status}</span>
                <span className="ml-2">{formatDate(entry.changedAt)}</span>
                {entry.changedBy && <span className="ml-2 text-xs text-text-muted">by {entry.changedBy}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}

export default function AdminQuotationsTab({ focusId }) {
  const { data: quotations, setData, error, reload } = useLoad(fetchQuotations);
  const [filter, setFilter] = useState("all");
  if (!quotations) return <LoadState error={error} onRetry={reload} />;

  const shown = quotations.filter(
    (quotation) =>
      filter === "all" || (filter === "open" ? isOpen(quotation) : quotation.status === filter),
  );

  function saveStatus(id, status, reason) {
    setData((current) =>
      current.map((quotation) =>
        quotation.id === id
          ? {
              ...quotation,
              status,
              ...(status === "Rejected" ? { rejectReason: reason } : {}),
              ...(status === "Payment Rejected"
                ? { paymentStatus: "Rejected", paymentRejectReason: reason }
                : {}),
              ...(status === "In Production" ? { paymentStatus: "Paid" } : {}),
            }
          : quotation,
      ),
    );
  }

  function saveFee(id, fee, itemTotal, finalTotal) {
    setData((current) =>
      current.map((quotation) =>
        quotation.id === id
          ? {
              ...quotation,
              deliveryFee: fee,
              itemTotal: Number(itemTotal ?? quotation.item_total ?? quotation.itemTotal ?? 0),
              item_total: Number(itemTotal ?? quotation.item_total ?? quotation.itemTotal ?? 0),
              finalTotal: Number(finalTotal ?? (Number(itemTotal ?? quotation.item_total ?? quotation.itemTotal ?? 0) + fee)),
            }
          : quotation,
      ),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Quotations</h1>
          <p className="mt-2 text-sm text-text-secondary">
            Newest first. Showing {shown.length} of {quotations.length}.
          </p>
        </div>
        <SecondaryButton onClick={reload}>Refresh</SecondaryButton>
      </div>
      {error && <LoadState error={error} onRetry={reload} />}

      <SelectDropdown
        label="Show"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        options={[
          { value: "all", label: "All quotations" },
          { value: "open", label: "Open only" },
          ...statusOptions.map(({ value }) => ({ value, label: value })),
        ]}
      />

      {shown.length === 0 ? (
        <Card className="px-4">
          <EmptyState heading="No quotations here" description="Nothing matches this view yet." />
        </Card>
      ) : (
        shown.map((quotation) => (
          <QuotationCard
            key={quotation.id}
            quotation={quotation}
            focused={quotation.id === focusId}
            onStatusSaved={saveStatus}
            onFeeSaved={saveFee}
          />
        ))
      )}
    </div>
  );
}
