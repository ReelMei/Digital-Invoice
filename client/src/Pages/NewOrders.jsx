import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, clearToken } from '../Lib/api';
import { calculateTotals, nairaToKobo } from '../Lib/money';
import { formatNaira } from '../Lib/Format';

const emptyItem = () => ({ description: '', quantity: '1', price: '' });
const emptyClient = () => ({ name: '', phone: '', email: '', address: '' });
const inputClass =
  'w-full rounded-md border border-line bg-white px-2.5 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand/20';

export default function NewOrderPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const draftParam = searchParams.get('draft');

  const [mode, setMode] = useState('existing');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [newClient, setNewClient] = useState(emptyClient());
  const [brand, setBrand] = useState('BEADS');
  const [items, setItems] = useState([emptyItem()]);
  const [discountLabel, setDiscountLabel] = useState('');
  const [discountType, setDiscountType] = useState('PERCENT');
  const [discountValue, setDiscountValue] = useState('');
  const [depositPercent, setDepositPercent] = useState('75');
  const [readyDate, setReadyDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);
  const [business, setBusiness] = useState(null);
  const [businessError, setBusinessError] = useState('');
  const [draftId, setDraftId] = useState(draftParam);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');

  useEffect(() => {
    api('/business')
      .then(setBusiness)
      .catch((err) => setBusinessError(err.message));
  }, []);

  useEffect(() => {
    if (mode !== 'existing' || search.trim().length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api(`/clients?search=${encodeURIComponent(search.trim())}`)
        .then(setResults)
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, mode]);

  // Load a saved draft when the page opens with ?draft=ID
  useEffect(() => {
    if (!draftParam) return;
    let cancelled = false;
    api(`/drafts/${draftParam}`)
      .then(({ data }) => {
        if (cancelled) return;
        setMode(data.mode ?? 'existing');
        setSelected(data.selected ?? null);
        setNewClient(data.newClient ?? emptyClient());
        setBrand(data.brand ?? 'BEADS');
        setItems(data.items?.length ? data.items : [emptyItem()]);
        setDiscountLabel(data.discountLabel ?? '');
        setDiscountType(data.discountType ?? 'PERCENT');
        setDiscountValue(data.discountValue ?? '');
        setDepositPercent(data.depositPercent ?? '75');
        setReadyDate(data.readyDate ?? '');
        setNotes(data.notes ?? '');
      })
      .catch(() => {
        if (!cancelled) setError('Could not load this draft. It may have been deleted.');
      });
    return () => {
      cancelled = true;
    };
  }, [draftParam]);

  // Clicking "New order" while a draft is open should give a fresh, empty form
  useEffect(() => {
    if (!draftParam && draftId) resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftParam]);

  const parsedItems = items.map((i) => ({
    description: i.description.trim(),
    quantity: parseInt(i.quantity, 10) || 0,
    unitPrice: nairaToKobo(i.price),
  }));
  const discountAmount =
    discountType === 'PERCENT' ? parseInt(discountValue, 10) || 0 : nairaToKobo(discountValue);
  const deposit = Math.min(100, Math.max(0, parseInt(depositPercent, 10) || 0));
  const preview = calculateTotals({
    items: parsedItems,
    discountType: discountAmount > 0 ? discountType : null,
    discountValue: discountAmount,
    depositPercent: deposit,
  });

  function updateItem(index, field, value) {
    setItems((list) => list.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  function resetForm() {
    setDraftId(null);
    setDraftMessage('');
    setError('');
    setCreated(null);
    setMode('existing');
    setSearch('');
    setResults([]);
    setSelected(null);
    setNewClient(emptyClient());
    setBrand('BEADS');
    setItems([emptyItem()]);
    setDiscountLabel('');
    setDiscountType('PERCENT');
    setDiscountValue('');
    setDepositPercent('75');
    setReadyDate('');
    setNotes('');
  }

  function logout() {
    clearToken();
    navigate('/admin/login');
  }

  async function saveDraft() {
    setError('');
    setDraftMessage('');
    setSavingDraft(true);

    const clientName = mode === 'existing' ? selected?.name : newClient.name;
    const body = {
      title: clientName?.trim() || 'Untitled draft',
      data: {
        mode,
        selected,
        newClient,
        brand,
        items,
        discountLabel,
        discountType,
        discountValue,
        depositPercent,
        readyDate,
        notes,
      },
    };

    try {
      if (draftId) {
        await api(`/drafts/${draftId}`, { method: 'PUT', body });
      } else {
        const draft = await api('/drafts', { method: 'POST', body });
        setDraftId(String(draft.id));
        setSearchParams({ draft: String(draft.id) }, { replace: true });
      }
      setDraftMessage('Draft saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'existing' && !selected) {
      return setError('Choose a client, or switch to "New client".');
    }
    if (mode === 'new' && (!newClient.name.trim() || !newClient.phone.trim())) {
      return setError('Client name and phone are required.');
    }
    if (parsedItems.some((i) => !i.description || i.quantity < 1 || i.unitPrice < 1)) {
      return setError('Every item needs a description, a quantity of 1 or more, and a price.');
    }
    if (discountType === 'PERCENT' && discountAmount > 100) {
      return setError('A percentage discount cannot be more than 100.');
    }

    const clientPart =
      mode === 'existing'
        ? { clientId: selected.id }
        : {
            client: {
              name: newClient.name.trim(),
              phone: newClient.phone.trim(),
              ...(newClient.email.trim() ? { email: newClient.email.trim() } : {}),
              ...(newClient.address.trim() ? { address: newClient.address.trim() } : {}),
            },
          };

    const body = {
      ...clientPart,
      brand,
      items: parsedItems,
      depositPercent: deposit,
      ...(discountAmount > 0
        ? {
            discountType,
            discountValue: discountAmount,
            ...(discountLabel.trim() ? { discountLabel: discountLabel.trim() } : {}),
          }
        : {}),
      ...(readyDate ? { estimatedReadyAt: readyDate } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    setSaving(true);
    try {
      const { order } = await api('/orders', { method: 'POST', body });

      // The order exists now, so the saved draft is no longer needed.
      if (draftId) {
        await api(`/drafts/${draftId}`, { method: 'DELETE' })
          .then(() => {
            setDraftId(null);
            setDraftMessage('');
            setSearchParams({}, { replace: true });
          })
          .catch(() => {});
      }

      setCreated(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    const link = `${window.location.origin}/invoice/${created.publicId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this invoice link:', link);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f6f0] text-ink">
      <aside className="flex items-center justify-between border-b border-line bg-white px-4 py-3 md:fixed md:inset-y-0 md:left-0 md:z-10 md:h-screen md:w-[216px] md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-5 md:py-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src="/logo.svg" alt="" className="h-9 w-[45px] shrink-0 rounded-lg object-contain" />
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
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted transition hover:bg-cream hover:text-ink"
          >
            <NavIcon type="orders" />
            Orders
          </Link>
          <Link
            to="/admin/orders/new"
            aria-current="page"
            className="mt-2 flex items-center gap-2 rounded-md bg-brand-soft px-3 py-2 text-sm font-semibold text-brand"
          >
            <NavIcon type="new" />
            New order
          </Link>
          <Link
            to="/admin#drafts"
            className="mt-2 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted transition hover:bg-cream hover:text-ink"
          >
            <NavIcon type="draft" />
            Saved drafts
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

      <main className="mx-auto max-w-[1160px] px-4 pb-24 pt-5 sm:px-6 sm:pt-8 md:ml-[216px] md:px-8 md:pb-8 lg:px-10">
        {created ? (
          <div className="mx-auto mt-8 w-full max-w-md rounded-xl border border-line bg-white p-6 text-center">
            <h1 className="text-xl font-bold">Invoice {created.invoiceNumber} created</h1>
            <p className="mt-2 text-sm text-muted">
              Send the link to {created.client.name}. Work starts once the deposit is paid.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={copyLink}
                className="rounded-md bg-brand py-2.5 text-xs font-semibold text-white"
              >
                {copied ? 'Link copied' : 'Copy invoice link'}
              </button>
              <a
                href={`/invoice/${created.publicId}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-line py-2.5 text-xs font-medium"
              >
                Open invoice
              </a>
              <Link to="/admin" className="py-2 text-xs text-muted underline">
                Back to orders
              </Link>
            </div>
          </div>
        ) : (
          <>
            <header>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">
            Workspace <span className="px-1 text-line">/</span> Orders
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-[-0.04em] sm:text-[2rem]">
            New order
          </h1>
          <p className="mt-1 text-xs text-muted">
            Create an order and share an invoice with your client.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="mt-5 grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-5"
        >
          <div className="space-y-3">
            <Card step="01" title="Client">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  ['existing', 'Existing client'],
                  ['new', 'Add new client'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMode(value)}
                    className={`rounded-md px-3 py-2 text-xs font-medium transition ${
                      mode === value
                        ? 'bg-brand-soft text-brand'
                        : 'border border-line bg-white text-muted hover:bg-cream'
                    }`}
                    aria-pressed={mode === value}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mode === 'existing' ? (
                selected ? (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-md bg-brand-soft px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{selected.name}</p>
                      <p className="text-[10px] text-brand">
                        {selected.orderCount > 0
                          ? `Returning client: ${selected.orderCount} previous order${
                              selected.orderCount === 1 ? '' : 's'
                            }`
                          : 'No previous orders'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      className="shrink-0 text-brand"
                      aria-label="Change selected client"
                    >
                      <NavIcon type="check" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-2">
                    <div className="flex items-center gap-2 rounded-md border border-line bg-white px-2.5">
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 text-muted">
                        <circle cx="8.8" cy="8.8" r="5.3" stroke="currentColor" strokeWidth="1.4" />
                        <path d="m13 13 3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                      </svg>
                      <input
                        className="min-w-0 flex-1 bg-transparent py-2 text-xs outline-none placeholder:text-muted"
                        placeholder="Search by name, phone or email"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        aria-label="Search clients"
                      />
                    </div>
                    {results.length > 0 && (
                      <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-white">
                        {results.map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onClick={() => setSelected(c)}
                              className="w-full px-3 py-2 text-left transition hover:bg-cream"
                            >
                              <span className="block text-xs font-medium">
                                {c.name} · {c.phone}
                              </span>
                              <span className="text-[10px] text-muted">
                                {c.orderCount} previous order{c.orderCount === 1 ? '' : 's'}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {search.trim().length >= 2 && results.length === 0 && (
                      <p className="mt-2 text-[10px] text-muted">
                        No match. Switch to “Add new client” to add them.
                      </p>
                    )}
                  </div>
                )
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="text-[10px] text-muted">
                    Full name *
                    <input
                      className={`${inputClass} mt-1`}
                      placeholder="Client name"
                      value={newClient.name}
                      onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                    />
                  </label>
                  <label className="text-[10px] text-muted">
                    Phone *
                    <input
                      className={`${inputClass} mt-1`}
                      placeholder="Phone number"
                      value={newClient.phone}
                      onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                    />
                  </label>
                  <label className="text-[10px] text-muted">
                    Email
                    <input
                      className={`${inputClass} mt-1`}
                      type="email"
                      placeholder="Optional"
                      value={newClient.email}
                      onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                    />
                  </label>
                  <label className="text-[10px] text-muted">
                    Address
                    <input
                      className={`${inputClass} mt-1`}
                      placeholder="Optional"
                      value={newClient.address}
                      onChange={(e) => setNewClient({ ...newClient, address: e.target.value })}
                    />
                  </label>
                </div>
              )}
            </Card>

            <Card step="02" title="Brand & notes">
              <fieldset>
                <legend className="mb-1.5 text-[10px] font-medium">Brand</legend>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    ['BEADS', 'Beads'],
                    ['SHOES', 'Shoes'],
                    ['OTHER', 'Other'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setBrand(value)}
                      className={`rounded-md px-3 py-2 text-xs font-medium transition ${
                        brand === value
                          ? 'bg-brand-soft text-brand'
                          : 'border border-line bg-white text-muted hover:bg-cream'
                      }`}
                      aria-pressed={brand === value}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="mt-2 block text-[10px] font-medium">
                Order notes
                <textarea
                  className={`${inputClass} mt-1 resize-y`}
                  rows={2}
                  placeholder="Add a note about this order"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            </Card>

            <Card step="03" title="Items">
              <div className="space-y-3">
                {items.map((item, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-[repeat(3,minmax(0,1fr))_32px] gap-2 sm:grid-cols-[minmax(0,1fr)_64px_110px_88px_32px] sm:items-end"
                  >
                    <label className="col-span-3 min-w-0 text-[10px] font-medium sm:col-span-1">
                      Description
                      <input
                        className={`${inputClass} mt-1`}
                        placeholder="e.g. Hand-strung coral necklace"
                        value={item.description}
                        onChange={(e) => updateItem(i, 'description', e.target.value)}
                      />
                    </label>
                    <label className="text-[10px] font-medium">
                      Qty
                      <input
                        className={`${inputClass} mt-1 px-2`}
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                      />
                    </label>
                    <label className="text-[10px] font-medium">
                      Unit price
                      <input
                        className={`${inputClass} mt-1 px-2`}
                        type="number"
                        min="0"
                        step="any"
                        placeholder="₦0"
                        value={item.price}
                        onChange={(e) => updateItem(i, 'price', e.target.value)}
                      />
                    </label>
                    <label className="text-[10px] font-medium">
                      Line total
                      <span className="mt-1 flex min-h-8 items-center rounded-md border border-line bg-[#faf9f5] px-2 text-xs font-normal">
                        {formatNaira(parsedItems[i].quantity * parsedItems[i].unitPrice)}
                      </span>
                    </label>
                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() => setItems((list) => list.filter((_, idx) => idx !== i))}
                      className="col-start-4 row-start-1 flex h-8 w-8 items-center justify-center self-end rounded-md border border-line text-brand transition hover:bg-brand-soft disabled:opacity-30 sm:col-start-5 sm:row-auto"
                      aria-label={`Remove item ${i + 1}`}
                    >
                      <NavIcon type="delete" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setItems((list) => [...list, emptyItem()])}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-brand transition hover:bg-brand-soft"
              >
                <NavIcon type="new" />
                Add item
              </button>
            </Card>

            <Card step="04" title="Discount">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto_72px]">
                <label className="text-[10px] font-medium">
                  Discount label
                  <input
                    className={`${inputClass} mt-1`}
                    placeholder="e.g. Family discount"
                    value={discountLabel}
                    onChange={(e) => setDiscountLabel(e.target.value)}
                  />
                </label>
                <fieldset>
                  <legend className="mb-1.5 text-[10px] font-medium">Discount type</legend>
                  <div className="flex gap-1">
                    {[
                      ['PERCENT', '%'],
                      ['FIXED', '₦ fixed'],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setDiscountType(value)}
                        className={`whitespace-nowrap rounded-md px-2.5 py-2 text-[10px] font-medium ${
                          discountType === value
                            ? 'bg-brand-soft text-brand'
                            : 'border border-line bg-white text-muted'
                        }`}
                        aria-pressed={discountType === value}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="col-span-2 text-[10px] font-medium sm:col-span-1">
                  Value
                  <input
                    className={`${inputClass} mt-1`}
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                  />
                </label>
              </div>
            </Card>

            <Card step="05" title="Payment & timing">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] font-medium">
                  Deposit (%)
                  <input
                    className={`${inputClass} mt-1`}
                    type="number"
                    min="0"
                    max="100"
                    value={depositPercent}
                    onChange={(e) => setDepositPercent(e.target.value)}
                  />
                </label>
                <label className="text-[10px] font-medium">
                  Estimated ready date
                  <input
                    className={`${inputClass} mt-1`}
                    type="date"
                    value={readyDate}
                    onChange={(e) => setReadyDate(e.target.value)}
                  />
                </label>
              </div>
            </Card>
          </div>

          <aside className="h-fit rounded-lg border border-line bg-white p-4 lg:sticky lg:top-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brand">
              Live preview
            </p>
            <h2 className="mt-1 text-base font-semibold">Order summary</h2>
            <p className="mt-1 text-[10px] text-muted">
              {items.length} line item{items.length === 1 ? '' : 's'} ·{' '}
              {parsedItems.reduce((sum, item) => sum + item.quantity, 0)} pieces
            </p>
            <div className="my-3 border-t border-line" />
            <div className="space-y-2 text-xs">
              <SummaryRow label="Subtotal" value={formatNaira(preview.subtotal)} />
              {preview.discount > 0 && (
                <SummaryRow
                  label={`${discountLabel.trim() || 'Discount'}${
                    discountType === 'PERCENT' ? ` (${discountValue || 0}%)` : ''
                  }`}
                  value={`-${formatNaira(preview.discount)}`}
                />
              )}
              <div className="border-t border-line pt-2">
                <SummaryRow label="Total" value={formatNaira(preview.total)} bold />
              </div>
              <SummaryRow label={`Deposit (${deposit}%)`} value={formatNaira(preview.deposit)} />
              <SummaryRow
                label={`Balance (${100 - deposit}%)`}
                value={formatNaira(preview.balance)}
              />
            </div>

            {error && (
              <p className="mt-3 text-xs text-red-700" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={saving || savingDraft}
              className="mt-4 w-full rounded-md bg-brand py-2.5 text-xs font-semibold text-white transition hover:bg-brand/90 disabled:opacity-60"
            >
              {saving ? 'Creating…' : 'Generate invoice'}
            </button>
            <button
              type="button"
              onClick={saveDraft}
              disabled={savingDraft || saving}
              className="mt-1.5 w-full rounded-md border border-line py-2 text-xs font-medium transition hover:bg-cream disabled:opacity-60"
            >
              {savingDraft ? 'Saving…' : draftId ? 'Update draft' : 'Save draft'}
            </button>
            {draftMessage && (
              <p className="mt-2 text-[10px] text-brand" role="status">
                {draftMessage}
              </p>
            )}
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              You can review the invoice before sharing it.
            </p>
          </aside>
        </form>
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden">
        <Link to="/admin" className="flex flex-col items-center gap-0.5 py-1 text-muted">
          <NavIcon type="orders" />
          <span className="text-[10px]">Orders</span>
        </Link>
        <Link
          to="/admin/orders/new"
          aria-current="page"
          className="flex flex-col items-center gap-0.5 py-1 text-brand"
        >
          <NavIcon type="new" />
          <span className="text-[10px] font-semibold">New order</span>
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

function Card({ step, title, children }) {
  return (
    <section className="rounded-lg border border-line bg-white p-3 sm:p-4">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <span className="text-[10px] font-bold tracking-[0.1em] text-brand">{step}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function SummaryRow({ label, value, bold }) {
  return (
    <div className={`flex justify-between ${bold ? 'font-bold' : ''}`}>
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
    draft: (
      <>
        <path d="M5 3.5h7l3 3V16.5H5v-13Z" />
        <path d="M12 3.5v3h3M7.5 10h5M7.5 13h5" />
      </>
    ),
    logout: <path d="M8 4H4.5v12H8m3-3 3-3-3-3m3 3H7" />,
    check: <path d="m4 10 4 4 8-8" />,
    delete: (
      <>
        <path d="M4.5 6h11M8 6V4.5h4V6m2 0-.7 9h-6.6L6 6" />
        <path d="M8.5 8.5v4M11.5 8.5v4" />
      </>
    ),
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