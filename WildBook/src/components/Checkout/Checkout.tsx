import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { API_URL } from '../../config';
import CheckoutSuccess from './CheckoutSuccess';
import './Checkout.css';

export default function Checkout() {
  const { items, totalPrice, clearCart } = useCart();
  const { isAuthenticated, user, openAuth, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [shipping, setShipping] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: ''
  });
  const [loading, setLoading] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [shippingFee, setShippingFee] = useState<number | null>(null);
  const [shippingMsg, setShippingMsg] = useState('');
  const [serviceable, setServiceable] = useState<boolean | null>(null);
  // Set after a verified payment -> shows the Thank You screen in place of the form.
  const [success, setSuccess] = useState<{ orderNumber: string; total: number; itemLabel: string } | null>(null);

  useEffect(() => {
    if (items.length === 0) {
      navigate('/');
    }
  }, [items, navigate]);

  // Require login to checkout — open the auth modal if not logged in.
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      openAuth();
    }
  }, [authLoading, isAuthenticated, openAuth]);

  // Prefill shipping from the logged-in profile (without overwriting edits).
  useEffect(() => {
    if (user) {
      setShipping(prev => ({
        ...prev,
        name: prev.name || user.full_name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  // Fetch the live delivery fee when a valid 6-digit PIN is entered.
  useEffect(() => {
    const pin = shipping.pincode.trim();
    if (!/^\d{6}$/.test(pin)) {
      setShippingFee(null);
      setShippingMsg('');
      setServiceable(null);
      return;
    }
    let cancelled = false;
    setShippingMsg('Checking delivery…');
    fetch(`${API_URL}/api/shipping/serviceability?pincode=${pin}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.serviceable === false) {
          setServiceable(false);
          setShippingFee(null);
          setShippingMsg(d.message || 'Delivery is not available to this PIN code yet.');
        } else {
          setServiceable(true);
          setShippingFee(typeof d.shipping_fee === 'number' ? d.shipping_fee : null);
          setShippingMsg(d.message || '');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServiceable(null);
          setShippingFee(null);
          setShippingMsg('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shipping.pincode]);

  // Accepts a 10-digit Indian mobile (starting 6–9), optionally prefixed with +91 / 91.
  const isValidPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    return /^[6-9]\d{9}$/.test(local);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setShipping({ ...shipping, [name]: value });
    if (name === 'phone') {
      setPhoneError(value && !isValidPhone(value) ? 'Enter a valid 10-digit mobile number.' : '');
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValidPhone(shipping.phone)) {
      setPhoneError('Enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);

    const res = await loadRazorpayScript();
    if (!res) {
      alert("Razorpay SDK failed to load. Are you online?");
      setLoading(false);
      return;
    }

    try {
      // 1. Ask Backend to create Razorpay Order.
      // Send the user token so the order links to the logged-in account.
      const token = localStorage.getItem('user_token');
      const orderResponse = await fetch(`${API_URL}/api/checkout/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          items,
          shipping,
          total_price: totalPrice
        })
      });
      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        throw new Error(orderData.detail || "Error creating order");
      }

      // 2. Open Razorpay Checkout modal
      const options = {
        key: orderData.key_id, // public key id provided by the backend create-order response
        amount: orderData.amount,
        currency: orderData.currency,
        name: "TentNo9",
        description: "Wildlife Photography Book",
        order_id: orderData.order_id,
        handler: async function (response: any) {
          // 3. Verify Payment
          try {
            const verifyRes = await fetch(`${API_URL}/api/checkout/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                items,
                shipping,
                total_price: totalPrice
              })
            });
            const verifyData = await verifyRes.json();
            
            if (verifyRes.ok) {
              // Capture order details before clearing the cart, then show Thank You.
              const itemLabel = items.map((it) => `${it.title} × ${it.quantity}`).join(' · ');
              setSuccess({
                orderNumber: orderData.order_number,
                total: orderData.amount / 100,
                itemLabel,
              });
              clearCart();
              window.scrollTo(0, 0);
            } else {
              alert("Payment verification failed: " + verifyData.detail);
            }
          } catch (err) {
            console.error(err);
            alert("Error verifying payment");
          }
        },
        prefill: {
          name: shipping.name,
          email: shipping.email,
          contact: shipping.phone
        },
        theme: {
          color: "#c8a951"
        }
      };

      const rzp1 = new (window as any).Razorpay(options);
      rzp1.open();

    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const computedTotal = totalPrice + (shippingFee ?? 0);

  // After a verified payment, show the Thank You screen (cart is now empty).
  if (success) {
    return (
      <CheckoutSuccess
        orderNumber={success.orderNumber}
        total={success.total}
        itemLabel={success.itemLabel}
        onTrack={() => navigate('/account')}
        onHome={() => navigate('/')}
      />
    );
  }

  if (items.length === 0) return null;

  // Auth gate: don't show the checkout form until the user is logged in.
  if (!isAuthenticated) {
    return (
      <div className="checkout-page container section fade-in visible">
        <div className="checkout-auth-gate">
          <h2>Please log in to continue</h2>
          <p>You need an account to complete your purchase. It only takes a moment.</p>
          <button className="btn btn-primary" onClick={() => openAuth()}>Login / Sign Up</button>
          <button className="btn-ghost" onClick={() => navigate('/')}>‹ Back to Home</button>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page container section fade-in visible">
      <div className="checkout-content">
        <div className="checkout-form-container">
          <button className="btn-ghost" onClick={() => navigate('/')}>
             ‹ Back to Home
          </button>
          <h2>Shipping Address</h2>
          <form className="checkout-form" onSubmit={handlePayment}>
            <div className="form-group">
              <label>Full Name</label>
              <input type="text" name="name" value={shipping.name} onChange={handleInputChange} required />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Email</label>
                <input type="email" name="email" value={shipping.email} onChange={handleInputChange} required />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel" name="phone" value={shipping.phone} onChange={handleInputChange}
                  required inputMode="numeric" maxLength={15}
                  aria-invalid={!!phoneError}
                />
                {phoneError && (
                  <span style={{ color: '#ef5350', fontSize: '0.78rem', marginTop: '0.3rem' }}>
                    {phoneError}
                  </span>
                )}
              </div>
            </div>
            <div className="form-group">
              <label>Address</label>
              <input type="text" name="address" value={shipping.address} onChange={handleInputChange} required />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>City</label>
                <input type="text" name="city" value={shipping.city} onChange={handleInputChange} required />
              </div>
              <div className="form-group">
                <label>State</label>
                <input type="text" name="state" value={shipping.state} onChange={handleInputChange} required />
              </div>
            </div>
            <div className="form-group">
              <label>PIN Code</label>
              <input type="text" name="pincode" value={shipping.pincode} onChange={handleInputChange} required />
            </div>
            
            <button type="submit" className="btn btn-primary cta-btn" disabled={loading || serviceable === false}>
              {loading ? "Processing..." : `Pay ₹${computedTotal.toLocaleString()}`}
            </button>
          </form>
        </div>

        <div className="checkout-summary">
          <h2>Order Summary</h2>
          <div className="summary-items">
            {items.map(item => (
              <div key={item.id} className="summary-item">
                <img src={item.image} alt={item.title} />
                <div className="summary-details">
                  <h4>{item.title}</h4>
                  <p>Qty: {item.quantity}</p>
                  <p className="summary-price">₹{(item.price * item.quantity).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="summary-line">
            <span>Subtotal</span>
            <span>₹{totalPrice.toLocaleString()}</span>
          </div>
          <div className="summary-line">
            <span>Shipping</span>
            <span>
              {shippingFee !== null
                ? `₹${shippingFee.toLocaleString()}`
                : serviceable === false
                ? '—'
                : /^\d{6}$/.test(shipping.pincode)
                ? 'Checking…'
                : 'Enter PIN code'}
            </span>
          </div>
          {serviceable === false && shippingMsg && (
            <p className="summary-note">{shippingMsg}</p>
          )}
          <div className="summary-total">
            <h3>Total</h3>
            <h3>₹{computedTotal.toLocaleString()}</h3>
          </div>
        </div>
      </div>
    </div>
  );
}
