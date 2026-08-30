import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './Legal.css';

/* ------------------------------------------------------------------ *
 * Business/contact details used across all policy pages.
 * >>> FINALISE THESE with the client's confirmed details, then the
 *     policies are done. Anything in [BRACKETS] is a placeholder. <<<
 * ------------------------------------------------------------------ */
export const BUSINESS = {
  brand: 'TentNo9',
  legalName: 'Aryans Properties', // [CONFIRM registered legal/seller name]
  email: '[SUPPORT EMAIL]',        // e.g. support@tentno9.com
  phone: '[SUPPORT PHONE]',        // e.g. +91 XXXXX XXXXX
  addressLine: '[REGISTERED ADDRESS]',
  city: 'Mumbai',                  // [CONFIRM]
  state: 'Maharashtra',            // [CONFIRM]
  country: 'India',
  lastUpdated: '31 August 2026',
};

type Slug = 'privacy' | 'terms' | 'refund' | 'shipping';

interface Section {
  h: string;
  p: (string | string[])[]; // string = paragraph; string[] = bullet list
}
interface Policy {
  title: string;
  intro: string;
  sections: Section[];
}

const addr = `${BUSINESS.addressLine}, ${BUSINESS.city}, ${BUSINESS.state}, ${BUSINESS.country}`;

