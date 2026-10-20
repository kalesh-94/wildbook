import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL } from '../../config';
import SortableReviewList, { type AdminReview, type ReviewEdit } from './SortableReviewList';
import './Admin.css';

type Tab = 'orders' | 'book' | 'reviews';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<Tab>('orders');
  const [orders, setOrders] = useState<any[]>([]);
  const [shippingId, setShippingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Book management state
  const [book, setBook] = useState<any | null>(null);
  const [bookForm, setBookForm] = useState({ price: '', original_price: '' });
  const [bookMsg, setBookMsg] = useState<string | null>(null);
  const [bookSaving, setBookSaving] = useState(false);

  // Reviews management state
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [newReview, setNewReview] = useState({ name: '', role: '', quote: '', rating: 5, avatar_url: '' });
  const [reviewSaving, setReviewSaving] = useState(false);
  // Display order on the website: rearranged locally, then saved in one go.
  const [orderDirty, setOrderDirty] = useState(false);
  const [orderSaving, setOrderSaving] = useState(false);

  const navigate = useNavigate();

  const getToken = () => localStorage.getItem('admin_token');

  // Centralised 401 handling: clear token and bounce to login.
  const handleUnauthorized = () => {
    localStorage.removeItem('admin_token');
    navigate('/admin');
  };

  useEffect(() => {
    const token = getToken();
    if (!token) {
      navigate('/admin');
      return;
    }
    fetchOrders(token);
    fetchBook(token);
    fetchReviews(token);
  }, [navigate]);

  // ---------------- Orders (unchanged behaviour) ----------------
  const fetchOrders = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err) {
      console.error(err);
    }
  };

  const updateStatus = async (orderId: string, status: string) => {
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) fetchOrders(token!);
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  // Create / retry the Shiprocket shipment for an order (gets the tracking ID).
  const shipOrder = async (orderId: string) => {
    const token = getToken();
    setShippingId(orderId);
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}/ship`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      alert(res.ok ? (data.message || 'Shipment requested.') : (data.detail || 'Failed to create shipment.'));
      if (res.ok) fetchOrders(token!);
    } catch (err) {
      console.error('Failed to ship order', err);
      alert('Could not reach the server.');
    } finally {
      setShippingId(null);
    }
  };

  // Cancel a pre-ship order: server refunds the customer, cancels the Shiprocket
  // shipment and restores stock. Only offered for Pending/Confirmed/Packed orders.
  const cancelOrder = async (orderId: string) => {
    if (!window.confirm('Cancel this order? The customer will be refunded.')) return;
    const token = getToken();
    setCancellingId(orderId);
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      alert(res.ok ? (data.message || 'Order cancelled.') : (data.detail || 'Could not cancel this order.'));
      if (res.ok) fetchOrders(token!);
    } catch (err) {
      console.error('Failed to cancel order', err);
      alert('Could not reach the server.');
    } finally {
      setCancellingId(null);
    }
  };

  // Invoice endpoint requires a Bearer token, so we fetch the PDF as a blob
  // (a plain <a href> can't send the auth header) and trigger a download.
  const downloadInvoice = async (orderId: string, orderNumber: string) => {
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) {
        alert('Could not download invoice.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${orderNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download invoice', err);
      alert('Could not download invoice.');
    }
  };

  // ---------------- Book management ----------------
  const fetchBook = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/book`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return;
      const data = await res.json();
      setBook(data);
      setBookForm({
        price: String(data.price ?? ''),
        original_price: String(data.original_price ?? ''),
      });
    } catch (err) {
      console.error(err);
    }
  };

  const saveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book) return;
    setBookSaving(true);
    setBookMsg(null);
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/book/${book.id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          price: Number(bookForm.price),
          original_price: bookForm.original_price === '' ? null : Number(bookForm.original_price),
        }),
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) {
        const updated = await res.json();
        setBook(updated);
        setBookMsg('Saved successfully.');
      } else {
        const err = await res.json().catch(() => ({}));
        setBookMsg(err.detail || 'Failed to save.');
      }
    } catch {
      setBookMsg('Failed to connect to backend.');
    } finally {
      setBookSaving(false);
    }
  };

  const priceNum = Number(bookForm.price) || 0;
  const mrpNum = Number(bookForm.original_price) || 0;
  const discountPct = mrpNum > 0 && priceNum > 0 && mrpNum > priceNum
    ? Math.round((1 - priceNum / mrpNum) * 100)
    : 0;

  // ---------------- Reviews (testimonials) ----------------
  const fetchReviews = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/testimonials`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return;
      setReviews(await res.json());
      setOrderDirty(false);
    } catch (err) {
      console.error(err);
    }
  };

  const reorderReviews = (next: AdminReview[]) => {
    setReviews(next);
    setOrderDirty(true);
  };

  const saveReviewOrder = async () => {
    setOrderSaving(true);
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/testimonials/reorder`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: reviews.map(r => r.id) }),
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) {
        // Server returns the saved order (incl. any review posted meanwhile).
        setReviews(await res.json());
        setOrderDirty(false);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to save the order.');
      }
    } catch {
      alert('Failed to connect to backend.');
    } finally {
      setOrderSaving(false);
    }
  };

  const cancelReviewOrder = () => fetchReviews(getToken()!);

  // Save an inline edit. Updates just that review locally, so an unsaved
  // order change isn't lost. Resolves to an error message, or null on success.
  const updateReview = async (id: number, edit: ReviewEdit): Promise<string | null> => {
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/testimonials/${id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(edit),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return 'Your session expired. Please log in again.';
      }
      if (res.status === 404) return 'This review no longer exists (it may have been removed).';
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const first = Array.isArray(err.errors) ? err.errors[0]?.msg : null;
        return first ? String(first).replace(/^Value error, /, '') : err.detail || 'Could not save the review.';
      }
      const saved: AdminReview = await res.json();
      setReviews(prev => prev.map(r => (r.id === id ? { ...r, ...saved } : r)));
      return null;
    } catch {
      return 'Could not reach the server. Please try again.';
    }
  };

  const addReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewSaving(true);
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/testimonials`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newReview.name,
          role: newReview.role || null,
          quote: newReview.quote,
          rating: Number(newReview.rating),
          avatar_url: newReview.avatar_url || null,
        }),
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) {
        setNewReview({ name: '', role: '', quote: '', rating: 5, avatar_url: '' });
        fetchReviews(token!);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to add review.');
      }
    } catch {
      alert('Failed to connect to backend.');
    } finally {
      setReviewSaving(false);
    }
  };

  const deleteReview = async (id: number) => {
    if (!confirm('Remove this review?')) return;
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/testimonials/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) fetchReviews(token!);
    } catch (err) {
      console.error('Failed to delete review', err);
    }
  };

  // Export all orders as CSV. The endpoint requires a Bearer token, so we fetch
  // it as a blob (a plain <a href> can't send the auth header) and download it.
  const exportCsv = async () => {
    const token = getToken();
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/export/csv`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) {
        alert('Could not export orders.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export orders', err);
      alert('Could not export orders.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    navigate('/admin');
  };

  return (
    <div className="admin-dashboard container">
      <div className="admin-header">
        <h2>Admin Dashboard</h2>
        <button onClick={handleLogout} className="btn btn-outline">Logout</button>
      </div>

      <div className="admin-tabs">
        <button className={`admin-tab ${activeTab === 'orders' ? 'admin-tab--active' : ''}`} onClick={() => setActiveTab('orders')}>Orders</button>
        <button className={`admin-tab ${activeTab === 'book' ? 'admin-tab--active' : ''}`} onClick={() => setActiveTab('book')}>Book &amp; Pricing</button>
        <button className={`admin-tab ${activeTab === 'reviews' ? 'admin-tab--active' : ''}`} onClick={() => setActiveTab('reviews')}>Reviews</button>
      </div>

      {/* ---------------- Orders ---------------- */}
      {activeTab === 'orders' && (
        <>
        <div className="admin-toolbar">
          <button className="btn btn-outline" onClick={exportCsv}>⬇ Export CSV</button>
        </div>
        <div className="orders-table-wrapper">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total (₹)</th>
                <th>Status</th>
                <th>Action</th>
                <th>Tracking</th>
                <th>Invoice</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center' }}>No orders found.</td></tr>
              ) : orders.map(order => (
                <tr key={order._id}>
                  <td className="admin-code">{order.razorpay_order_id}</td>
                  <td>
                    <strong>{order.shipping.name}</strong><br />
                    <small>{order.shipping.email}</small>
                  </td>
                  <td>{order.items.reduce((acc: number, item: any) => acc + item.quantity, 0)} books</td>
                  <td>{order.total_price.toLocaleString()}</td>
                  <td>
                    <span className={`status-badge status-${order.status.toLowerCase()}`}>{order.status}</span>
                  </td>
                  <td>
                    <select
                      value={order.status}
                      onChange={(e) => updateStatus(order._id, e.target.value)}
                      className="status-select"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                    {['pending', 'confirmed', 'packed'].includes(order.status.toLowerCase()) && (
                      <button
                        className="btn-link-danger"
                        onClick={() => cancelOrder(order._id)}
                        disabled={cancellingId === order._id}
                      >
                        {cancellingId === order._id ? 'Cancelling…' : 'Cancel & refund'}
                      </button>
                    )}
                  </td>
                  <td>
                    {order.tracking?.awb_code ? (
                      <>
                        <a
                          href={order.tracking.tracking_url || '#'}
                          target="_blank"
                          rel="noreferrer"
                          className="admin-code"
                        >
                          {order.tracking.awb_code}
                        </a>
                        {order.tracking.courier_name && (<><br /><small>{order.tracking.courier_name}</small></>)}
                      </>
                    ) : (
                      <button
                        className="btn-link-gold"
                        onClick={() => shipOrder(order._id)}
                        disabled={shippingId === order._id}
                      >
                        {shippingId === order._id ? 'Shipping…' : 'Ship'}
                      </button>
                    )}
                  </td>
                  <td>
                    <button className="btn-link-gold" onClick={() => downloadInvoice(order._id, order.order_number)}>
                      Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      {/* ---------------- Book & Pricing ---------------- */}
      {activeTab === 'book' && (
        <div className="admin-panel">
          {!book ? (
            <p>Loading book…</p>
          ) : (
            <form className="admin-card-form" onSubmit={saveBook}>
              <h3>{book.title}</h3>
              {bookMsg && <div className="admin-inline-msg">{bookMsg}</div>}
              <div className="form-grid">
                <div className="form-group">
                  <label>Selling Price (₹)</label>
                  <input
                    type="number" min={0} required
                    value={bookForm.price}
                    onChange={(e) => setBookForm({ ...bookForm, price: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Original Price / MRP (₹)</label>
                  <input
                    type="number" min={0}
                    value={bookForm.original_price}
                    onChange={(e) => setBookForm({ ...bookForm, original_price: e.target.value })}
                  />
                </div>
              </div>
              <p className="admin-hint">
                Discount shown on the site: <strong>{discountPct}% OFF</strong>
                {discountPct === 0 && ' (set an Original Price higher than the Selling Price to show a discount)'}
              </p>
              <button type="submit" className="btn btn-primary" disabled={bookSaving}>
                {bookSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* ---------------- Reviews ---------------- */}
      {activeTab === 'reviews' && (
        <div className="admin-panel">
          <form className="admin-card-form" onSubmit={addReview}>
            <h3>Add a Review</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Name</label>
                <input type="text" required value={newReview.name}
                  onChange={(e) => setNewReview({ ...newReview, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Role / Title</label>
                <input type="text" value={newReview.role}
                  onChange={(e) => setNewReview({ ...newReview, role: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Quote</label>
              <textarea rows={3} required value={newReview.quote}
                onChange={(e) => setNewReview({ ...newReview, quote: e.target.value })} />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Rating (1–5)</label>
                <input type="number" min={1} max={5} value={newReview.rating}
                  onChange={(e) => setNewReview({ ...newReview, rating: Number(e.target.value) })} />
              </div>
              <div className="form-group">
                <label>Avatar URL (optional)</label>
                <input type="text" value={newReview.avatar_url}
                  onChange={(e) => setNewReview({ ...newReview, avatar_url: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={reviewSaving || orderDirty}
              title={orderDirty ? 'Save or cancel the new order first' : undefined}>
              {reviewSaving ? 'Adding…' : 'Add Review'}
            </button>
          </form>

          {reviews.length > 1 && (
            <p className="admin-order-hint">
              Reviews appear on the website in this order. <strong>Drag a review</strong> up or down
              (on a phone: press and hold, then drag) or use the arrows, then click <strong>Save Order</strong>.
            </p>
          )}

          {orderDirty && (
            <div className="admin-order-bar" role="status">
              <span>Order changed — not saved yet.</span>
              <div className="admin-order-bar__actions">
                <button type="button" className="btn btn-primary" onClick={saveReviewOrder} disabled={orderSaving}>
                  {orderSaving ? 'Saving…' : 'Save Order'}
                </button>
                <button type="button" className="btn-link-gold" onClick={cancelReviewOrder} disabled={orderSaving}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          <SortableReviewList
            reviews={reviews}
            disabled={orderSaving}
            removeDisabled={orderDirty}
            onChange={reorderReviews}
            onRemove={deleteReview}
            onSave={updateReview}
          />
        </div>
      )}
    </div>
  );
}
