import { useState } from 'react';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import { useCart } from '../../context/CartContext';
import './Shop.css';

const productImages = [
  '/images/book-deer.png',
  '/images/hero-elephant.png',
  '/images/gallery-tiger.png',
  '/images/gallery-leopard.png',
];

export default function Shop() {
  const { ref, isVisible } = useScrollAnimation(0.1);
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [pinCode, setPinCode] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState<string | null>(null);

  const price = 2499;
  const originalPrice = 3499;

  const handleAddToCart = () => {
    for (let i = 0; i < quantity; i++) {
      addItem({
        id: 'echoes-of-the-wild-book',
        title: 'Echoes of the Wild — First Edition (Signed)',
        price,
        image: productImages[0],
      });
    }
  };

  const handleBuyNow = () => {
    handleAddToCart();
    // In production, this would redirect to checkout
  };

  const checkDelivery = () => {
    if (pinCode.length === 6) {
      setDeliveryInfo(`Delivery available! Estimated delivery in 5-7 business days. Free shipping on orders above ₹1,999.`);
    } else {
      setDeliveryInfo('Please enter a valid 6-digit PIN code.');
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
                src={productImages[activeImage]}
                alt="Echoes of the Wild book"
                className="shop__main-img"
              />
            </div>
            <div className="shop__thumbnails">
              {productImages.map((img, index) => (
                <button
                  key={index}
                  className={`shop__thumbnail ${index === activeImage ? 'shop__thumbnail--active' : ''}`}
                  onClick={() => setActiveImage(index)}
                >
                  <img src={img} alt={`Product view ${index + 1}`} />
                </button>
              ))}
            </div>
          </div>

          {/* Right - Product Info */}
          <div className="shop__info">
            <span className="section-label">Shop</span>
            <h2 className="shop__title">
              Echoes <em>of the</em> Wild
            </h2>
            <p className="shop__edition">First Edition · Signed · Hardbound</p>

            <div className="shop__price-block">
              <span className="shop__price">₹{price.toLocaleString()}</span>
              <span className="shop__original-price">₹{originalPrice.toLocaleString()}</span>
              <span className="shop__discount">
                {Math.round((1 - price / originalPrice) * 100)}% OFF
              </span>
            </div>

            <p className="shop__description">
              312 pages · 220 photographs · Acid-free archival paper · Cloth-bound
              hardcover with gold foil stamping · Includes a handwritten note from the author.
            </p>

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

            {/* Actions */}
            <div className="shop__actions">
              <button className="btn btn-outline shop__add-cart" onClick={handleAddToCart} id="add-to-cart">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 01-8 0" />
                </svg>
                Add to Cart
              </button>
              <button className="btn btn-primary shop__buy-now" onClick={handleBuyNow} id="buy-now">
                Buy Now
              </button>
            </div>

            {/* Delivery Check */}
            <div className="shop__delivery">
              <span className="shop__delivery-label">Delivery Estimate</span>
              <p className="shop__delivery-desc">
                Enter your PIN code to check serviceability and shipping cost.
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
                <p className="shop__delivery-result">{deliveryInfo}</p>
              )}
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