const POLICIES: Record<Slug, Policy> = {
  refund: {
    title: 'Refund & Cancellation Policy',
    intro: `At ${BUSINESS.brand} we want you to be completely happy with your order. This policy explains when you can cancel an order and how refunds are processed.`,
    sections: [
      {
        h: '1. Cancelling an order',
        p: [
          'You may cancel your order at any time before it is dispatched to the courier. An order is cancellable while its status is "Pending", "Confirmed" or "Packed".',
          'To cancel, open "My Orders" in your account and click "Cancel order" on the relevant order, or contact us using the details below and we will cancel it for you.',
          'Once an order has been dispatched/shipped (a courier has collected it), it can no longer be cancelled.',
        ],
      },
      {
        h: '2. Refunds on cancellation',
        p: [
          'When an order is cancelled before dispatch, a full refund — including any shipping charge you paid — is initiated automatically to your original payment method.',
          'Refunds are processed through our payment partner, Razorpay. Depending on your bank or card issuer, the amount typically reflects in your account within 5–7 business days.',
          'You will receive an email confirmation once the cancellation and refund are initiated.',
        ],
      },
      {
        h: '3. Damaged, defective or wrong items',
        p: [
          'If your order arrives damaged, defective, or is not the item you ordered, please contact us within 48 hours of delivery with your order number and clear photographs.',
          'After verification, we will arrange a replacement or a full refund at no additional cost to you.',
        ],
      },
      {
        h: '4. How refunds are issued',
        p: [
          'All refunds are made to the original payment method used at checkout. We do not offer cash refunds.',
          'The refunded amount is the price you paid for the item(s) plus applicable shipping, as per the cancellation terms above.',
        ],
      },
      {
        h: '5. Contact us',
        p: [
          `For any cancellation or refund request, contact ${BUSINESS.brand} at ${BUSINESS.email} or ${BUSINESS.phone}.`,
        ],
      },
    ],
  },

  shipping: {
    title: 'Shipping & Delivery Policy',
    intro: `This policy explains how ${BUSINESS.brand} ships orders and what to expect regarding delivery timelines and charges.`,
    sections: [
      {
        h: '1. Where we ship',
        p: [
          'We currently ship across India through reputed third-party courier partners. Serviceability is checked against your delivery pincode at checkout.',
        ],
      },
      {
        h: '2. Shipping charges',
        p: [
          'The shipping charge is calculated in real time at checkout based on your delivery pincode and the weight of your order. The exact amount is shown to you clearly before you make payment — there are no hidden charges.',
        ],
      },
      {
        h: '3. Dispatch and delivery timelines',
        p: [
          'Orders are usually dispatched within 2–4 business days of successful payment.',
          'Once dispatched, delivery typically takes 5–10 business days depending on your location.',
          'These timelines are estimates. Delays caused by courier partners, weather, regional restrictions or other events beyond our control are not the responsibility of ' + BUSINESS.brand + '.',
        ],
      },
      {
        h: '4. Order tracking',
        p: [
          'Once your order is shipped, a tracking ID and a live tracking link are made available in the "My Orders" section of your account, and shared with you by email.',
        ],
      },
      {
        h: '5. Contact us',
        p: [
          `For any delivery-related query, contact ${BUSINESS.brand} at ${BUSINESS.email} or ${BUSINESS.phone}.`,
        ],
      },
    ],
  },

  privacy: {
    title: 'Privacy Policy',
    intro: `${BUSINESS.brand} ("we", "us", "our") respects your privacy. This policy explains what information we collect, how we use it, and the choices you have.`,
    sections: [
      {
        h: '1. Information we collect',
        p: [
          'When you create an account or place an order, we collect information you provide directly, such as:',
          [
            'Your name, email address and phone number',
            'Your shipping address and pincode',
            'Order and transaction details',
          ],
          'We do not collect or store your full card/bank details. All payments are processed securely by our payment partner, Razorpay.',
        ],
      },
      {
        h: '2. How we use your information',
        p: [
          'We use your information to:',
          [
            'Process and deliver your orders',
            'Provide order tracking and customer support',
            'Send order confirmations, status updates and cancellation/refund notifications',
            'Improve our website and services',
          ],
        ],
      },
      {
        h: '3. Sharing with third parties',
        p: [
          'We share only the information necessary to fulfil your order with trusted service providers:',
          [
            'Razorpay — to process payments and refunds',
            'Our courier/logistics partners — to deliver your order and provide tracking',
            'Our email service — to send you transactional emails',
          ],
          'We do not sell your personal information to anyone.',
        ],
      },
      {
        h: '4. Cookies and local storage',
        p: [
          'We use browser local storage to keep you signed in and to remember basic preferences. These are essential for the website to function and do not track you across other websites.',
        ],
      },
      {
        h: '5. Data security',
        p: [
          'We take reasonable technical and organisational measures to protect your information. Data is transmitted over encrypted (HTTPS) connections.',
        ],
      },
      {
        h: '6. Your rights',
        p: [
          'You can view and update your profile details from your account. To request deletion of your account or data, contact us using the details below.',
        ],
      },
      {
        h: '7. Contact us',
        p: [
          `For any privacy-related question, contact ${BUSINESS.brand} at ${BUSINESS.email}, or write to us at ${addr}.`,
        ],
      },
    ],
  },

  terms: {
    title: 'Terms & Conditions',
    intro: `These Terms & Conditions govern your use of the ${BUSINESS.brand} website and your purchase of products from us. By using this website or placing an order, you agree to these terms.`,
    sections: [
      {
        h: '1. About us',
        p: [
          `This website is operated by ${BUSINESS.legalName} ("${BUSINESS.brand}"), ${addr}.`,
        ],
      },
      {
        h: '2. Products and pricing',
        p: [
          'We sell the coffee-table book "TentNo9" and related products. We make every effort to display product details and prices accurately.',
          'All prices are listed in Indian Rupees (INR) and are inclusive of applicable taxes unless stated otherwise. Shipping charges are shown separately at checkout.',
          'We reserve the right to correct any errors and to change prices at any time before you place an order.',
        ],
      },
      {
        h: '3. Orders and payment',
        p: [
          'When you place an order and complete payment, we treat it as an offer to purchase. Payment is collected securely through Razorpay.',
          'An order is confirmed only after payment is successfully verified. We reserve the right to decline or cancel an order in case of suspected fraud, pricing errors or stock unavailability, with a full refund where payment was taken.',
        ],
      },
      {
        h: '4. Shipping, cancellations and refunds',
        p: [
          'Delivery of orders is governed by our Shipping & Delivery Policy, and cancellations and refunds are governed by our Refund & Cancellation Policy. Please read them together with these terms.',
        ],
      },
      {
        h: '5. Intellectual property',
        p: [
          'All photographs, text and design on this website, including the contents of the book, are the intellectual property of their respective owners and are protected by law. You may not reproduce or use them without written permission.',
        ],
      },
      {
        h: '6. Limitation of liability',
        p: [
          `To the extent permitted by law, ${BUSINESS.brand} is not liable for indirect or consequential losses arising from the use of this website or delays caused by third-party courier partners.`,
        ],
      },
      {
        h: '7. Governing law',
        p: [
          `These terms are governed by the laws of ${BUSINESS.country}. Any disputes are subject to the jurisdiction of the courts of ${BUSINESS.city}, ${BUSINESS.state}.`,
        ],
      },
      {
        h: '8. Contact us',
        p: [
          `For any question about these terms, contact ${BUSINESS.brand} at ${BUSINESS.email} or ${BUSINESS.phone}.`,
        ],
      },
    ],
  },
};

export default function LegalPage({ slug }: { slug: Slug }) {
  const navigate = useNavigate();
  const policy = POLICIES[slug];

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${policy.title} · ${BUSINESS.brand}`;
  }, [policy.title]);

  return (
    <div className="legal-page">
      <div className="legal-inner container">
        <button className="btn-ghost legal-back" onClick={() => navigate('/')}>‹ Back to Home</button>
        <h1 className="legal-title">{policy.title}</h1>
        <p className="legal-updated">Last updated: {BUSINESS.lastUpdated}</p>
        <p className="legal-intro">{policy.intro}</p>

        {policy.sections.map((sec) => (
          <section className="legal-section" key={sec.h}>
            <h2 className="legal-heading">{sec.h}</h2>
            {sec.p.map((block, i) =>
              Array.isArray(block) ? (
                <ul className="legal-list" key={i}>
                  {block.map((li) => <li key={li}>{li}</li>)}
                </ul>
              ) : (
                <p className="legal-para" key={i}>{block}</p>
              )
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
