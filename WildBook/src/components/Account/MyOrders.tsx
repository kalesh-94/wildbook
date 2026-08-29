import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { API_URL } from '../../config';
import './MyOrders.css';

interface OrderItem {
  title: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}
interface OrderEvent {
  status: string;
  note?: string | null;
  created_at: string;
}
interface Tracking {
  awb_code?: string | null;
  courier_name?: string | null;
  tracking_url?: string | null;
}
interface Order {
  order_number: string;
  status: string;
  total_amount: number;
  created_at: string;
  items: OrderItem[];
  history: OrderEvent[];
  tracking?: Tracking | null;
}

// Amazon-style delivery stages (Cancelled handled separately).
const STAGES = ['Confirmed', 'Packed', 'Shipped', 'Delivered'];

function stageIndex(status: string): number {
  const s = status.toLowerCase();
  if (s === 'delivered') return 3;
  if (s === 'shipped') return 2;
  if (s === 'packed') return 1;
  if (s === 'confirmed') return 0;
  return -1; // pending / awaiting confirmation
}

export default function MyOrders() {
  const { isAuthenticated, loading: authLoading, user, openAuth, logout } = useAuth();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setLoading(false);
      openAuth(); // prompt login; page re-renders once authenticated
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem('user_token');
        const res = await fetch(`${API_URL}/api/auth/me/orders`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          if (!cancelled) openAuth();
          return;
        }
        if (!res.ok) throw new Error('Could not load your orders');
        const data = await res.json();
        if (!cancelled) setOrders(Array.isArray(data) ? data : []);
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Could not load your orders');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [authLoading, isAuthenticated, openAuth]);

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return iso;
    }
  };

  // Date a given stage was reached (from the order's own history).
  const dateForStage = (history: OrderEvent[], stage: string): string | null => {
    const ev = [...(history || [])].reverse().find((h) => h.status.toLowerCase() === stage.toLowerCase());
    return ev ? formatDate(ev.created_at) : null;
  };

  return (
    <div className="myorders-page">
      <div className="myorders-inner container">
        <div className="myorders-header">
          <div>
            <button className="btn-ghost" onClick={() => navigate('/')}>‹ Back to Home</button>
            <h2 className="myorders-title">My Orders</h2>
            {user && <p className="myorders-sub">{user.full_name || user.email}</p>}
          </div>
          {isAuthenticated && (
            <button className="btn btn-outline" onClick={() => { logout(); navigate('/'); }}>Logout</button>
          )}
        </div>

        {!isAuthenticated && !authLoading ? (
          <div className="myorders-empty">
            <p>Please log in to view and track your orders.</p>
            <button className="btn btn-primary" onClick={() => openAuth()}>Login / Sign Up</button>
          </div>
        ) : loading ? (
          <p className="myorders-empty">Loading your orders…</p>
        ) : error ? (
          <p className="myorders-empty myorders-error">{error}</p>
        ) : orders.length === 0 ? (
          <div className="myorders-empty">
            <p>You haven't placed any orders yet.</p>
            <button className="btn btn-primary" onClick={() => navigate('/')}>Browse the Book</button>
          </div>
        ) : (
          <div className="myorders-list">
            {orders.map((o) => {
              const idx = stageIndex(o.status);
              const cancelled = o.status.toLowerCase() === 'cancelled';
              return (
                <div className="myorders-card" key={o.order_number}>
                  <div className="myorders-card-top">
                    <div>
                      <span className="myorders-order-no">{o.order_number}</span>
                      <span className="myorders-date">Ordered {formatDate(o.created_at)}</span>
                    </div>
                    <span className={`myorders-badge status-${o.status.toLowerCase()}`}>{o.status}</span>
                  </div>

                  {/* Delivery timeline */}
                  {cancelled ? (
                    <div className="myorders-cancelled">This order was cancelled.</div>
                  ) : (
                    <div className="myorders-timeline">
                      {STAGES.map((stage, i) => {
                        const done = i <= idx;
                        const current = i === idx;
                        const lineActive = i < idx;
                        const d = dateForStage(o.history, stage);
                        return (
                          <div
                            className={`mo-step ${done ? 'mo-step--done' : ''} ${current ? 'mo-step--current' : ''}`}
                            key={stage}
                          >
                            {i < STAGES.length - 1 && (
                              <span className={`mo-line ${lineActive ? 'mo-line--active' : ''}`} />
                            )}
                            <span className="mo-dot" />
                            <span className="mo-step-label">{stage}</span>
                            {d && <span className="mo-step-date">{d}</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Live tracking */}
                  {o.tracking?.awb_code && !cancelled && (
                    <div className="myorders-tracking">
                      <div className="mo-track-info">
                        <span className="mo-track-label">Tracking ID</span>
                        <strong>{o.tracking.awb_code}</strong>
                        {o.tracking.courier_name && <span className="mo-track-courier">· {o.tracking.courier_name}</span>}
                      </div>
                      {o.tracking.tracking_url && (
                        <a href={o.tracking.tracking_url} target="_blank" rel="noreferrer" className="btn btn-primary mo-track-btn">
                          Track parcel live →
                        </a>
                      )}
                    </div>
                  )}

                  <div className="myorders-items">
                    {o.items.map((it, i) => (
                      <div className="myorders-item" key={i}>
                        <span>{it.title} × {it.quantity}</span>
                        <span>₹{it.line_total.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                  <div className="myorders-total">
                    <span>Total</span>
                    <span>₹{o.total_amount.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
