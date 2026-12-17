import { fetchQuotations } from "./adminApi.js";
import { Card, EmptyState, PrimaryButton, SecondaryButton, StatusBadge } from "./components.jsx";
import { formatDate } from "./dates.js";
import LoadState from "./LoadState.jsx";
import { badgeFor, daysLeft, dueInfo, prioritise, summarise } from "./quotationPriority.js";
import useLoad from "./useLoad.js";

const customerName = ({ name, company }) =>
  [name || "Unnamed customer", company].filter(Boolean).join(", ");

export default function AdminHomeTab({ user, onOpenQuotation, onViewAll }) {
  const { data: quotations, error, reload } = useLoad(fetchQuotations);
  if (!quotations) return <LoadState error={error} onRetry={reload} />;

  const queue = prioritise(quotations);
  const [first, ...rest] = queue;
  const days = queue.map((quotation) => daysLeft(quotation.neededBy)).filter((value) => value !== null);
  const overdue = days.filter((value) => value < 0).length;
  const thisWeek = days.filter((value) => value >= 0 && value <= 7).length;
  const due = first && dueInfo(first.neededBy);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
          Welcome, {user.name}
        </h1>
        <p className="mt-2 text-sm leading-6 text-text-secondary">
          {first
            ? `Open quotations: ${queue.length}. Overdue: ${overdue}. Due within 7 days: ${thisWeek}.`
            : "You have no open quotations."}
        </p>
      </div>

      <section aria-label="Quotation summary" className="grid gap-3 sm:grid-cols-3">
        <Card className="border-blue-500/40! p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-blue-300">
            <span aria-hidden="true" className="size-2 rounded-full bg-blue-400" />
            Open Quotations
          </div>
          <p className="mt-2 text-3xl font-bold text-text-primary">{queue.length}</p>
        </Card>
        <Card className={`p-4 ${overdue > 0 ? "border-red-500! bg-red-950/30" : "border-red-500/40!"}`}>
          <div className="flex items-center gap-2 text-sm font-medium text-red-400">
            <span aria-hidden="true" className="size-2 rounded-full bg-red-500" />
            Overdue
          </div>
          <p className={`mt-2 text-3xl font-bold ${overdue > 0 ? "text-red-300" : "text-text-primary"}`}>
            {overdue}
          </p>
        </Card>
        <Card className="border-amber-500/40! p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
            <span aria-hidden="true" className="size-2 rounded-full bg-amber-400" />
            Due Within 7 Days
          </div>
          <p className="mt-2 text-3xl font-bold text-text-primary">{thisWeek}</p>
        </Card>
      </section>

      {!first ? (
        <Card className="px-4">
          <EmptyState
            heading="Nothing to prioritise"
            description="New quotation requests will show up here, with the soonest needed-by date first."
          />
        </Card>
      ) : (
        <Card className="border-primary! p-5 sm:p-6" aria-labelledby="first-heading">
          <h2 id="first-heading" className="text-base font-semibold">
            Prioritise this quotation
          </h2>
          <p className={`mt-3 text-2xl font-bold ${due.tone}`}>{due.label}</p>
          <p className="mt-3 break-words font-semibold">
            #{first.id} {customerName(first)}
          </p>
          <p className="mt-1 break-words text-sm text-text-secondary">{summarise(first)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-text-secondary">
            <StatusBadge status={badgeFor(first.status)}>{first.status}</StatusBadge>
            {first.neededBy && <span>Needed by {formatDate(first.neededBy)}</span>}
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
            {rest.slice(0, 5).map((quotation) => {
              const info = dueInfo(quotation.neededBy);
              return (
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
                    <span className={`shrink-0 text-sm font-semibold ${info.tone}`}>{info.label}</span>
                  </button>
                </li>
              );
            })}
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
