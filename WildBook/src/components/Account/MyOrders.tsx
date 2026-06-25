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
interface Order {
  order_number: string;
  status: string;
  total_amount: number;
  created_at: string;
  items: OrderItem[];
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
            <p>Please log in to view your orders.</p>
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
            {orders.map((o) => (
              <div className="myorders-card" key={o.order_number}>
                <div className="myorders-card-top">
                  <div>
                    <span className="myorders-order-no">{o.order_number}</span>
                    <span className="myorders-date">{formatDate(o.created_at)}</span>
                  </div>
                  <span className={`myorders-badge status-${o.status.toLowerCase()}`}>{o.status}</span>
                </div>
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
