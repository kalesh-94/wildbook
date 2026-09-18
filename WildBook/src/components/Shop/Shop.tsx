import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import { API_URL } from '../../config';
import './Shop.css';
import Brand from '../Brand/Brand';

const productImages = [
  '/book_cover.jpeg',
  // '/images/hero-elephant.png',
  // '/images/gallery-tiger.png',
  // '/images/gallery-leopard.png',
];

// Fallbacks used only if the backend is unreachable — keeps the section rendering.
const FALLBACK_PRICE = 2499;
const FALLBACK_ORIGINAL = 3499;
// const FALLBACK_DESCRIPTION =
  // '188 pages · 210+ photographs · Acid-free archival paper · Hardcover with gold foil stamping · Includes a handwritten note from the author.';

export default function Shop() {
  const { ref, isVisible } = useScrollAnimation(0.1);
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const [pinCode, setPinCode] = useState('');
  // ok: true = deliverable (green), false = not deliverable / invalid (red), null = checking
  const [deliveryInfo, setDeliveryInfo] = useState<{ msg: string; ok: boolean | null } | null>(null);
  const [book, setBook] = useState<any | null>(null);

  // Live product data (price/discount/description) set by the admin in the backend.
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/book`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => { if (!cancelled) setBook(data); })
      .catch(() => { /* keep fallback values */ });
    return () => { cancelled = true; };
  }, []);

  const price = book?.price ?? FALLBACK_PRICE;
  const originalPrice = book?.original_price ?? FALLBACK_ORIGINAL;
  // const description = book?.description ?? FALLBACK_DESCRIPTION;

  // Live line total — recomputes each render so the shown price tracks the
  // quantity stepper. Unit price still comes from the backend (admin-editable),
  // so this never affects the server-authoritative amount charged at checkout.
  const lineTotal = price * quantity;
  const lineOriginal = originalPrice * quantity;

  const handleBuyNow = () => {
    // Direct checkout — no cart. Pass the chosen quantity to the checkout page.
    navigate('/checkout', { state: { quantity } });
  };

  const checkDelivery = async () => {
    if (pinCode.length !== 6) {
      setDeliveryInfo({ msg: 'Please enter a valid 6-digit PIN code.', ok: false });
      return;
    }
    setDeliveryInfo({ msg: 'Checking availability…', ok: null });
    try {
      const res = await fetch(`${API_URL}/api/shipping/serviceability?pincode=${pinCode}`);
      const data = await res.json().catch(() => ({}));
      // Backend tells us if it's serviceable + a friendly message (real ETA when
      // Shiprocket is on, a safe fallback when it's off).
      if (data.serviceable === false) {
        setDeliveryInfo({ msg: data.message || 'Sorry, delivery is not available to this PIN code.', ok: false });
      } else {
        setDeliveryInfo({ msg: data.message || 'Delivery available! Estimated 5-7 business days.', ok: true });
      }
    } catch {
      setDeliveryInfo({ msg: 'Delivery available! Estimated 5-7 business days.', ok: true });
    }
  };

  return (
    <section className="shop section" id="shop-section">
      <div className="glow-line" />
      <div className={`shop__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        <div className="shop__layout">
          {/* Left - Product Images */}
          <div className="shop__images">
            <div className="shop__main-image">
              <img
                src={productImages[0]}
                alt="TentNo9 Book Cover"
                className="shop__main-img"
              />
            </div>
          </div>

          {/* Right - Product Info */}
          <div className="shop__info">
            <span className="section-label">Shop</span>
            <h2 className="shop__title">
              <Brand />
            </h2>
            <p className="shop__edition">First Edition · Signed · Hardbound</p>

            <div className="shop__price-block">
              <span className="shop__price">₹{lineTotal.toLocaleString()}</span>
              <span className="shop__original-price">₹{lineOriginal.toLocaleString()}</span>
              <span className="shop__discount">
                {Math.round((1 - price / originalPrice) * 100)}% OFF
              </span>
            </div>

            {/* <p className="shop__description">{description}</p> */}

            <div className="shop__stock">
              <span className="shop__stock-dot" />
              In Stock — Limited First Edition
            </div>

            {/* Quantity */}
            <div className="shop__quantity">
              <button
                className="shop__qty-btn"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
              >
                −
              </button>
              <span className="shop__qty-value">{quantity}</span>
              <button
                className="shop__qty-btn"
                onClick={() => setQuantity(quantity + 1)}
              >
                +
              </button>
            </div>

            {/* Delivery Check — shown above Buy Now so the customer checks
                serviceability before purchasing. */}
            <div className="shop__delivery">
              <span className="shop__delivery-label">Delivery Estimate</span>
              <p className="shop__delivery-desc">
                Enter your City PIN code to check serviceability.
              </p>
              <div className="shop__pin-input">
                <input
                  type="text"
                  placeholder="6-digit PIN"
                  value={pinCode}
                  onChange={e => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="shop__pin-field"
                  id="pin-code-input"
                />
                <button className="shop__pin-check" onClick={checkDelivery}>
                  Check
                </button>
              </div>
              {deliveryInfo && (
                <p
                  className={
                    'shop__delivery-result' +
                    (deliveryInfo.ok === false ? ' shop__delivery-result--error' : '') +
                    (deliveryInfo.ok === null ? ' shop__delivery-result--checking' : '')
                  }
                >
                  {deliveryInfo.msg}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="shop__actions">
              <button className="btn btn-primary shop__buy-now" onClick={handleBuyNow} id="buy-now">
                Buy Now
              </button>
            </div>

            {/* Payment Info */}
            <div className="shop__payment-info">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
              <span>Secure payment · UPI · Cards · Net Banking</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
