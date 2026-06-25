import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import './Cart.css';

export default function Cart() {
  const { items, isCartOpen, setIsCartOpen, removeItem, updateQuantity, totalPrice } = useCart();
  const { isAuthenticated, openAuth } = useAuth();
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  const goToCheckout = () => {
    setIsCartOpen(false);
    navigate('/checkout');
  };

  // Require login before checkout; if not logged in, open the auth modal and
  // continue to checkout automatically after a successful login/signup.
  const handleCheckout = () => {
    if (isAuthenticated) {
      goToCheckout();
    } else {
      setIsCartOpen(false);
      openAuth(goToCheckout);
    }
  };

  return (
    <>
      <div className="cart-overlay" onClick={() => setIsCartOpen(false)} />
      <div className={`cart-drawer ${isCartOpen ? 'cart-drawer--open' : ''}`}>
        <div className="cart__header">
          <h2 className="cart__title">Your Cart</h2>
          <button className="cart__close" onClick={() => setIsCartOpen(false)}>✕</button>
        </div>

        <div className="cart__items">
          {items.length === 0 ? (
            <p className="cart__empty">Your cart is empty.</p>
          ) : (
            items.map(item => (
              <div key={item.id} className="cart__item">
                <img src={item.image} alt={item.title} className="cart__item-img" />
                <div className="cart__item-details">
                  <h3 className="cart__item-title">{item.title}</h3>
                  <div className="cart__item-price">₹{item.price.toLocaleString()}</div>
                  <div className="cart__item-actions">
                    <div className="cart__qty">
                      <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>−</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
                    </div>
                    <button className="cart__remove" onClick={() => removeItem(item.id)}>Remove</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="cart__footer">
            <div className="cart__subtotal">
              <span>Subtotal</span>
              <span>₹{totalPrice.toLocaleString()}</span>
            </div>
            <p className="cart__taxes">Shipping & taxes calculated at checkout.</p>
            <button className="btn btn-primary cart__checkout" onClick={handleCheckout}>
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </>
  );
}
