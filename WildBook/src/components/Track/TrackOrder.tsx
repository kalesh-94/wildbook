import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL } from '../../config';
import './TrackOrder.css';

interface TrackItem { title: string; quantity: number }
interface TrackEvent { status: string; note: string | null; created_at: string }
interface TrackedOrder {
  order_number: string;
  customer_name: string;
  created_at: string;
  status: string;
  live_status: string | null;
  expected_delivery: string | null;
  awb_code: string | null;
  courier_name: string | null;
  tracking_url: string | null;
  total_amount: number;
  items: TrackItem[];
  history: TrackEvent[];
}

const STEPS = ['Confirmed', 'Shipped', 'Out for Delivery', 'Delivered'];

// Work out where the parcel is (step 0-3), a display label, and a colour tone.
function statusInfo(o: TrackedOrder): { label: string; step: number; tone: string; cancelled: boolean } {
  const live = (o.live_status || '').toLowerCase();
  const our = (o.status || '').toLowerCase();

  if (live.includes('cancel') || live.includes('rto') || our === 'cancelled') {
    return { label: 'Cancelled', step: 0, tone: 'red', cancelled: true };
  }
  if (live.includes('deliver') || our === 'delivered') {
    return { label: o.live_status || 'Delivered', step: 3, tone: 'green', cancelled: false };
  }
  if (live.includes('out for delivery')) {
    return { label: o.live_status || 'Out for Delivery', step: 2, tone: 'gold', cancelled: false };
  }
  if (live.includes('transit') || live.includes('dispatch') || live.includes('picked') || live.includes('ship') || our === 'shipped') {
    return { label: o.live_status || 'Shipped', step: 1, tone: 'gold', cancelled: false };
  }
  if (our === 'packed') return { label: 'Preparing to Ship', step: 0, tone: 'neutral', cancelled: false };
  if (our === 'confirmed') return { label: 'Order Confirmed', step: 0, tone: 'neutral', cancelled: false };
  return { label: 'Order Placed', step: 0, tone: 'neutral', cancelled: false };
}

function formatDate(v: string | null): string {
  if (!v) return '';
  const d = new Date(v.replace(' ', 'T'));
  if (isNaN(d.getTime())) return v;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function TrackOrder() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<TrackedOrder[] | null>(null);

  const track = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length !== 10) {
      setError('Please enter your 10-digit mobile number.');
      return;
    }
    setError('');
    setLoading(true);
    setOrders(null);
    try {
      const res = await fetch(`${API_URL}/api/orders/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json().catch(() => []);
      if (!res.ok) {
        setError((data && data.detail) || 'Could not fetch your orders. Please try again.');
        return;
      }
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      setError('Could not reach the server. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="track-page">
      <div className="track-inner container">
        <button className="btn-ghost track-back" onClick={() => navigate('/')}>‹ Back to Home</button>
        <span className="section-label">Track Your Order</span>
        <h1 className="track-title">Where is my <em>order?</em></h1>
        <p className="track-sub">Enter the mobile number you used at checkout to see your order status.</p>

        <form className="track-form" onSubmit={track}>
          <input
            type="tel"
            inputMode="numeric"
            placeholder="10-digit mobile number"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            className="track-input"
          />
          <button type="submit" className="btn btn-primary track-btn" disabled={loading}>
            {loading ? 'Tracking…' : 'Track Order'}
          </button>
        </form>
        {error && <p className="track-error">{error}</p>}

        {orders !== null && orders.length === 0 && !error && (
          <div className="track-empty">
            <p>No orders found for this number.</p>
            <p className="track-empty-hint">Make sure you entered the same number used at checkout.</p>
          </div>
        )}

        {orders && orders.length > 0 && (
          <div className="track-results">
            <p className="track-count">{orders.length} order{orders.length > 1 ? 's' : ''} found</p>
            {orders.map((o) => {
              const s = statusInfo(o);
              const delivered = s.step === 3;
              return (
                <div className="track-card" key={o.order_number}>
                  <div className="track-card-head">
                    <div>
                      <span className="track-order-no">{o.order_number}</span>
                      <span className="track-order-date">Ordered {formatDate(o.created_at)}</span>
                    </div>
                    <span className={`track-badge track-badge--${s.tone}`}>{s.label}</span>
                  </div>

                  <div className="track-fields">
                    <div className="track-field">
                      <span className="track-field-label">Name</span>
                      <span className="track-field-value">{o.customer_name}</span>
                    </div>
                    <div className="track-field">
                      <span className="track-field-label">Order No. / Tracking ID</span>
                      <span className="track-field-value track-mono">{o.awb_code || o.order_number}</span>
                    </div>
                    <div className="track-field">
                      <span className="track-field-label">Expected Delivery</span>
                      <span className="track-field-value">
                        {delivered ? 'Delivered' : (formatDate(o.expected_delivery) || 'Updated once shipped')}
                      </span>
                    </div>
                  </div>

                  {s.cancelled ? (
                    <div className="track-cancelled">This order was cancelled.</div>
                  ) : (
                    <div className="track-progress">
                      {STEPS.map((label, i) => (
                        <div className={`track-step ${i <= s.step ? 'track-step--done' : ''} track-step--${s.tone}`} key={label}>
                          {i < STEPS.length - 1 && <span className={`track-line ${i < s.step ? 'track-line--done' : ''}`} />}
                          <span className="track-dot" />
                          <span className="track-step-label">{label}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {o.tracking_url && o.awb_code && !s.cancelled && (
                    <a href={o.tracking_url} target="_blank" rel="noreferrer" className="btn btn-primary track-live-btn">
                      Track parcel live →
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
