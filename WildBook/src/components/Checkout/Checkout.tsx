import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { API_URL } from '../../config';
import CheckoutSuccess from './CheckoutSuccess';
import './Checkout.css';

export default function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  // Direct checkout: quantity comes from "Buy Now"; the book is fetched below.
  const quantity = Math.max(1, Number((location.state as { quantity?: number } | null)?.quantity) || 1);
  const [book, setBook] = useState<{ title: string; price: number } | null>(null);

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

  // Load the live product (server-authoritative price/title) for the summary.
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/book`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!cancelled) setBook({ title: d.title, price: d.price }); })
      .catch(() => { if (!cancelled) setBook({ title: 'TentNo9 — First Edition (Signed)', price: 0 }); });
    return () => { cancelled = true; };
  }, []);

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
      const orderResponse = await fetch(`${API_URL}/api/checkout/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: apiItems,
          shipping,
          total_price: computedTotal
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
                items: apiItems,
                shipping,
                total_price: computedTotal
              })
            });
            const verifyData = await verifyRes.json();
            
            if (verifyRes.ok) {
              setSuccess({
                orderNumber: orderData.order_number,
                total: orderData.amount / 100,
                itemLabel: `${title} × ${quantity}`,
              });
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

  const PRODUCT_IMAGE = '/book_cover.jpeg';
  const title = book?.title ?? 'TentNo9 — First Edition (Signed)';
  const unitPrice = book?.price ?? 0;
  const subtotal = unitPrice * quantity;
  const apiItems = [{ id: 'echoes-of-the-wild-book', title, price: unitPrice, quantity, image: PRODUCT_IMAGE }];
  const computedTotal = subtotal + (shippingFee ?? 0);

  // After a verified payment, show the Thank You screen.
  if (success) {
    return (
      <CheckoutSuccess
        orderNumber={success.orderNumber}
        total={success.total}
        itemLabel={success.itemLabel}
        onHome={() => navigate('/')}
      />
    );
  }

  // Wait for the live product price before showing the form.
  if (!book) {
    return (
      <div className="checkout-page container section fade-in visible">
        <div className="checkout-auth-gate"><p>Loading…</p></div>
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
              <label>Full Name <span className="req-star">*</span></label>
              <input type="text" name="name" value={shipping.name} onChange={handleInputChange} required />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Email <span className="req-star">*</span></label>
                <input type="email" name="email" value={shipping.email} onChange={handleInputChange} required />
              </div>
              <div className="form-group">
                <label>Mobile No. (10 digit mobile no) <span className="req-star">*</span></label>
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
              <label>Address <span className="req-star">*</span></label>
              <input type="text" name="address" value={shipping.address} onChange={handleInputChange} required />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>City <span className="req-star">*</span></label>
                <input type="text" name="city" value={shipping.city} onChange={handleInputChange} required />
              </div>
              <div className="form-group">
                <label>State <span className="req-star">*</span></label>
                <input type="text" name="state" value={shipping.state} onChange={handleInputChange} required />
              </div>
            </div>
            <div className="form-group">
              <label>PIN Code <span className="req-star">*</span></label>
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
            <div className="summary-item">
              <img src={PRODUCT_IMAGE} alt={title} />
              <div className="summary-details">
                <h4>{title}</h4>
                <p>Qty: {quantity}</p>
                <p className="summary-price">₹{subtotal.toLocaleString()}</p>
              </div>
            </div>
          </div>
          <div className="summary-line">
            <span>Subtotal</span>
            <span>₹{subtotal.toLocaleString()}</span>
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
