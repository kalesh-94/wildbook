import './CheckoutSuccess.css';

const WHATSAPP_URL = 'https://wa.me/919809807575';

interface Props {
  orderNumber: string;
  total: number;
  itemLabel: string;
  onTrack: () => void;
  onHome: () => void;
}

export default function CheckoutSuccess({ orderNumber, total, itemLabel, onTrack, onHome }: Props) {
  return (
    <div className="cosuccess">
      <div className="cosuccess__card">
        <div className="cosuccess__badge">
          <svg viewBox="0 0 100 100">
            <circle className="cosuccess__ring" cx="50" cy="50" r="46" />
            <path className="cosuccess__check" d="M30 52 L45 66 L72 36" />
          </svg>
        </div>

        <div className="cosuccess__label">Order Confirmed</div>
        <h1 className="cosuccess__title">Thank <em>You!</em></h1>
        <p className="cosuccess__sub">
          Your order has been placed successfully. A confirmation email is on its way, and
          we'll notify you the moment your copy of <strong>TentNo9</strong> ships.
        </p>

        <div className="cosuccess__order">
          <div className="cosuccess__order-row">
            <span className="cosuccess__order-label">Order Number</span>
            <span className="cosuccess__order-value cosuccess__mono">{orderNumber}</span>
          </div>
          <div className="cosuccess__order-row">
            <span className="cosuccess__order-value">{itemLabel}</span>
            <span className="cosuccess__order-total">₹{total.toLocaleString()}</span>
          </div>
        </div>

        <div className="cosuccess__note">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M4 4h16v16H4z" /><path d="M22 6l-10 7L2 6" />
          </svg>
          Confirmation sent to your email · You can track your order anytime.
        </div>

        <div className="cosuccess__actions">
          <button className="cosuccess__btn cosuccess__btn--primary" onClick={onTrack}>
            Track My Order
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
          <button className="cosuccess__btn cosuccess__btn--outline" onClick={onHome}>Back to Home</button>
        </div>

        <p className="cosuccess__help">
          Need help with your order?{' '}
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Chat with us on WhatsApp</a>
        </p>
      </div>
    </div>
  );
}
