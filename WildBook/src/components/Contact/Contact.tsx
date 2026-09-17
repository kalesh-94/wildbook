import { useState } from 'react';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import { API_URL } from '../../config';
import './Contact.css';

export default function Contact() {
  const { ref, isVisible } = useScrollAnimation(0.1);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'General Enquiry',
    message: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch(`${API_URL}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone || null,
          subject: formData.subject,
          message: formData.message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatus({ type: 'success', text: data.message || "Thank you! Your message has been sent." });
        setFormData({ name: '', email: '', phone: '', subject: 'General Inquiry', message: '' });
      } else {
        const detail = typeof data.detail === 'string' ? data.detail : 'Something went wrong. Please try again.';
        setStatus({ type: 'error', text: detail });
      }
    } catch {
      setStatus({ type: 'error', text: 'Could not reach the server. Please try again later.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="contact section" id="contact-section">
      <div className="glow-line" />
      <div className={`contact__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        <div className="contact__layout">
          
          {/* Left - Contact Info */}
          <div className="contact__info">
            <span className="section-label">Get in Touch</span>
            <h2 className="section-title">
              Let's <em>talk.</em>
            </h2>
            <p className="contact__text">
              Whether you're interested in purchasing a custom print book for corporate or personal gifting or bulk orders or booking a workshop, I'd love to hear from you.
            </p>
            
            <div className="contact__details">
              <div className="contact__detail-item">
                <span className="contact__detail-label">Email</span>
                <a href="mailto:tentno09@gmail.com" className="contact__detail-value" style={{ fontFamily: "'Courier New', ui-monospace, monospace", letterSpacing: '0.04em' }}>tentno09@gmail.com</a>
              </div>
              <div className="contact__detail-item">
                <span className="contact__detail-label">Mobile No.</span>
                <a href="tel:+919809807575" className="contact__detail-value" style={{ fontFamily: "'Courier New', ui-monospace, monospace", letterSpacing: '0.03em' }}>+91 9809807575</a>
              </div>
              <div className="contact__detail-item">
                <span className="contact__detail-label">Studio</span>
                <p className="contact__detail-value">304, Saurabh Building<br />Above Union Bank, near Popular Car Bazar, Andheri - Kurla Road, Chakala, Andheri East. <br /> Mumbai - 400093. India</p>
              
              </div>
              
            </div>
          </div>

          {/* Right - Contact Form */}
          <div className="contact__form-wrapper">
            {status?.type === 'success' ? (
              <div className="contact__success">
                <div className="contact__success-icon">
                  <svg viewBox="0 0 52 52" className="contact__success-svg">
                    <circle className="contact__success-circle" cx="26" cy="26" r="24" fill="none" />
                    <path className="contact__success-check" fill="none" d="M14 27l8 8 16-16" />
                  </svg>
                </div>
                <h3 className="contact__success-title">Message Sent!</h3>
                <p className="contact__success-text">{status.text}</p>
                <button type="button" className="btn-ghost contact__success-again" onClick={() => setStatus(null)}>
                  Send another message
                </button>
              </div>
            ) : (
            <form className="contact__form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="name">Name</label>
                <input type="text" id="name" name="name" value={formData.name} onChange={handleChange} required />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="email">Email</label>
                  <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} required />
                </div>
                <div className="form-group">
                  <label htmlFor="phone">Mobile No.</label>
                  <input type="tel" id="phone" name="phone" value={formData.phone} onChange={handleChange} />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="subject">Subject</label>
                <select id="subject" name="subject" value={formData.subject} onChange={handleChange}>
                  <option value="General Enquiry">General Enquiry</option>
                  <option value="Corporate/Personal Gifting">Corporate/Personal Gifting</option>
                  <option value="Bulk Order">Bulk Order</option>
                  <option value="Workshop Booking">Workshop Booking</option>
                  <option value="Media/Press">Media/Press</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="message">Message</label>
                <textarea id="message" name="message" rows={5} value={formData.message} onChange={handleChange} required />
              </div>
              <button type="submit" className="btn btn-primary contact__submit" disabled={submitting}>
                {submitting ? 'Sending…' : <>Send Message <span className="arrow">→</span></>}
              </button>
              {status?.type === 'error' && (
                <p
                  role="status"
                  style={{ marginTop: '1rem', fontSize: '0.9rem', color: '#ef5350' }}
                >
                  {status.text}
                </p>
              )}
            </form>
            )}
          </div>

        </div>
      </div>
    </section>
  );
}
