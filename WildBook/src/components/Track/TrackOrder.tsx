import { useState } from 'react';
import { API_URL } from '../../config';
import './TrackOrder.css';

type TrackData = {
  order_number: string;
  status: string;
  total_amount: number;
  created_at: string;
  history: { status: string; note?: string | null; created_at: string }[];
  awb_code?: string | null;
  courier_name?: string | null;
  tracking_url?: string | null;
};

export default function TrackOrder() {
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TrackData | null>(null);

  const track = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setData(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/api/orders/track?order_number=${encodeURIComponent(orderNumber.trim())}&email=${encodeURIComponent(email.trim())}`
      );
      if (res.ok) {
        setData(await res.json());
      } else if (res.status === 404) {
        setError('No order found with that order number and email. Please double-check both.');
      } else {
        setError('Could not fetch tracking right now. Please try again.');
      }
    } catch {
      setError('Could not reach the server. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="track-page">
      <div className="track-card">
        <a href="/" className="track-back">← Back to TentNo9</a>
        <h1 className="track-title">Track Your <em>Order</em></h1>
        <p className="track-sub">Enter your order number and the email you used at checkout.</p>

        <form className="track-form" onSubmit={track}>
          <input
            placeholder="Order number (e.g. EOW-20260824-XXXXXX)"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            required
          />
          <input
            type="email"
            placeholder="Email used at checkout"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Tracking…' : 'Track Order'}
          </button>
        </form>

        {error && <p className="track-error">{error}</p>}

        {data && (
          <div className="track-result">
            <div className="track-row"><span>Order</span><strong>{data.order_number}</strong></div>
            <div className="track-row">
              <span>Status</span>
              <span className={`track-badge track-${data.status.toLowerCase()}`}>{data.status}</span>
            </div>

            {data.awb_code ? (
              <div className="track-awb">
                <div className="track-row"><span>Tracking ID</span><strong>{data.awb_code}</strong></div>
                {data.courier_name && <div className="track-row"><span>Courier</span><span>{data.courier_name}</span></div>}
                {data.tracking_url && (
                  <a href={data.tracking_url} target="_blank" rel="noreferrer" className="btn btn-primary track-live">
                    Track parcel live →
                  </a>
                )}
              </div>
            ) : (
              <p className="track-hint">Your tracking number will appear here once the order ships.</p>
            )}

            <div className="track-timeline">
              <h3>Timeline</h3>
              {data.history.map((h, i) => (
                <div className="track-event" key={i}>
                  <span className="track-dot" />
                  <div>
                    <strong>{h.status}</strong>
                    {h.note && <div className="track-note">{h.note}</div>}
                    <div className="track-time">{new Date(h.created_at).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
