'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { AdminIcon, type AdminIconName } from './admin-icons';
import { ApparelCatalog as Catalog } from './apparel-catalog';
import { UserDirectory } from './user-directory';
import { StudioDesigns } from './studio-designs';
import { StatusBadge, useAdmin } from './admin-workspace';
import { Heading, LinkButton } from './admin-ui';
import { exportOrders } from './admin-export';
import { Pricing, Exports, Customers, Settings } from './admin-operations';
import {
  dateLabel,
  sections,
  statuses,
  statusLabel,
  usd,
  type AdminOrder,
  type AdminSection,
  type Status,
} from './admin-data';

function OrderTable({ orders, compact = false }: { orders: AdminOrder[]; compact?: boolean }) {
  const { openOrder } = useAdmin();
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Garment</th>
            <th>Units</th>
            <th>Status</th>
            {!compact && <th>Value</th>}
            <th>Date</th>
            <th>
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>
                <button className="table-link" onClick={() => openOrder(order.id)}>
                  {order.id}
                </button>
              </td>
              <td>{order.customer}</td>
              <td>{order.garment}</td>
              <td>{order.quantity}</td>
              <td>
                <StatusBadge status={order.status} />
              </td>
              {!compact && <td>{usd(order.total)}</td>}
              <td className="table-muted">{dateLabel(order.date)}</td>
              <td>
                <button
                  className="admin-icon-button"
                  aria-label={`View ${order.id}`}
                  onClick={() => openOrder(order.id)}
                >
                  <AdminIcon name="chevron" size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!orders.length && <div className="admin-empty">No orders match your filters.</div>}
    </div>
  );
}
const productionStatuses: Status[] = ['CUTTING', 'PRINTING_STITCHING', 'QUALITY_CHECK', 'SHIPPED'];
const stageColors = ['#44876b', '#6ca58a', '#a0c4a7', '#d0dfc8'];
function Pipeline() {
  const { data } = useAdmin();
  const counts = productionStatuses.map(
    (status) => data.orders.filter((order) => order.status === status).length,
  );
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <section className="admin-card pipeline-card">
      <div className="card-heading">
        <div>
          <h2>Production pipeline</h2>
          <p>Orders currently moving through production</p>
        </div>
        <Link className="text-action" href="/admin/production">
          View pipeline <AdminIcon name="arrow" size={15} />
        </Link>
      </div>
      <div className="pipeline-track" aria-label="Production stage distribution">
        {total ? (
          counts.map(
            (count, i) =>
              count > 0 && <span key={i} style={{ flex: count, background: stageColors[i] }} />,
          )
        ) : (
          <span className="pipeline-empty" />
        )}
      </div>
      <div className="pipeline-legend">
        {productionStatuses.map((status, i) => (
          <div key={status}>
            <span className="legend-label">
              <i style={{ background: stageColors[i] }} />
              {statusLabel[status]}
            </span>
            <strong>{counts[i]}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
function Overview() {
  const { data, openOrder } = useAdmin();
  const active = data.orders.filter((o) => !['COMPLETED', 'REJECTED'].includes(o.status));
  const awaiting = data.orders.filter((o) => o.status === 'AWAITING_PAYMENT_CONFIRMATION');
  const production = data.orders.filter((o) =>
    ['CUTTING', 'PRINTING_STITCHING', 'QUALITY_CHECK'].includes(o.status),
  );
  const metrics: { label: string; value: number | string; icon: AdminIconName; note: string }[] = [
    { label: 'Active orders', value: active.length, icon: 'orders', note: 'Across open stages' },
    {
      label: 'In production',
      value: production.length,
      icon: 'production',
      note: 'Shop-floor activity',
    },
    {
      label: 'Awaiting payment',
      value: awaiting.length,
      icon: 'wallet',
      note: 'Confirmation needed',
    },
    {
      label: 'Active order value',
      value: usd(active.reduce((n, o) => n + o.total, 0)),
      icon: 'pricing',
      note: 'USD · open orders',
    },
  ];
  const attention: { label: string; status: Status; icon: AdminIconName }[] = [
    { label: 'Review submissions', status: 'PENDING', icon: 'orders' },
    { label: 'Confirm payments', status: 'AWAITING_PAYMENT_CONFIRMATION', icon: 'wallet' },
    { label: 'Quality checks', status: 'QUALITY_CHECK', icon: 'check' },
  ];
  return (
    <>
      <Heading
        title="Overview"
        description="Monitor orders, production and commercial activity."
        action={
          <LinkButton to="orders" primary>
            View orders <AdminIcon name="arrow" size={16} />
          </LinkButton>
        }
      />
      <div className="metric-grid">
        {metrics.map((metric) => (
          <section className="metric-card" key={metric.label}>
            <div className="metric-top">
              <span>{metric.label}</span>
              <span className="metric-icon">
                <AdminIcon name={metric.icon} />
              </span>
            </div>
            <strong>{metric.value}</strong>
            <small>{metric.note}</small>
          </section>
        ))}
      </div>
      <div className="overview-grid">
        <Pipeline />
        <section className="admin-card attention-card">
          <div className="card-heading">
            <div>
              <h2>Needs attention</h2>
              <p>Current work items</p>
            </div>
          </div>
          <div className="attention-list">
            {attention.map((item) => {
              const matches = data.orders.filter((o) => o.status === item.status);
              return (
                <button
                  key={item.status}
                  disabled={!matches.length}
                  onClick={() => openOrder(matches[0].id)}
                >
                  <span className="attention-icon">
                    <AdminIcon name={item.icon} size={16} />
                  </span>
                  <span>{item.label}</span>
                  <b>{matches.length}</b>
                  <AdminIcon name="chevron" size={15} />
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <section className="admin-card">
        <div className="card-heading">
          <div>
            <h2>Recent orders</h2>
            <p>Latest submissions and production updates</p>
          </div>
          <Link className="text-action" href="/admin/orders">
            All orders <AdminIcon name="arrow" size={15} />
          </Link>
        </div>
        <OrderTable orders={data.orders.slice(0, 6)} compact />
      </section>
    </>
  );
}
function Orders() {
  const { data } = useAdmin();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const filtered = data.orders.filter(
    (o) =>
      (status === 'ALL' || o.status === status) &&
      [o.id, o.customer, o.garment].some((value) =>
        value.toLowerCase().includes(query.toLowerCase()),
      ),
  );
  return (
    <>
      <Heading
        title="Orders"
        description="Review submissions, payments and order progress."
        action={
          <button className="admin-btn" onClick={() => exportOrders(filtered)}>
            <AdminIcon name="exports" size={16} /> Export CSV
          </button>
        }
      />
      <section className="admin-card">
        <div className="admin-filters">
          <label className="admin-search">
            <AdminIcon name="search" size={17} />
            <input
              placeholder="Search orders or customers"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Order status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {statusLabel[s]}
              </option>
            ))}
          </select>
          <span className="filter-count">{filtered.length} orders</span>
        </div>
        <OrderTable orders={filtered} />
      </section>
    </>
  );
}
function Production() {
  const { data, setData, openOrder, notify } = useAdmin();
  const [checkOrder, setCheckOrder] = useState<string | null>(null);
  const stages = ['Cutting verification', 'Print / stitch verification', 'Final quality check'];
  return (
    <>
      <Heading
        title="Production"
        description="Track shop-floor stages and verification checklists."
      />
      <Pipeline />
      <section className="admin-card spaced-card">
        <div className="card-heading">
          <div>
            <h2>Shop-floor queue</h2>
            <p>Open an order to review its details</p>
          </div>
        </div>
        <div className="production-list">
          {data.orders
            .filter((o) => productionStatuses.includes(o.status))
            .map((order) => (
              <div key={order.id} className="production-row">
                <div>
                  <button className="table-link" onClick={() => openOrder(order.id)}>
                    {order.id}
                  </button>
                  <p>
                    {order.garment} · {order.quantity} units
                  </p>
                </div>
                <StatusBadge status={order.status} />
                <button
                  className="admin-btn"
                  onClick={() => setCheckOrder(checkOrder === order.id ? null : order.id)}
                >
                  Checklist
                </button>
                {checkOrder === order.id && (
                  <div className="qc-checks">
                    {stages.map((stage) => (
                      <label key={stage}>
                        <input
                          type="checkbox"
                          checked={(data.qcChecks[order.id] ?? []).includes(stage)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setData((old) => ({
                              ...old,
                              qcChecks: {
                                ...old.qcChecks,
                                [order.id]: checked
                                  ? [...(old.qcChecks[order.id] ?? []), stage]
                                  : (old.qcChecks[order.id] ?? []).filter((s) => s !== stage),
                              },
                            }));
                            notify('Preview checklist updated.');
                          }}
                        />
                        {stage}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
        </div>
      </section>
    </>
  );
}

export function AdminView({ section }: { section: AdminSection }) {
  const views: Record<AdminSection, ReactNode> = {
    overview: <Overview />,
    orders: <Orders />,
    production: <Production />,
    catalog: <Catalog />,
    designs: <StudioDesigns />,
    users: <UserDirectory />,
    pricing: <Pricing />,
    exports: <Exports />,
    customers: <Customers />,
    settings: <Settings />,
  };
  return (
    <div className="admin-view">
      {views[section]}
      <div className="preview-footnote">
        <AdminIcon name="file" size={15} />{' '}
        {section === 'catalog' || section === 'users' || section === 'designs'
          ? 'Changes are saved to the API database.'
          : 'Preview data is stored in this browser. Changes do not affect production records.'}
        <span className="sr-only">{sections.find((item) => item.id === section)?.label}</span>
      </div>
    </div>
  );
}
