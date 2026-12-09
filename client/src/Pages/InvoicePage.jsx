import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { formatNaira, formatDate, STATUS_LABELS } from '../Lib/Format.js';

const BRAND_LABELS = { BEADS: 'Beads', SHOES: 'Shoes', OTHER: 'Custom' };

export default function InvoicePage() {
  const { publicId } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/invoices/${publicId}`)
      .then((res) => {
        if (!res.ok) throw new Error(res.status === 404 ? 'not-found' : 'failed');
        return res.json();
      })
      .then((data) => !cancelled && setInvoice(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [publicId]);

  if (error === 'not-found') {
    return <p className="p-8 text-center">This invoice link is not valid.</p>;
  }
  if (error) {
    return <p className="p-8 text-center">Something went wrong. Please try again.</p>;
  }
  if (!invoice) {
    return <p className="p-8 text-center text-muted">Loading invoice…</p>;
  }

  const { business, totals, items, discount, payments } = invoice;
  const depositDue = Math.max(0, totals.deposit - totals.paid);
  const itemCount = items.reduce((n, i) => n + i.quantity, 0);
  const owing = totals.outstanding > 0;

  const steps = [
    { label: 'Deposit received', done: totals.paid >= totals.deposit },
    { label: 'Production starts', done: invoice.status !== 'AWAITING_DEPOSIT' },
    { label: 'Ready', done: invoice.status === 'READY' || invoice.status === 'DELIVERED' },
    { label: 'Balance paid', done: totals.outstanding === 0 },
    { label: 'Delivery', done: invoice.status === 'DELIVERED' },
  ];
  const currentStep = steps.findIndex((s) => !s.done);

  const whatsappLink = business.whatsapp
    ? `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(
        `Hello, this is about invoice ${invoice.invoiceNumber}`
      )}`
    : null;

  async function copyAccount() {
    try {
      await navigator.clipboard.writeText(business.bank.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard not available; the number is still visible to copy by hand
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-cream">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="m12 2.5 3.5 3.5L12 9.5 8.5 6 12 2.5Zm0 12 3.5 3.5-3.5 3.5-3.5-3.5 3.5-3.5ZM2.5 12 6 8.5 9.5 12 6 15.5 2.5 12Zm12 0L18 8.5l3.5 3.5L18 15.5 14.5 12Z" />
                <circle cx="12" cy="12" r="1.5" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight tracking-tight">{business.name}</p>
              {business.tagline && (
                <p className="mt-0.5 text-[9px] font-medium uppercase tracking-wide text-muted">
                  {business.tagline}
                </p>
              )}
            </div>
          </div>
          <div className="flex w-full items-center justify-between sm:ml-auto sm:w-auto sm:justify-end sm:gap-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">
              Client invoice
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold text-ink transition hover:bg-white/70 focus:outline-none focus:ring-2 focus:ring-brand/30 sm:px-4 sm:text-sm print:hidden"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 text-brand">
                <path d="M10 2.5v9m0 0 3-3m-3 3-3-3M4 13v3.5h12V13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Download PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-6 pt-3 sm:px-6 sm:pb-10 sm:pt-3">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-7 md:p-8">
          <div className="grid gap-y-4 sm:flex sm:items-start sm:justify-between sm:gap-x-6">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">
                Invoice <span className="px-1 text-line">/</span> {BRAND_LABELS[invoice.brand]}
              </p>
              <h1 className="mt-1.5 break-words text-[1.625rem] font-bold leading-[1.15] tracking-[-0.045em] sm:text-[2.5rem]">
                Invoice {invoice.invoiceNumber}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-muted sm:text-sm">
                Issued {formatDate(invoice.issuedAt)}
              </p>
            </div>
            <div className="min-w-0 text-left sm:ml-auto sm:text-right">
              <span className="inline-flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 text-[11px] font-semibold text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                {STATUS_LABELS[invoice.status]}
              </span>
              <p className="mt-2 text-[11px] text-muted">Updated {formatDate(invoice.updatedAt)}</p>
            </div>
          </div>

          <hr className="my-6 border-line sm:my-8" />

          <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">From</p>
              <p className="mt-2 font-semibold">{business.name}</p>
              <p className="text-sm leading-relaxed text-muted">
                {[business.phone, business.email].filter(Boolean).join(' · ')}
              </p>
              {business.address && <p className="text-sm leading-relaxed text-muted">{business.address}</p>}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">
                Bill to
              </p>
              <p className="mt-2 font-semibold">{invoice.client.name}</p>
              {invoice.client.address && (
                <p className="text-sm leading-relaxed text-muted">{invoice.client.address}</p>
              )}
            </div>
          </div>

          <h2 className="mb-3 mt-8 text-lg font-semibold tracking-tight">Order items</h2>

          <div className="hidden overflow-hidden rounded-lg border border-line sm:block">
            <table className="w-full table-auto text-sm">
              <thead className="bg-cream text-[11px] font-medium uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Description</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Qty</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Unit price</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Line total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={i} className="border-t border-line transition-colors hover:bg-cream/50">
                    <td className="px-4 py-3">{item.description}</td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3 text-right">{formatNaira(item.unitPrice)}</td>
                    <td className="px-4 py-3 text-right">{formatNaira(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 sm:hidden">
            {items.map((item, i) => (
              <div key={i} className="rounded-lg border border-line p-3">
                <p className="font-medium leading-snug">{item.description}</p>
                <div className="mt-1 flex justify-between text-sm text-muted">
                  <span>
                    Qty {item.quantity} × {formatNaira(item.unitPrice)}
                  </span>
                  <span className="text-ink">{formatNaira(item.lineTotal)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7 grid items-start gap-6 md:grid-cols-2 md:gap-8">
            {owing && (
              <div className="min-w-0 rounded-xl bg-brand-soft p-5 sm:p-6">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand">
                  Bank transfer / {depositDue > 0 ? 'Deposit due' : 'Balance due'}
                </p>
                <p className="mt-2 text-3xl font-bold text-brand">
                  {formatNaira(depositDue > 0 ? depositDue : totals.outstanding)}
                </p>
                <p className="mt-3 text-sm">
                  {business.bank.name} · {business.bank.accountName}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="min-w-0 break-all font-mono text-base font-semibold tracking-wide sm:text-lg">
                    {business.bank.accountNumber}
                  </p>
                  <button
                    type="button"
                    onClick={copyAccount}
                    className="shrink-0 rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium transition hover:bg-cream focus:outline-none focus:ring-2 focus:ring-brand/30"
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-3 text-xs text-brand">
                  Use your invoice number as the payment reference.
                </p>
              </div>
            )}

            <div className={`min-w-0 space-y-3 self-center text-sm ${owing ? '' : 'md:col-start-2'}`}>
              <Row label="Subtotal" value={formatNaira(totals.subtotal)} />
              {totals.discount > 0 && (
                <Row
                  label={`${discount.label || 'Discount'}${
                    discount.type === 'PERCENT' ? ` (${discount.value}%)` : ''
                  }`}
                  value={`-${formatNaira(totals.discount)}`}
                />
              )}
              <div className="border-t border-line pt-2">
                <Row label="Total" value={formatNaira(totals.total)} bold />
              </div>
              <Row
                label={`Deposit due (${invoice.depositPercent}%)`}
                value={formatNaira(totals.deposit)}
              />
              <Row
                label={`Balance (${100 - invoice.depositPercent}%)`}
                value={formatNaira(totals.balance)}
              />
              <Row label="Amount paid" value={formatNaira(totals.paid)} />
              <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
                <span className="font-semibold">Outstanding balance</span>
                <span className="text-right text-xl font-bold text-brand">
                  {formatNaira(totals.outstanding)}
                </span>
              </div>
            </div>
          </div>

          {payments.length > 0 && (
            <div className="mt-7 border-t border-line pt-5">
              <h3 className="mb-2 text-sm font-semibold tracking-tight">Payments received</h3>
              <div className="space-y-2 text-sm">
                {payments.map((p, i) => (
                  <div key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                    <span className="text-muted">
                      {p.type === 'DEPOSIT' ? 'Deposit' : 'Balance'} · {formatDate(p.paidAt)}
                    </span>
                    <span>{formatNaira(p.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-7 md:p-8">
          <h2 className="text-lg font-semibold tracking-tight">What happens next</h2>
          <p className="mt-1 text-sm text-muted">
            Estimated ready: {formatDate(invoice.estimatedReadyAt)} · {itemCount} item
            {itemCount === 1 ? '' : 's'} to be delivered
          </p>
          <ol className="mt-6 grid gap-4 sm:grid-cols-5 sm:gap-3">
            {steps.map((step, i) => {
              const isCurrent = i === currentStep;
              return (
                <li key={step.label} className="flex min-w-0 items-center gap-3 sm:flex-col sm:items-center sm:gap-2 sm:text-center">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs ${
                      step.done
                        ? 'border-brand bg-brand text-white'
                        : isCurrent
                          ? 'border-brand text-brand'
                          : 'border-line text-muted'
                    }`}
                  >
                    {step.done ? '✓' : String(i + 1).padStart(2, '0')}
                  </span>
                  <span className={`text-sm leading-snug ${step.done || isCurrent ? 'font-medium' : 'text-muted'}`}>
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-7 md:p-8">
          <h2 className="text-lg font-semibold tracking-tight">Terms &amp; conditions</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>No work begins until the {invoice.depositPercent}% deposit is received.</li>
            <li>Completed goods are held until full payment is made.</li>
            <li>Changes after production starts may affect price and timeline.</li>
          </ul>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 px-1 py-3 sm:py-4">
          <div>
            <p className="font-semibold">Thank you for supporting handmade.</p>
            <p className="text-sm text-muted">Questions about your order? I'm happy to help.</p>
          </div>
          {whatsappLink && (
            <a
              href={whatsappLink}
              className="inline-flex items-center justify-center rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:ring-offset-2"
            >
              WhatsApp
            </a>
          )}
        </footer>
      </main>
    </div>
  );
}

function Row({ label, value, bold }) {
  return (
    <div className={`flex justify-between ${bold ? 'font-bold' : ''}`}>
      <span className={bold ? '' : 'text-muted'}>{label}</span>
      <span>{value}</span>
    </div>
  );
}