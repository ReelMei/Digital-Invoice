import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, clearToken } from '../Lib/api';
import { formatNaira, formatDate, STATUS_LABELS } from '../Lib/Format';
import StatusPill from '../Components/StatusPill';

const BRAND_LABELS = { BEADS: 'Beads', SHOES: 'Shoes', OTHER: 'Custom' };
const FILTERS = ['ALL', 'AWAITING_DEPOSIT', 'IN_PRODUCTION', 'READY', 'PAID_IN_FULL', 'DELIVERED'];

export default function AdminHome() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState(null);
  const [business, setBusiness] = useState(null);
  const [businessError, setBusinessError] = useState('');
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState(null);
  const [draftError, setDraftError] = useState('');
  const [deletingDraftId, setDeletingDraftId] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    api('/orders')
      .then(setOrders)
      .catch((err) => setError(err.message));

    api('/business')
      .then(setBusiness)
      .catch((err) => setBusinessError(err.message));

    api('/drafts')
      .then(setDrafts)
      .catch((err) => setDraftError(err.message));
  }, []);

  useEffect(() => {
    if (window.location.hash !== '#drafts') return;
    const timer = window.setTimeout(() => {
      document.getElementById('drafts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, []);

  async function deleteDraft(draftId) {
    setDeletingDraftId(draftId);
    setDraftError('');
    try {
      await api(`/drafts/${draftId}`, { method: 'DELETE' });
      setDrafts((list) => (list || []).filter((draft) => draft.id !== draftId));
    } catch (err) {
      setDraftError(err.message);
    } finally {
      setDeletingDraftId(null);
    }
  }

  const stats = useMemo(() => {
    const list = orders || [];
    return {
      awaiting: list.filter((o) => o.status === 'AWAITING_DEPOSIT').length,
      inProduction: list.filter((o) => o.status === 'IN_PRODUCTION').length,
      outstanding: list.reduce((sum, o) => sum + o.totals.outstanding, 0),
    };
  }, [orders]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (orders || []).filter((o) => {
      if (filter !== 'ALL' && o.status !== filter) return false;
      if (!term) return true;
      return (
        o.clientName.toLowerCase().includes(term) ||
        o.invoiceNumber.toLowerCase().includes(term)
      );
    });
  }, [orders, filter, search]);

  function logout() {
    clearToken();
    navigate('/admin/login');
  }

  async function copyLink(order) {
    const link = `${window.location.origin}/invoice/${order.publicId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.prompt('Copy this invoice link:', link);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f6f0] text-ink">
      <aside className="flex items-center justify-between border-b border-line bg-white px-5 py-4 md:fixed md:inset-y-0 md:left-0 md:z-10 md:h-screen md:w-54 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-5 md:py-6">
        <div className="flex items-center gap-2.5">
          <img src="/logo.svg" alt="" className="h-10 w-[50px] shrink-0 rounded-lg object-contain" />
          <div>
            <p className="text-sm font-semibold leading-tight tracking-tight">
              {business?.name || (businessError ? 'Business name unavailable' : 'Loading business…')}
            </p>
            {businessError && (
              <span className="sr-only" role="alert">
                Could not load the business name: {businessError}
              </span>
            )}
            {business?.tagline ? (
              <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-muted">
                {business.tagline}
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
            className="flex items-center gap-2 rounded-md bg-brand-soft px-3 py-2 text-sm font-semibold text-brand"
            aria-current="page"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
              <rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.4" />
              <path d="M6 7h8M6 10h8M6 13h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            Orders
          </Link>
          <Link
            to="/admin/orders/new"
            className="mt-2 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted transition hover:bg-cream hover:text-ink"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
              <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            New order
          </Link>
          <Link
            to="/admin#drafts"
            className="mt-2 flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted transition hover:bg-cream hover:text-ink"
          >
            <span className="flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                <path d="M5 3.5h7l3 3V16.5H5v-13Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                <path d="M12 3.5v3h3M7.5 10h5M7.5 13h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Saved drafts
            </span>
            {drafts && drafts.length > 0 && (
              <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                {drafts.length}
              </span>
            )}
          </Link>
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[11px] text-muted">Private workspace</p>
          </div>
        </nav>

        <button
          type="button"
          onClick={logout}
          className="hidden rounded-md px-3 py-2 text-sm text-muted transition hover:bg-cream hover:text-ink md:mt-auto md:block md:w-full md:border-t md:border-line md:rounded-none md:px-1 md:pt-4 md:text-left"
        >
          <span className="inline-flex items-center gap-2">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
              <path d="M8 4H4.5v12H8m3-3 3-3-3-3m3 3H7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Log out
          </span>
        </button>
      </aside>

      <main className="mx-auto max-w-290 px-4 pb-24 pt-6 sm:px-6 sm:pt-8 md:ml-54 md:px-8 md:pb-8 lg:px-10">
        <header className="flex flex-col items-stretch gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">
              Workspace <span className="px-1 text-line">/</span> Orders
            </p>
            <h1 className="mt-1 text-3xl font-bold leading-tight tracking-[-0.04em] sm:text-[2.5rem]">
              Orders
            </h1>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              Track craft orders and the payments that keep them moving.
            </p>
          </div>
          <Link
            to="/admin/orders/new"
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-md bg-brand px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand/90 md:w-auto md:px-4 md:text-sm"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
              <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            New order
          </Link>
        </header>

        <section aria-label="Order summary" className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 md:grid-cols-3">
          <StatCard
            label="Awaiting deposit"
            value={String(stats.awaiting).padStart(2, '0')}
            hint="Orders to follow up on"
          />
          <StatCard
            label="In production"
            value={String(stats.inProduction).padStart(2, '0')}
            hint="Order being made"
          />
          <StatCard
            label="Total outstanding"
            value={formatNaira(stats.outstanding)}
            hint="Across all orders"
            className="col-span-2 md:col-span-1"
          />
        </section>

        <section id="drafts" className="mt-6 scroll-mt-6 rounded-xl border border-line bg-white">
          <div className="flex items-center justify-between px-4 py-4 sm:px-5">
            <div>
              <h2 className="text-lg font-semibold leading-tight">Saved drafts</h2>
              <p className="mt-1 text-[11px] text-muted">
                Unfinished orders you can continue later
              </p>
            </div>
            {drafts && <span className="text-xs font-semibold text-brand">{drafts.length}</span>}
          </div>

          {draftError && <p className="px-5 pb-4 text-sm text-red-700">{draftError}</p>}
          {!drafts && !draftError && <p className="px-5 pb-4 text-sm text-muted">Loading drafts…</p>}
          {drafts && drafts.length === 0 && (
            <p className="border-t border-line px-5 py-4 text-sm text-muted">No saved drafts.</p>
          )}
          {drafts && drafts.length > 0 && (
            <div className="divide-y divide-line border-t border-line">
              {drafts.map((draft) => (
                <div
                  key={draft.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                >
                  <Link
                    to={`/admin/orders/new?draft=${draft.id}`}
                    className="min-w-0 flex-1 rounded-md text-left"
                  >
                    <p className="truncate text-sm font-semibold hover:text-brand">
                      {draft.title || 'Untitled draft'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      Updated {formatDate(draft.updatedAt)}
                    </p>
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteDraft(draft.id)}
                    disabled={deletingDraftId === draft.id}
                    className="shrink-0 rounded-md border border-line px-2.5 py-1.5 text-[11px] font-medium text-muted transition hover:border-red-200 hover:text-red-700 disabled:opacity-60"
                  >
                    {deletingDraftId === draft.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 overflow-hidden rounded-xl border border-line bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
            <div>
              <h2 className="text-lg font-semibold leading-tight">All orders</h2>
              <p className="mt-1 text-[11px] text-muted">
                {orders ? `${orders.length} orders across Beads and Shoes` : 'Orders across Beads and Shoes'}
              </p>
            </div>
            <label className="flex w-full items-center gap-2 rounded-md border border-line px-3 py-2 text-muted sm:w-[270px]">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0">
                <circle cx="8.8" cy="8.8" r="5.3" stroke="currentColor" strokeWidth="1.4" />
                <path d="m13 13 3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                placeholder="Search by invoice or client"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                aria-label="Search by invoice or client"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5 px-4 pb-4 pt-3 sm:px-5">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  filter === f
                    ? 'bg-brand text-white'
                    : 'bg-[#f3f2ec] text-muted hover:bg-[#eae8df] hover:text-ink'
                }`}
                aria-pressed={filter === f}
              >
                {f === 'ALL' ? 'All' : STATUS_LABELS[f]}
              </button>
            ))}
          </div>

          {error && <p className="px-5 pb-4 text-sm text-red-700">{error}</p>}
          {!orders && !error && <p className="px-5 pb-4 text-sm text-muted">Loading orders…</p>}
          {orders && visible.length === 0 && (
            <p className="px-5 pb-4 text-sm text-muted">No orders match.</p>
          )}

          {visible.length > 0 && (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full whitespace-nowrap text-xs">
                  <thead className="bg-[#f3f2ec] text-left text-[11px] font-medium text-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Invoice</th>
                      <th className="px-3 py-2.5 font-medium">Client</th>
                      <th className="px-3 py-2.5 font-medium">Brand</th>
                      <th className="px-3 py-2.5 text-right font-medium">Total</th>
                      <th className="px-3 py-2.5 text-right font-medium">Paid</th>
                      <th className="px-3 py-2.5 text-right font-medium">Outstanding</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium">Ready date</th>
                      <th className="w-8 px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((o) => (
                      <tr key={o.id} className="border-t border-line transition-colors hover:bg-[#faf9f5]">
                        <td className="px-4 py-2.5 font-semibold text-brand">
                          <button
                            type="button"
                            onClick={() => copyLink(o)}
                            aria-label={`Copy link for invoice ${o.invoiceNumber}`}
                            className="transition hover:underline"
                          >
                            {copiedId === o.id ? 'Copied' : o.invoiceNumber}
                          </button>
                        </td>
                        <td className="px-3 py-2.5">{o.clientName}</td>
                        <td className="px-3 py-2.5">{BRAND_LABELS[o.brand]}</td>
                        <td className="px-3 py-2.5 text-right">{formatNaira(o.totals.total)}</td>
                        <td className="px-3 py-2.5 text-right">{formatNaira(o.totals.paid)}</td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {formatNaira(o.totals.outstanding)}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusPill status={o.status} />
                        </td>
                        <td className="px-3 py-2.5 text-muted">{formatDate(o.estimatedReadyAt)}</td>
                        <td className="px-2 py-2.5 text-right">
                          <Link
                            to={`/admin/orders/${o.id}`}
                            aria-label={`View order details for ${o.invoiceNumber}`}
                            title="View order details"
                            className="inline-flex rounded p-1 text-muted transition hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
                          >
                            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                              <path
                                d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z"
                                stroke="currentColor"
                                strokeWidth="1.4"
                                strokeLinejoin="round"
                              />
                              <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.4" />
                            </svg>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 px-4 pb-4 md:hidden">
                {visible.map((o) => (
                  <div key={o.id} className="rounded-lg border border-line bg-white p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs">
                          <button
                            type="button"
                            onClick={() => copyLink(o)}
                            aria-label={`Copy link for invoice ${o.invoiceNumber}`}
                            className="font-semibold text-brand"
                          >
                            {copiedId === o.id ? 'Copied' : o.invoiceNumber}
                          </button>
                          <span className="text-brand"> · {BRAND_LABELS[o.brand]}</span>
                        </div>
                        <p className="mt-1 truncate text-base font-semibold leading-tight">
                          {o.clientName}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <StatusPill status={o.status} />
                        <Link
                          to={`/admin/orders/${o.id}`}
                          aria-label={`View order details for ${o.invoiceNumber}`}
                          title="View order details"
                          className="inline-flex rounded p-1 text-muted transition hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
                        >
                          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                            <path
                              d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z"
                              stroke="currentColor"
                              strokeWidth="1.4"
                              strokeLinejoin="round"
                            />
                            <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.4" />
                          </svg>
                        </Link>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <div>
                        <p className="text-xs text-muted">Total</p>
                        <p className="mt-1 text-sm font-semibold">{formatNaira(o.totals.total)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted">Paid</p>
                        <p className="mt-1 text-sm font-semibold">{formatNaira(o.totals.paid)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted">Outstanding</p>
                        <p className="mt-1 truncate text-sm font-semibold text-brand">
                          {formatNaira(o.totals.outstanding)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-muted">
                      Ready date: {formatDate(o.estimatedReadyAt)}
                    </p>
                  </div>
                ))}
              </div>

              <footer className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[10px] text-muted sm:px-5">
                <span>Showing 1-{visible.length} of {orders.length} orders</span>
                <span>Page 1 of 1</span>
              </footer>
            </>
          )}
        </section>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-2 border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden">
        <Link to="/admin" aria-current="page" className="flex flex-col items-center gap-0.5 py-1 text-brand">
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
            <rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.4" />
            <path d="M6 7h8M6 10h8M6 13h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <span className="text-[10px] font-semibold">Orders</span>
        </Link>
        <button
          type="button"
          onClick={logout}
          className="flex flex-col items-center gap-0.5 py-1 text-muted"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
            <path d="M8 4H4.5v12H8m3-3 3-3-3-3m3 3H7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[10px]">Log out</span>
        </button>
      </nav>
    </div>
  );
}

function StatCard({ label, value, hint, className = '' }) {
  return (
    <div className={`rounded-lg border border-line bg-white px-4 py-3.5 ${className}`}>
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold leading-tight tracking-tight">{value}</p>
      <p className="mt-1 text-[10px] text-muted">{hint}</p>
    </div>
  );
}
