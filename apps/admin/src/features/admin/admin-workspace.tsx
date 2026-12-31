'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type FormEvent } from 'react';
import { AdminIcon, BrandMark } from './admin-icons';
import {
  initialAdminData,
  nextStatus,
  sections,
  statusLabel,
  usd,
  type AdminData,
  type AdminOrder,
  type AdminSection,
} from './admin-data';

type WorkspaceContext = {
  data: AdminData;
  setData: React.Dispatch<React.SetStateAction<AdminData>>;
  openOrder: (id: string) => void;
  notify: (message: string) => void;
};
const Context = createContext<WorkspaceContext | null>(null);
export function useAdmin() {
  const context = useContext(Context);
  if (!context) throw new Error('Admin workspace is unavailable.');
  return context;
}
export function sectionHref(section: AdminSection) {
  return section === 'overview' ? '/admin' : `/admin/${section}`;
}
export function StatusBadge({ status }: { status: AdminOrder['status'] }) {
  const tone =
    status === 'REJECTED'
      ? 'danger'
      : status === 'PENDING' || status === 'AWAITING_PAYMENT_CONFIRMATION'
        ? 'amber'
        : status === 'COMPLETED' || status === 'SHIPPED'
          ? 'green'
          : 'blue';
  return (
    <span className={`admin-status ${tone}`}>
      <i />
      {statusLabel[status]}
    </span>
  );
}

export function AdminWorkspace({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const current = sections.find((item) => sectionHref(item.id) === path) ?? sections[0];
  const [data, setData] = useState(initialAdminData);
  const [loaded, setLoaded] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    try {
      const value = localStorage.getItem('threadform-admin-preview-v1');
      if (value) {
        const parsed = JSON.parse(value) as AdminData;
        if (
          Array.isArray(parsed.orders) &&
          Array.isArray(parsed.templates) &&
          parsed.fx &&
          Array.isArray(parsed.exportJobs)
        )
          // Browser storage is available only after hydration.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setData({ ...initialAdminData(), ...parsed });
      }
    } catch {
      /* Keep the initial preview data. */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem('threadform-admin-preview-v1', JSON.stringify(data));
    } catch {
      /* Preview remains in memory. */
    }
  }, [data, loaded]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    function close(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOrderId(null);
        setMenu(false);
      }
    }
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  const order = data.orders.find((item) => item.id === orderId);
  return (
    <Context.Provider value={{ data, setData, openOrder: setOrderId, notify: setNotice }}>
      <div className="admin-shell">
        {menu && (
          <button
            className="admin-menu-shade"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          />
        )}
        <aside className={`admin-sidebar ${menu ? 'is-open' : ''}`}>
          <Link href="/admin" className="admin-brand" onClick={() => setMenu(false)}>
            <BrandMark />
            <span>
              Threadform <b>Studio</b>
            </span>
          </Link>
          <div className="admin-workspace-label">
            <span className="workspace-symbol">
              <AdminIcon name="production" size={18} />
            </span>
            <span>
              <strong>Manufacturing</strong>
              <small>Admin workspace</small>
            </span>
          </div>
          <nav aria-label="Admin navigation" className="admin-nav">
            {['Workspace', 'Commercial', 'Operations'].map((group) => (
              <div key={group} className="admin-nav-group">
                <div className="admin-nav-label">{group}</div>
                {sections
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <Link
                      key={item.id}
                      href={sectionHref(item.id)}
                      className={current.id === item.id ? 'active' : ''}
                      aria-current={current.id === item.id ? 'page' : undefined}
                      onClick={() => {
                        setMenu(false);
                        setOrderId(null);
                      }}
                    >
                      <AdminIcon name={item.icon} />
                      <span>{item.label}</span>
                      {item.id === 'orders' && (
                        <small>{data.orders.filter((o) => o.status === 'PENDING').length}</small>
                      )}
                    </Link>
                  ))}
              </div>
            ))}
          </nav>
          <a
            href={process.env.NEXT_PUBLIC_STUDIO_URL ?? 'http://localhost:3000'}
            className="admin-return"
          >
            <AdminIcon name="external" size={17} /> Open design studio
          </a>
        </aside>
        <div className="admin-main">
          <header className="admin-topbar">
            <button
              className="admin-mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <AdminIcon name="menu" />
            </button>
            <div className="admin-breadcrumb">
              <span>Admin</span>
              <AdminIcon name="chevron" size={14} />
              <strong>{current.label}</strong>
            </div>
            <div className="admin-top-meta">
              <span className="preview-badge">
                <i /> {current.id === 'catalog' ? 'Catalog workspace' : 'Preview workspace'}
              </span>
              <span className="admin-avatar">TF</span>
            </div>
          </header>
          <main className="admin-content">{children}</main>
        </div>
        {order && <OrderDrawer order={order} close={() => setOrderId(null)} />}
        {notice && (
          <div className="admin-toast" role="status">
            {notice}
          </div>
        )}
      </div>
    </Context.Provider>
  );
}

