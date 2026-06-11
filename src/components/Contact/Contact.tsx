import { useState } from 'react';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import './Contact.css';

export default function Contact() {
  const { ref, isVisible } = useScrollAnimation(0.1);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'General Inquiry',
    message: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Normally handle form submission here
    alert('Thank you for your message! This is a preview frontend.');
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
              Whether you're interested in purchasing a custom print, booking a workshop, or inquiring about bulk orders, I'd love to hear from you.
            </p>
            
            <div className="contact__details">
              <div className="contact__detail-item">
                <span className="contact__detail-label">Email</span>
                <a href="mailto:hello@echoesofthewild.com" className="contact__detail-value">hello@echoesofthewild.com</a>
              </div>
              <div className="contact__detail-item">
                <span className="contact__detail-label">Phone</span>
                <a href="tel:+919876543210" className="contact__detail-value">+91 98765 43210</a>
              </div>
              <div className="contact__detail-item">
                <span className="contact__detail-label">Studio</span>
                <p className="contact__detail-value">Pench National Park<br />Madhya Pradesh, India</p>
              </div>
            </div>
          </div>

          {/* Right - Contact Form */}
          <div className="contact__form-wrapper">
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
                  <label htmlFor="phone">Phone</label>
                  <input type="tel" id="phone" name="phone" value={formData.phone} onChange={handleChange} />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="subject">Subject</label>
                <select id="subject" name="subject" value={formData.subject} onChange={handleChange}>
                  <option value="General Inquiry">General Inquiry</option>
                  <option value="Bulk Order">Bulk Order</option>
                  <option value="Collaboration">Collaboration</option>
                  <option value="Media/Press">Media/Press</option>
                  <option value="Workshop Booking">Workshop Booking</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="message">Message</label>
                <textarea id="message" name="message" rows={5} value={formData.message} onChange={handleChange} required />
              </div>
              <button type="submit" className="btn btn-primary contact__submit">
                Send Message <span className="arrow">→</span>
              </button>
            </form>
          </div>

        </div>
      </div>
    </section>
  );
}
