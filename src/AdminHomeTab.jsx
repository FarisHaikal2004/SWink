import { fetchQuotations } from "./adminApi.js";
import { Card, EmptyState, PrimaryButton, SecondaryButton } from "./components.jsx";
import { formatDate } from "./dates.js";
import LoadState from "./LoadState.jsx";
import { summarise } from "./quotationPriority.js";
import useLoad from "./useLoad.js";

const customerName = ({ name, company }) =>
  [name || "Unnamed customer", company].filter(Boolean).join(", ");

const daysSince = (date) => {
  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp)
    ? Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000))
    : 0;
};

const waitingLabel = (quotation) =>
  quotation.status === "Pending Payment Verification"
    ? `Payment receipt waiting ${daysSince(quotation.receiptUploadedAt || quotation.createdAt)} days`
    : `Waiting for review for ${daysSince(quotation.createdAt)} days`;

export default function AdminHomeTab({ user, onOpenQuotation, onViewAll }) {
  const { data: quotations, error, reload } = useLoad(fetchQuotations);
  if (!quotations) return <LoadState error={error} onRetry={reload} />;

  const pendingQuotations = quotations.filter(
    (quotation) => quotation.status === "Quotation Requested",
  );
  const pendingPayment = quotations.filter(
    (quotation) => quotation.status === "Pending Payment Verification",
  );
  const oldestQuotationFirst = (left, right) =>
    String(left.createdAt).localeCompare(String(right.createdAt)) || left.id - right.id;
  const oldestReceiptFirst = (left, right) =>
    String(left.receiptUploadedAt || left.createdAt).localeCompare(
      String(right.receiptUploadedAt || right.createdAt),
    ) || left.id - right.id;
  const queue = [...pendingPayment].sort(oldestReceiptFirst).concat(
    [...pendingQuotations].sort(oldestQuotationFirst),
  );
  const [first, ...rest] = queue;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
          Welcome, {user.name}
        </h1>
      </div>

      <section aria-label="Quotation summary" className="grid gap-3 sm:grid-cols-2">
        <Card className="border-blue-500/40! p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-blue-300">
            <span aria-hidden="true" className="size-2 rounded-full bg-blue-400" />
            Pending Quotations
          </div>
          <p className="mt-2 text-3xl font-bold text-text-primary">{pendingQuotations.length}</p>
        </Card>
        <Card className="border-amber-500/40! p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
            <span aria-hidden="true" className="size-2 rounded-full bg-amber-400" />
            Pending Payment Verification
          </div>
          <p className="mt-2 text-3xl font-bold text-text-primary">{pendingPayment.length}</p>
        </Card>
      </section>

      {!first ? (
        <Card className="px-4">
          <EmptyState
            heading="Nothing to prioritise"
            description="New quotation requests and payment verifications will show up here."
          />
        </Card>
      ) : (
        <Card className="border-primary! p-5 sm:p-6" aria-labelledby="first-heading">
          <div className="flex flex-col-reverse justify-between gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0">
              <h2 id="first-heading" className="text-base font-semibold">
                Prioritise this quotation
              </h2>
              <p className="mt-3 text-2xl font-bold text-primary">{waitingLabel(first)}</p>
              <p className="mt-2 break-words text-sm text-text-secondary">{summarise(first)}</p>
            </div>
            <div className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-right">
              <p className="text-xl font-bold tracking-tight text-primary">
                #{first.id} {customerName(first)}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-text-secondary">
            <span>Submitted: {formatDate(first.createdAt)}</span>
            {first.deliveryMethod && (
              <span>
                Delivery: {first.deliveryMethod}
                {first.deliveryMethod === "Courier"
                  ? ` — ${first.deliveryAddress || "Not provided"}`
                  : first.deliveryMethod === "Bus"
                    ? ` — ${first.busTerminal || "Not provided"}`
                  : ""}
              </span>
            )}
          </div>
          <PrimaryButton className="mt-5 w-full sm:w-auto" onClick={() => onOpenQuotation(first.id)}>
            View quotation
          </PrimaryButton>
        </Card>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="next-heading">
          <h2 id="next-heading" className="mb-3 text-lg font-semibold">Up next</h2>
          <ol className="space-y-3">
            {rest.slice(0, 5).map((quotation) => (
              <li key={quotation.id}>
                <button
                  type="button"
                  onClick={() => onOpenQuotation(quotation.id)}
                  className="flex min-h-11 w-full cursor-pointer flex-col gap-1 rounded-xl border border-border bg-surface px-4 py-3 text-left transition hover:border-primary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="min-w-0">
                    <span className="block break-words font-medium">
                      #{quotation.id} {customerName(quotation)}
                    </span>
                    <span className="block break-words text-sm text-text-secondary">
                      {summarise(quotation)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-text-secondary">{quotation.status}</span>
                </button>
              </li>
            ))}
          </ol>
          {rest.length > 5 && (
            <SecondaryButton className="mt-3 w-full" onClick={onViewAll}>
              View all quotations
            </SecondaryButton>
          )}
        </section>
      )}
    </div>
  );
}