function OrderDrawer({ order, close }: { order: AdminOrder; close: () => void }) {
  const { setData, notify } = useAdmin();
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState('');
  function update(changes: Partial<AdminOrder>) {
    setData((old) => ({
      ...old,
      orders: old.orders.map((item) => (item.id === order.id ? { ...item, ...changes } : item)),
    }));
  }
  function payment(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (
      !Number.isFinite(value) ||
      value <= 0 ||
      value > order.total - order.paid ||
      !reference.trim()
    ) {
      setError('Enter a valid amount within the outstanding balance and a reference.');
      return;
    }
    update({
      paid: Math.round((order.paid + value) * 100) / 100,
      payments: [...order.payments, { amount: value, reference: reference.trim() }],
    });
    setAmount('');
    setReference('');
    setError('');
    notify('Payment recorded in preview.');
  }
  return (
    <div
      className="admin-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section className="admin-drawer" role="dialog" aria-modal="true" aria-label="Order details">
        <div className="drawer-header">
          <div>
            <div className="admin-kicker">Order details</div>
            <h2>{order.id}</h2>
          </div>
          <button className="admin-icon-button" aria-label="Close order details" onClick={close}>
            <AdminIcon name="close" />
          </button>
        </div>
        <StatusBadge status={order.status} />
        <div className="drawer-section">
          <h3>Order information</h3>
          <dl>
            <div>
              <dt>Customer</dt>
              <dd>{order.customer}</dd>
            </div>
            <div>
              <dt>Garment</dt>
              <dd>{order.garment}</dd>
            </div>
            <div>
              <dt>Quantity</dt>
              <dd>{order.quantity} units</dd>
            </div>
            <div>
              <dt>Sizes</dt>
              <dd>{order.sizes}</dd>
            </div>
            <div>
              <dt>Order value</dt>
              <dd>{usd(order.total)}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>{usd(order.paid)}</dd>
            </div>
            <div>
              <dt>Outstanding</dt>
              <dd>{usd(order.total - order.paid)}</dd>
            </div>
          </dl>
        </div>
        <div className="drawer-section">
          <h3>Production status</h3>
          {order.reason && <p>{order.reason}</p>}
          {nextStatus[order.status] && (
            <button
              className="admin-btn primary"
              onClick={() => {
                update({ status: nextStatus[order.status]! });
                notify('Preview order status updated.');
              }}
            >
              Advance to {statusLabel[nextStatus[order.status]!]}
            </button>
          )}
          {['PENDING', 'AWAITING_PAYMENT_CONFIRMATION', 'PROOF_SENT'].includes(order.status) && (
            <button className="admin-btn" onClick={() => setRejecting(!rejecting)}>
              Reject order
            </button>
          )}
          {rejecting && (
            <form
              className="admin-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!reason.trim()) return;
                update({ status: 'REJECTED', reason: reason.trim() });
                setRejecting(false);
                notify('Preview order rejected.');
              }}
            >
              <label>
                Rejection reason
                <input required value={reason} onChange={(e) => setReason(e.target.value)} />
              </label>
              <button className="admin-btn primary">Confirm rejection</button>
            </form>
          )}
        </div>
        <div className="drawer-section">
          <h3>Manual payment</h3>
          {order.paid < order.total && !['REJECTED', 'COMPLETED'].includes(order.status) && (
            <form className="admin-form" onSubmit={payment}>
              <label>
                Amount (USD)
                <input
                  type="number"
                  min=".01"
                  step=".01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label>
                Reference
                <input required value={reference} onChange={(e) => setReference(e.target.value)} />
              </label>
              <button className="admin-btn">Record payment</button>
            </form>
          )}
          {order.payments.map((p, i) => (
            <p key={i}>
              {p.reference} · {usd(p.amount)}
            </p>
          ))}
          {error && <p className="admin-error">{error}</p>}
        </div>
      </section>
    </div>
  );
}
