import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './Legal.css';

/* ------------------------------------------------------------------ *
 * Business/contact details shown across the policies. Finalised with
 * the client's confirmed details (matches the Shiprocket pickup).
 * ------------------------------------------------------------------ */
export const BUSINESS = {
  brand: 'TentNo9',
  legalName: 'Aryans Properties',
  email: 'tentno09@gmail.com',
  phone: '+91 81690 86926',
  addressLine: '304, Saurabh Building, Above Union Bank, Andheri Kurla Road, Andheri East, Near Popular Car Bazar',
  city: 'Mumbai',
  state: 'Maharashtra',
  pincode: '400093',
  country: 'India',
  lastUpdated: '31 August 2026',
};

const addr = `${BUSINESS.addressLine}, ${BUSINESS.city}, ${BUSINESS.state} ${BUSINESS.pincode}, ${BUSINESS.country}`;

interface Section {
  id: string;
  title: string;
  points: string[];
}

const SECTIONS: Section[] = [
  {
    id: 'terms',
    title: 'Terms & Conditions',
    points: [
      `This website is operated by ${BUSINESS.legalName} ("${BUSINESS.brand}"). By using it or placing an order, you agree to these terms.`,
      'All prices are in Indian Rupees (INR) and inclusive of applicable taxes. Shipping charges are shown separately at checkout.',
      'Payment is collected securely through Razorpay. An order is confirmed only after payment is successfully verified.',
      'We may decline or cancel an order (with a full refund) in case of suspected fraud, pricing errors or stock unavailability.',
      'All photographs, text and design, including the book’s contents, are the property of their respective owners and may not be reused without permission.',
      `These terms are governed by the laws of ${BUSINESS.country}, subject to the jurisdiction of the courts of ${BUSINESS.city}, ${BUSINESS.state}.`,
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy Policy',
    points: [
      'We collect only what we need to process your order: your name, email, phone number, shipping address and order details.',
      'We do not collect or store your card/bank details — all payments are handled securely by Razorpay.',
      'Your information is shared only with our payment partner (Razorpay) and courier partners to fulfil and deliver your order. We never sell your data.',
      'We use browser local storage to keep you signed in. It is essential for the site to work and does not track you across other websites.',
      `To view, update or delete your data, contact us at ${BUSINESS.email}.`,
    ],
  },
  {
    id: 'shipping',
    title: 'Shipping & Delivery',
    points: [
      'We ship across India through reputed courier partners. Serviceability is checked against your pincode at checkout.',
      'The shipping charge is calculated at checkout based on your delivery pincode and shown clearly before payment — no hidden charges.',
      'Orders are usually dispatched within 2–4 business days; delivery typically takes 5–10 business days depending on location.',
      'A tracking ID and live tracking link are provided in "My Orders" and by email once your order ships.',
    ],
  },
  {
    id: 'refund',
    title: 'Refund & Cancellation',
    points: [
      'You can cancel any time before your order is dispatched — from "My Orders" (Cancel order) or by contacting us.',
      'On cancellation, a full refund (including shipping) is initiated automatically to your original payment method, and typically reflects within 5–7 business days via Razorpay.',
      'Once an order has been dispatched, it can no longer be cancelled.',
      'If an item arrives damaged, defective or incorrect, contact us within 48 hours with photos for a replacement or full refund.',
    ],
  },
  {
    id: 'contact',
    title: 'Contact Us',
    points: [
      `${BUSINESS.legalName} (${BUSINESS.brand})`,
      addr,
      `Email: ${BUSINESS.email}`,
      `Phone: ${BUSINESS.phone}`,
    ],
  },
];

// Kept for backward compatibility with the old per-slug routes (they now
// all render this single consolidated page and scroll to the section).
type Slug = 'privacy' | 'terms' | 'refund' | 'shipping';
const SLUG_TO_ID: Record<Slug, string> = {
  privacy: 'privacy', terms: 'terms', refund: 'refund', shipping: 'shipping',
};

export default function LegalPage({ slug }: { slug?: Slug }) {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = `Policies · ${BUSINESS.brand}`;
    const target = (slug && SLUG_TO_ID[slug]) || window.location.hash.slice(1);
    if (target) {
      const el = document.getElementById(target);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    }
    window.scrollTo(0, 0);
  }, [slug]);

  return (
    <div className="legal-page">
      <div className="legal-inner container">
        <button className="btn-ghost legal-back" onClick={() => navigate('/')}>‹ Back to Home</button>
        <h1 className="legal-title">Policies</h1>
        <p className="legal-updated">Last updated: {BUSINESS.lastUpdated}</p>

        <nav className="legal-jump" aria-label="Jump to section">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} onClick={(e) => {
              e.preventDefault();
              document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}>{s.title}</a>
          ))}
        </nav>

        {SECTIONS.map((s) => (
          <section className="legal-section" id={s.id} key={s.id}>
            <h2 className="legal-heading">{s.title}</h2>
            <ul className="legal-list">
              {s.points.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
