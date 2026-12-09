import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import StatusPill from '../Components/StatusPill';
import { api, clearToken } from '../Lib/api';
import { formatDate, formatNaira } from '../Lib/Format';
import { nairaToKobo } from '../Lib/money';

const BRAND_LABELS = { BEADS: 'Beads', SHOES: 'Shoes', OTHER: 'Other' };
const PAYMENT_METHODS = ['Bank transfer', 'Cash', 'POS', 'Other'];

export default function OrderDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [business, setBusiness] = useState(null);
  const [businessError, setBusinessError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api(`/orders/${id}`)
      .then((data) => {
        if (!cancelled) setRecord(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      });

    api('/business')
      .then((data) => {
        if (!cancelled) setBusiness(data);
      })
      .catch((err) => {
        if (!cancelled) setBusinessError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  function logout() {
    clearToken();
    navigate('/admin/login');
  }

  async function recordPayment(event) {
    event.preventDefault();
    setActionError('');
    setMessage('');

    const amount = nairaToKobo(paymentAmount);
    if (amount <= 0) {
      setActionError('Enter a payment amount greater than zero.');
      return;
    }
    if (amount > record.totals.outstanding) {
      setActionError('Payment cannot be more than the outstanding balance.');
      return;
    }

    setSavingPayment(true);
    try {
      const result = await api(`/orders/${id}/payments`, {
        method: 'POST',
        body: {
          amount,
          method: paymentMethod,
          ...(paymentReference.trim() ? { reference: paymentReference.trim() } : {}),
          ...(paymentNote.trim() ? { note: paymentNote.trim() } : {}),
        },
      });
      setRecord(result);
      setPaymentAmount('');
      setPaymentReference('');
      setPaymentNote('');
      setMessage('Payment recorded.');
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingPayment(false);
    }
  }

  async function updateStatus(status) {
    setActionError('');
    setMessage('');
    setUpdatingStatus(true);
    try {
      const result = await api(`/orders/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setRecord((current) => ({
        ...current,
        order: { ...current.order, status: result.status },
      }));
      setMessage(status === 'READY' ? 'Order marked ready.' : 'Order marked delivered.');
    } catch (err) {
      setActionError(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  }

  const order = record?.order;
  const totals = record?.totals;
  const canMarkReady =
    order &&
    order.status !== 'AWAITING_DEPOSIT' &&
    order.status !== 'READY' &&
    order.status !== 'DELIVERED';
  const canMarkDelivered =
    order &&
    order.status !== 'AWAITING_DEPOSIT' &&
    order.status !== 'DELIVERED' &&
    totals.outstanding === 0;

  return (
    <div className="min-h-screen bg-[#f7f6f0] text-ink">
      <aside className="flex items-center justify-between border-b border-line bg-white px-4 py-3 md:fixed md:inset-y-0 md:left-0 md:z-10 md:h-screen md:w-[216px] md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-5 md:py-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <path d="m12 2.5 3.5 3.5L12 9.5 8.5 6 12 2.5Zm0 12 3.5 3.5-3.5 3.5-3.5-3.5 3.5-3.5ZM2.5 12 6 8.5 9.5 12 6 15.5 2.5 12Zm12 0L18 8.5l3.5 3.5L18 15.5 14.5 12Z" />
              <circle cx="12" cy="12" r="1.5" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight tracking-tight">
              {business?.name || (businessError ? 'Business name unavailable' : 'Loading…')}
            </p>
            {business?.tagline ? (
              <p className="mt-0.5 truncate text-[9px] font-medium uppercase tracking-[0.12em] text-muted">
                {business.tagline}
              </p>
            ) : businessError ? (
              <p className="mt-0.5 text-[9px] text-red-700" role="alert">
                Business details unavailable
              </p>
            ) : null}
          </div>
        </div>

        <nav className="hidden md:mt-8 md:block">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand">
            Workspace
          </p>
          <Link
            to="/admin"
            aria-current="page"
            className="flex items-center gap-2 rounded-md bg-brand-soft px-3 py-2 text-sm font-semibold text-brand"
          >
            <NavIcon type="orders" />
            Orders
          </Link>
          <Link
            to="/admin/orders/new"
            className="mt-2 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted transition hover:bg-cream hover:text-ink"
          >
            <NavIcon type="new" />
            New order
          </Link>
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[11px] text-muted">Private workspace</p>
          </div>
        </nav>

        <button
          type="button"
          onClick={logout}
          className="hidden rounded-md px-1 py-3 text-left text-sm text-muted transition hover:text-ink md:mt-auto md:block md:w-full md:border-t md:border-line"
        >
          <span className="inline-flex items-center gap-2">
            <NavIcon type="logout" />
            Log out
          </span>
        </button>
      </aside>

      <main className="mx-auto max-w-[1160px] px-4 pb-24 pt-5 sm:px-6 sm:py-8 md:ml-[216px] md:px-8 md:pb-8 lg:px-10">
        <Link to="/admin" className="text-xs font-medium text-brand hover:underline">
          ← All orders
        </Link>

        {loadError ? (
          <p className="mt-5 rounded-lg border border-red-200 bg-white p-4 text-sm text-red-700" role="alert">
            Could not load this order: {loadError}
          </p>
        ) : !record ? (
          <p className="mt-5 text-sm text-muted">Loading order…</p>
        ) : (
          <>
            <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">
                  Workspace <span className="px-1 text-line">/</span> Orders
                </p>
                <h1 className="mt-1 text-2xl font-bold leading-tight tracking-[-0.04em] sm:text-[2rem]">
                  {order.invoiceNumber}
                </h1>
                <p className="mt-1 text-xs text-muted">
                  Created {formatDate(order.createdAt)} · {BRAND_LABELS[order.brand]}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={order.status} />
                <a
                  href={`/invoice/${order.publicId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-line bg-white px-3 py-2 text-xs font-medium transition hover:bg-cream"
                >
                  View invoice
                </a>
              </div>
            </header>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Metric label="Order total" value={formatNaira(totals.total)} />
              <Metric label="Paid" value={formatNaira(totals.paid)} />
              <Metric label="Outstanding" value={formatNaira(totals.outstanding)} />
            </div>

            {(actionError || message) && (
              <p
                className={`mt-4 rounded-md border px-3 py-2 text-xs ${
                  actionError
                    ? 'border-red-200 bg-white text-red-700'
                    : 'border-brand/20 bg-brand-soft text-brand'
                }`}
                role={actionError ? 'alert' : 'status'}
              >
                {actionError || message}
              </p>
            )}

            <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
              <div className="space-y-4">
                <section className="rounded-lg border border-line bg-white p-4 sm:p-5">
                  <h2 className="text-xs font-small">Client</h2>
                  <p className="mt-2 font-bold text-4xl">{order.client.name}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    {order.client.phone && <span>{order.client.phone}</span>}
                    {order.client.email && <span>{order.client.email}</span>}
                  </div>
                  {order.client.address && (
                    <p className="mt-1 text-xs text-muted">{order.client.address}</p>
                  )}
                  <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
                    Estimated ready: {formatDate(order.estimatedReadyAt)}
                  </p>
                </section>

                <section className="overflow-hidden rounded-lg border border-line bg-white">
                  <div className="px-4 py-3 sm:px-5">
                    <h2 className="text-sm font-semibold">Order items</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full whitespace-nowrap text-xs">
                      <thead className="bg-[#f3f2ec] text-left text-[10px] font-medium text-muted">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Description</th>
                          <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                          <th className="px-3 py-2.5 text-right font-medium">Unit price</th>
                          <th className="px-4 py-2.5 text-right font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item) => (
                          <tr key={item.id} className="border-t border-line">
                            <td className="px-4 py-2.5">{item.description}</td>
                            <td className="px-3 py-2.5 text-right">{item.quantity}</td>
                            <td className="px-3 py-2.5 text-right">
                              {formatNaira(item.unitPrice)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-medium">
                              {formatNaira(item.unitPrice * item.quantity)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="space-y-2 border-t border-line px-4 py-3 text-xs sm:px-5">
                    <SummaryRow label="Subtotal" value={formatNaira(totals.subtotal)} />
                    {totals.discount > 0 && (
                      <SummaryRow
                        label={order.discountLabel || 'Discount'}
                        value={`-${formatNaira(totals.discount)}`}
                      />
                    )}
                    <SummaryRow
                      label={`Deposit due (${order.depositPercent}%)`}
                      value={formatNaira(totals.deposit)}
                    />
                    <SummaryRow label="Total" value={formatNaira(totals.total)} bold />
                  </div>
                  {order.notes && (
                    <div className="border-t border-line px-4 py-3 sm:px-5">
                      <h3 className="text-xs font-semibold">Order notes</h3>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-muted">{order.notes}</p>
                    </div>
                  )}
                </section>

                <section className="rounded-lg border border-line bg-white p-4 sm:p-5">
                  <h2 className="text-sm font-semibold">Payment history</h2>
                  {order.payments.length === 0 ? (
                    <p className="mt-2 text-xs text-muted">No payments recorded yet.</p>
                  ) : (
                    <div className="mt-3 divide-y divide-line">
                      {order.payments.map((payment) => (
                        <div
                          key={payment.id}
                          className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0"
                        >
                          <div>
                            <p className="text-xs font-medium">
                              {payment.type === 'DEPOSIT' ? 'Deposit' : 'Balance'} payment
                            </p>
                            <p className="mt-1 text-[10px] text-muted">
                              {formatDate(payment.paidAt)}
                              {payment.method ? ` · ${payment.method}` : ''}
                              {payment.reference ? ` · Ref ${payment.reference}` : ''}
                            </p>
                            {payment.note && (
                              <p className="mt-1 text-[10px] text-muted">{payment.note}</p>
                            )}
                          </div>
                          <span className="text-xs font-semibold">{formatNaira(payment.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <div className="space-y-4 lg:sticky lg:top-6">
                <section className="rounded-lg border border-line bg-white p-4 sm:p-5">
                  <h2 className="text-sm font-semibold">Record a payment</h2>
                  {totals.outstanding > 0 ? (
                    <form onSubmit={recordPayment} className="mt-3 space-y-3">
                      <label className="block text-xs font-medium">
                        Amount
                        <span className="mt-1 flex items-center rounded-md border border-line px-3">
                          <span className="mr-2 text-xs text-muted">₦</span>
                          <input
                            type="number"
                            min="0.01"
                            max={(totals.outstanding / 100).toFixed(2)}
                            step="0.01"
                            required
                            value={paymentAmount}
                            onChange={(event) => setPaymentAmount(event.target.value)}
                            className="w-full py-2 text-xs outline-none"
                            placeholder="0.00"
                          />
                        </span>
                        <span className="mt-1 block text-[10px] font-normal text-muted">
                          Up to {formatNaira(totals.outstanding)} outstanding
                        </span>
                      </label>
                      <label className="block text-xs font-medium">
                        Payment method
                        <select
                          value={paymentMethod}
                          onChange={(event) => setPaymentMethod(event.target.value)}
                          className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-xs"
                        >
                          {PAYMENT_METHODS.map((method) => (
                            <option key={method} value={method}>
                              {method}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-medium">
                        Reference <span className="font-normal text-muted">(optional)</span>
                        <input
                          value={paymentReference}
                          onChange={(event) => setPaymentReference(event.target.value)}
                          className="mt-1 w-full rounded-md border border-line px-3 py-2 text-xs"
                          placeholder="Transfer or receipt reference"
                        />
                      </label>
                      <label className="block text-xs font-medium">
                        Note <span className="font-normal text-muted">(optional)</span>
                        <textarea
                          value={paymentNote}
                          onChange={(event) => setPaymentNote(event.target.value)}
                          className="mt-1 w-full rounded-md border border-line px-3 py-2 text-xs"
                          rows={2}
                          placeholder="Add a payment note"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={savingPayment || updatingStatus}
                        className="w-full rounded-md bg-brand py-2.5 text-xs font-semibold text-white transition hover:bg-brand/90 disabled:opacity-60"
                      >
                        {savingPayment ? 'Recording…' : 'Record payment'}
                      </button>
                    </form>
                  ) : (
                    <p className="mt-2 text-xs text-muted">This order is fully paid.</p>
                  )}
                </section>

                <section className="rounded-lg border border-line bg-white p-4 sm:p-5">
                  <h2 className="text-sm font-semibold">Order progress</h2>
                  <div className="mt-2">
                    <StatusPill status={order.status} />
                  </div>
                  <div className="mt-4 space-y-2">
                    {order.status === 'AWAITING_DEPOSIT' && (
                      <p className="text-[11px] text-muted">
                        A deposit is required before work can be marked ready.
                      </p>
                    )}
                    {order.status !== 'DELIVERED' && totals.outstanding > 0 && (
                      <p className="text-[11px] text-muted">
                        Record the remaining payment before marking this order delivered.
                      </p>
                    )}
                    {canMarkReady && (
                      <button
                        type="button"
                        onClick={() => updateStatus('READY')}
                        disabled={updatingStatus || savingPayment}
                        className="w-full rounded-md border border-line py-2.5 text-xs font-semibold text-brand transition hover:bg-brand-soft disabled:opacity-60"
                      >
                        {updatingStatus ? 'Updating…' : 'Mark ready'}
                      </button>
                    )}
                    {canMarkDelivered && (
                      <button
                        type="button"
                        onClick={() => updateStatus('DELIVERED')}
                        disabled={updatingStatus || savingPayment}
                        className="w-full rounded-md bg-brand py-2.5 text-xs font-semibold text-white transition hover:bg-brand/90 disabled:opacity-60"
                      >
                        {updatingStatus ? 'Updating…' : 'Mark delivered'}
                      </button>
                    )}
                    {order.status === 'DELIVERED' && (
                      <p className="text-xs font-medium text-brand">This order has been delivered.</p>
                    )}
                  </div>
                </section>
              </div>
            </div>
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden">
        <Link to="/admin" className="flex flex-col items-center gap-0.5 py-1 text-brand">
          <NavIcon type="orders" />
          <span className="text-[10px] font-semibold">Orders</span>
        </Link>
        <Link to="/admin/orders/new" className="flex flex-col items-center gap-0.5 py-1 text-muted">
          <NavIcon type="new" />
          <span className="text-[10px]">New order</span>
        </Link>
        <button
          type="button"
          onClick={logout}
          className="flex flex-col items-center gap-0.5 py-1 text-muted"
        >
          <NavIcon type="logout" />
          <span className="text-[10px]">Log out</span>
        </button>
      </nav>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-lg border border-line bg-white px-4 py-3">
      <p className="text-[10px] font-medium text-muted">{label}</p>
      <p className="mt-1 text-lg font-bold text-brand">{value}</p>
    </div>
  );
}

function SummaryRow({ label, value, bold = false }) {
  return (
    <div className={`flex justify-between gap-3 ${bold ? 'font-semibold' : ''}`}>
      <span className={bold ? '' : 'text-muted'}>{label}</span>
      <span className={bold ? 'text-brand' : ''}>{value}</span>
    </div>
  );
}

function NavIcon({ type }) {
  const paths = {
    orders: (
      <>
        <rect x="3" y="3" width="14" height="14" rx="2" />
        <path d="M6 7h8M6 10h8M6 13h5" />
      </>
    ),
    new: <path d="M10 4v12M4 10h12" />,
    logout: <path d="M8 4H4.5v12H8m3-3 3-3-3-3m3 3H7" />,
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-4 w-4 shrink-0"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[type]}
    </svg>
  );
}
