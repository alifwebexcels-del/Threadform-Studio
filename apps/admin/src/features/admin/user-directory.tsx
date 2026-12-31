'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminRequest } from './admin-api';
import { AdminIcon } from './admin-icons';
import { Heading } from './admin-ui';

const currencies = ['USD', 'GBP', 'EUR', 'PKR'] as const;
type Currency = (typeof currencies)[number];
type UserRecord = {
  id: string;
  displayName: string;
  email: string;
  contactEmail: string | null;
  phone: string | null;
  company: string | null;
  currency: Currency;
  archivedAt: string | null;
  createdAt: string;
};
type ProfileFields = Pick<
  UserRecord,
  'displayName' | 'contactEmail' | 'phone' | 'company' | 'currency'
>;
const endpoint = '/api/user-directory';

function ProfileEditor({
  user,
  close,
  saved,
}: {
  user: UserRecord;
  close: () => void;
  saved: (user: UserRecord) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const optional = (key: string) => String(form.get(key) ?? '').trim() || null;
    const fields: ProfileFields = {
      displayName: String(form.get('displayName') ?? '').trim(),
      contactEmail: optional('contactEmail'),
      phone: optional('phone'),
      company: optional('company'),
      currency: form.get('currency') as Currency,
    };
    setBusy(true);
    setError('');
    try {
      saved(await adminRequest<UserRecord>(`${endpoint}/${user.id}`, 'PUT', fields));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card spaced-card">
      <div className="card-heading">
        <div>
          <h2>Edit profile</h2>
          <p>{user.email}</p>
        </div>
        <button type="button" className="admin-btn" disabled={busy} onClick={close}>
          Cancel
        </button>
      </div>
      <form className="tab-body admin-form" onSubmit={submit}>
        <div className="admin-form-grid">
          <label>
            Display name
            <input name="displayName" required maxLength={120} defaultValue={user.displayName} />
          </label>
          <label>
            Contact email
            <input
              name="contactEmail"
              type="email"
              maxLength={254}
              defaultValue={user.contactEmail ?? ''}
            />
          </label>
          <label>
            Phone
            <input name="phone" type="tel" maxLength={120} defaultValue={user.phone ?? ''} />
          </label>
          <label>
            Company
            <input name="company" maxLength={120} defaultValue={user.company ?? ''} />
          </label>
          <label>
            Preferred currency
            <select name="currency" defaultValue={user.currency}>
              {currencies.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
        <button className="admin-btn primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </section>
  );
}

export function UserDirectory() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'All' | 'Current' | 'Archived'>('Current');
  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const load = useCallback(() => {
    return adminRequest<UserRecord[]>(endpoint)
      .then(setUsers)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : 'Unable to load directory.'),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function replace(user: UserRecord) {
    setUsers((previous) => previous.map((item) => (item.id === user.id ? user : item)));
  }

  async function archive(user: UserRecord) {
    const archived = !user.archivedAt;
    if (!window.confirm(`${archived ? 'Archive' : 'Restore'} this directory record?`)) return;
    setPending(user.id);
    setError('');
    setNotice('');
    try {
      replace(
        await adminRequest<UserRecord>(`${endpoint}/${user.id}/archive`, 'PATCH', { archived }),
      );
      setNotice(archived ? 'Directory record archived.' : 'Directory record restored.');
      if (editing?.id === user.id) setEditing(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update directory record.');
    } finally {
      setPending(null);
    }
  }

  const search = query.trim().toLowerCase();
  const visible = users.filter((user) => {
    const matchesState = filter === 'All' || (filter === 'Archived') === Boolean(user.archivedAt);
    return (
      matchesState &&
      [user.displayName, user.email, user.company ?? ''].some((value) =>
        value.toLowerCase().includes(search),
      )
    );
  });

  return (
    <>
      <Heading
        title="User directory"
        description="Manage profile details and archive directory records."
      />
      {editing && (
        <ProfileEditor
          key={editing.id}
          user={editing}
          close={() => setEditing(null)}
          saved={(user) => {
            replace(user);
            setEditing(null);
            setNotice('Profile saved.');
          }}
        />
      )}
      <section className="admin-card spaced-card">
        <div className="admin-filters">
          <label className="admin-search">
            <AdminIcon name="search" size={17} />
            <input
              aria-label="Search user directory"
              placeholder="Search name, email or company"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <select
            aria-label="Directory record state"
            value={filter}
            onChange={(event) => setFilter(event.target.value as typeof filter)}
          >
            <option>Current</option>
            <option>Archived</option>
            <option>All</option>
          </select>
          <span className="filter-count">{visible.length} records</span>
        </div>
        {error && (
          <p className="catalog-feedback" role="alert">
            {error}{' '}
            <button
              className="admin-btn small"
              onClick={() => {
                setError('');
                setLoading(true);
                void load();
              }}
            >
              Reload
            </button>
          </p>
        )}
        {notice && (
          <p className="catalog-feedback" role="status">
            {notice}
          </p>
        )}
        {loading ? (
          <p className="admin-empty">Loading directory…</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Company</th>
                  <th>Currency</th>
                  <th>Record state</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.displayName}</strong>
                    </td>
                    <td>{user.email}</td>
                    <td>{user.company || '—'}</td>
                    <td>{user.currency}</td>
                    <td>
                      <span className={`admin-status ${user.archivedAt ? 'amber' : 'green'}`}>
                        <i />
                        {user.archivedAt ? 'Archived' : 'Current'}
                      </span>
                    </td>
                    <td>
                      <div className="inline-actions">
                        <button
                          className="admin-btn small"
                          onClick={() => {
                            setEditing(user);
                            setNotice('');
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="admin-btn small"
                          disabled={pending === user.id}
                          onClick={() => void archive(user)}
                        >
                          {user.archivedAt ? 'Restore' : 'Archive'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && <p className="admin-empty">No matching directory records.</p>}
          </div>
        )}
      </section>
      <p className="preview-footnote">
        Archiving affects directory records only. Account access is unchanged.
      </p>
    </>
  );
}
