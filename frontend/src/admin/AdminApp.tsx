/**
 * The shop's order page (/admin): login first (when the server has a staff
 * password), then the list of orders on the left and the selected order on
 * the right.
 */
import { getProduct } from '../../../shared/products.ts';
import { useCallback, useEffect, useState } from 'react';
import type { SessionInfo } from '../../../shared/api.ts';
import { ORDER_STATUSES, type OrderStatus, type OrderSummary } from '../../../shared/orders.ts';
import { ApiFetchError, getSession, listOrders, logout } from '../api';
import { LoginScreen } from './LoginScreen';
import { OrderDetail } from './OrderDetail';
import { formatDate, STATUS_LABEL } from './format';

type Filter = OrderStatus | 'all';
const FILTERS: Filter[] = ['all', ...ORDER_STATUSES];

export function AdminApp() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [error, setError] = useState('');

  const check = useCallback(() => {
    getSession()
      .then(setSession)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);
  useEffect(check, [check]);

  if (error) return <p className="form-error pad">{error}</p>;
  if (!session) return <p className="muted pad">Loading…</p>;
  if (!session.staff) {
    return session.loginRequired ? (
      <LoginScreen onLoggedIn={check} />
    ) : (
      <p className="muted pad">The admin page is only available on the shop computer.</p>
    );
  }
  return (
    <OrdersScreen
      canLogOut={session.loginRequired}
      onLoggedOut={() => setSession({ ...session, staff: false })}
    />
  );
}

function OrdersScreen({ canLogOut, onLoggedOut }: { canLogOut: boolean; onLoggedOut(): void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setOrders((await listOrders(filter, q)).orders);
      setError('');
    } catch (err) {
      if (err instanceof ApiFetchError && err.status === 401) return onLoggedOut(); // session expired
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [filter, q, onLoggedOut]);

  async function handleLogout() {
    await logout().catch(() => undefined);
    onLoggedOut();
  }

  // Load now, and check for new orders every 15 seconds.
  useEffect(() => {
    const t = setTimeout(refresh, 250); // small delay so typing in search doesn't fire a request per key
    const poll = setInterval(refresh, 15_000);
    return () => {
      clearTimeout(t);
      clearInterval(poll);
    };
  }, [refresh]);

  return (
    <div className="app admin">
      <header className="topbar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={22} height={22} />
          Tumbler Studio · Orders
        </div>
        {canLogOut ? (
          <button className="secondary-btn" onClick={handleLogout}>
            Log out
          </button>
        ) : (
          <span className="badge badge-warn">No password set: this computer only</span>
        )}
      </header>

      <main className="admin-main">
        <section className="order-list">
          <div className="order-list-head">
            <input className="search" placeholder="Search code, name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="filter-row">
              {FILTERS.map((f) => (
                <button key={f} className={`filter ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
                  {f === 'all' ? 'All' : STATUS_LABEL[f]}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="form-error pad">{error}</p>}
          {!error && orders.length === 0 && <p className="muted pad">No orders yet.</p>}
          <ul>
            {orders.map((o) => (
              <li key={o.id}>
                <button className={`order-row ${selected === o.id ? 'active' : ''}`} onClick={() => setSelected(o.id)}>
                  <span className="order-row-top">
                    <strong>{o.code}</strong>
                    <span className={`status status-${o.status}`}>{STATUS_LABEL[o.status]}</span>
                  </span>
                  <span className="order-row-name">{o.customer.name}</span>
                  <span className="muted small">
                    {getProduct(o.product).name} · {o.title} · {formatDate(o.createdAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="order-detail-wrap">
          {selected ? (
            <OrderDetail key={selected} id={selected} onChanged={refresh} />
          ) : (
            <p className="muted pad">Select an order to see the design and print it.</p>
          )}
        </section>
      </main>
    </div>
  );
}
