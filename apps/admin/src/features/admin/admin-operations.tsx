'use client';

import { useState, type FormEvent } from 'react';
import { AdminIcon } from './admin-icons';
import { Heading } from './admin-ui';
import { exportOrders } from './admin-export';
import { useAdmin } from './admin-workspace';
import { usd } from './admin-data';

export function Pricing() {
  const { data, setData, notify } = useAdmin();
  const [tab, setTab] = useState('FX rates');
  const [error, setError] = useState('');
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const positive = (key: string, allowZero = false) => {
      const value = Number(form.get(key));
      if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0))
        throw new Error('Enter valid numeric values.');
      return value;
    };
    try {
      if (tab === 'FX rates') {
        const fx = { USD: 1, GBP: positive('GBP'), EUR: positive('EUR'), PKR: positive('PKR') };
        setData((old) => ({ ...old, fx }));
      } else if (tab === 'Add-ons') {
        const addons = data.addons.map((item, i) => ({
          ...item,
          price: positive(String(i), true),
        }));
        setData((old) => ({ ...old, addons }));
      } else {
        const discounts = data.discounts.map((item, i) => {
          const minimum = positive(`min${i}`),
            percent = positive(`pct${i}`, true);
          if (!Number.isInteger(minimum) || percent > 100)
            throw new Error('Use whole quantities and percentages up to 100.');
          return { ...item, minimum, percent };
        });
        setData((old) => ({ ...old, discounts, discountsEnabled: form.get('enabled') === 'on' }));
      }
      setError('');
      notify('Preview pricing saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid values.');
    }
  }
  return (
    <>
      <Heading
        title="Pricing & FX"
        description="Manage manual exchange rates, add-ons and volume discounts."
      />
      <section className="admin-card">
        <div className="admin-tabs">
          {['FX rates', 'Add-ons', 'Bulk discounts'].map((item) => (
            <button
              key={item}
              className={tab === item ? 'active' : ''}
              onClick={() => {
                setTab(item);
                setError('');
              }}
            >
              {item}
            </button>
          ))}
        </div>
        <form className="tab-body admin-form" key={tab} onSubmit={save}>
          <h2>{tab}</h2>
          {tab === 'FX rates' && (
            <>
              <p>Units of each currency per 1 USD. Rates are entered manually.</p>
              <div className="admin-form-grid">
                {(['USD', 'GBP', 'EUR', 'PKR'] as const).map((code) => (
                  <label key={code}>
                    {code}
                    <input
                      name={code}
                      type="number"
                      min=".00000001"
                      step="any"
                      required
                      readOnly={code === 'USD'}
                      defaultValue={data.fx[code]}
                    />
                  </label>
                ))}
              </div>
            </>
          )}
          {tab === 'Add-ons' && (
            <>
              <p>Per-garment add-on prices in USD.</p>
              <div className="admin-form-grid">
                {data.addons.map((item, i) => (
                  <label key={item.name}>
                    {item.name}
                    <input
                      name={String(i)}
                      type="number"
                      min="0"
                      step=".01"
                      required
                      defaultValue={item.price}
                    />
                  </label>
                ))}
              </div>
            </>
          )}
          {tab === 'Bulk discounts' && (
            <>
              <p>Set quantity thresholds and discount percentages.</p>
              <label className="admin-check">
                <input type="checkbox" name="enabled" defaultChecked={data.discountsEnabled} />{' '}
                Enable global bulk discounts
              </label>
              {data.discounts.map((item, i) => (
                <div className="form-pair" key={i}>
                  <label>
                    Minimum units
                    <input
                      name={`min${i}`}
                      type="number"
                      min="1"
                      required
                      defaultValue={item.minimum}
                    />
                  </label>
                  <label>
                    Discount %
                    <input
                      name={`pct${i}`}
                      type="number"
                      min="0"
                      max="100"
                      step=".1"
                      required
                      defaultValue={item.percent}
                    />
                  </label>
                </div>
              ))}
            </>
          )}
          {error && <p className="admin-error">{error}</p>}
          <button className="admin-btn primary">Save changes</button>
        </form>
      </section>
    </>
  );
}
export function Exports() {
  const { data, setData, notify } = useAdmin();
  return (
    <>
      <Heading
        title="Exports"
        description="Review manufacturing export jobs and download order data."
      />
      <section className="admin-card">
        <div className="card-heading">
          <div>
            <h2>Order data</h2>
            <p>Download the current preview order list as UTF-8 CSV.</p>
          </div>
          <button className="admin-btn" onClick={() => exportOrders(data.orders)}>
            <AdminIcon name="exports" size={16} /> Export CSV
          </button>
        </div>
      </section>
      <section className="admin-card spaced-card">
        <div className="card-heading">
          <div>
            <h2>Export jobs</h2>
            <p>Preview job status and retry controls</p>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Job</th>
                <th>Order</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.exportJobs.map((job) => (
                <tr key={job.id}>
                  <td>{job.id}</td>
                  <td>{job.orderId}</td>
                  <td>
                    <span
                      className={`admin-status ${job.status === 'Failed' ? 'danger' : job.status === 'Ready' ? 'green' : 'amber'}`}
                    >
                      <i />
                      {job.status}
                    </span>
                  </td>
                  <td>
                    {job.status === 'Failed' ? (
                      <button
                        className="admin-btn small"
                        onClick={() => {
                          setData((old) => ({
                            ...old,
                            exportJobs: old.exportJobs.map((j) =>
                              j.id === job.id ? { ...j, status: 'Queued' } : j,
                            ),
                          }));
                          notify('Preview job marked as queued.');
                        }}
                      >
                        Retry
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
export function Customers() {
  const { data, openOrder } = useAdmin();
  const names = [...new Set(data.orders.map((o) => o.customer))];
  return (
    <>
      <Heading title="Customers" description="Review customer activity and associated orders." />
      <section className="admin-card">
        <div className="card-heading">
          <div>
            <h2>Customer directory</h2>
            <p>{names.length} preview customers</p>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Orders</th>
                <th>Order value</th>
                <th>Latest order</th>
              </tr>
            </thead>
            <tbody>
              {names.map((name) => {
                const orders = data.orders.filter((o) => o.customer === name);
                return (
                  <tr key={name}>
                    <td>
                      <strong>{name}</strong>
                    </td>
                    <td>{orders.length}</td>
                    <td>{usd(orders.reduce((n, o) => n + o.total, 0))}</td>
                    <td>
                      <button className="table-link" onClick={() => openOrder(orders[0].id)}>
                        {orders[0].id}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
export function Settings() {
  const { data, setData, notify } = useAdmin();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const days = Number(form.get('days'));
    if (!Number.isInteger(days) || days < 1 || days > 365) return;
    setData((old) => ({
      ...old,
      quoteDays: days,
      editorTools: form.get('editor') === 'on',
      exportsEnabled: form.get('exports') === 'on',
    }));
    notify('Preview settings saved.');
  }
  return (
    <>
      <Heading title="Settings" description="Configure quote defaults and workspace features." />
      <section className="admin-card">
        <form className="tab-body admin-form" onSubmit={save}>
          <h2>Workspace settings</h2>
          <label>
            Quote expiration window (days)
            <input
              name="days"
              type="number"
              min="1"
              max="365"
              required
              defaultValue={data.quoteDays}
            />
          </label>
          <h3>Feature flags</h3>
          <label className="admin-check">
            <input name="editor" type="checkbox" defaultChecked={data.editorTools} /> Editor tools
          </label>
          <label className="admin-check">
            <input name="exports" type="checkbox" defaultChecked={data.exportsEnabled} />{' '}
            Manufacturing exports
          </label>
          <button className="admin-btn primary">Save settings</button>
        </form>
      </section>
    </>
  );
}
