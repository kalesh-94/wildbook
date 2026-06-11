import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import './BookShowcase.css';

export default function BookShowcase() {
  const { ref, isVisible } = useScrollAnimation(0.1);

  const features = [
    {
      icon: '📸',
      title: 'Rare Wildlife Moments',
      description: 'Intimate encounters with Bengal tigers, snow leopards, Indian elephants, and over 80 species captured in their natural habitat.',
    },
    {
      icon: '🗺️',
      title: 'Travel Stories',
      description: 'Field notes from 27 national parks across India — from the western Ghats to the Himalayan snowline.',
    },
    {
      icon: '🌿',
      title: 'Conservation Message',
      description: 'Each chapter carries an urgent narrative about habitat loss, coexistence, and what we stand to lose.',
    },
    {
      icon: '✨',
      title: 'Premium Print Quality',
      description: '312 pages of archival-quality prints on acid-free paper, wrapped in a cloth-bound hardcover with gold foil.',
    },
  ];

  return (
    <section className="book-showcase section" id="book-showcase-section">
      <div className={`book-showcase__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        <div className="book-showcase__header">
          <span className="section-label">Book Preview</span>
          <h2 className="section-title">
            A journey through <em>light & wilderness</em>
          </h2>
          <p className="book-showcase__subtitle">
            Every page of this book is a window into the untamed beauty of India's wildlife.
          </p>
        </div>

        {/* 3D Book Mockup */}
        <div className="book-showcase__book-3d">
          <div className="book-showcase__book-wrapper">
            <div className="book-showcase__book">
              <div className="book-showcase__book-cover">
                <img src="/images/book-deer.png" alt="Book cover" />
                <div className="book-showcase__book-spine" />
              </div>
            </div>
            <div className="book-showcase__book-shadow" />
          </div>
        </div>

        {/* Features Grid */}
        <div className="book-showcase__features">
          {features.map((feature, index) => (
            <div
              key={index}
              className="book-showcase__feature"
              style={{ animationDelay: `${index * 0.15}s` }}
            >
              <span className="book-showcase__feature-icon">{feature.icon}</span>
              <h4 className="book-showcase__feature-title">{feature.title}</h4>
              <p className="book-showcase__feature-desc">{feature.description}</p>
            </div>
          ))}
        </div>

        {/* Sample Spreads */}
        <div className="book-showcase__spreads">
          <span className="section-label">Inside Pages</span>
          <div className="book-showcase__spreads-grid">
            <div className="book-showcase__spread">
              <img src="/images/gallery-tiger.png" alt="Tiger spread" />
              <div className="book-showcase__spread-overlay">
                <span>Chapter 3 — Ranthambore</span>
              </div>
            </div>
            <div className="book-showcase__spread">
              <img src="/images/gallery-leopard.png" alt="Leopard spread" />
              <div className="book-showcase__spread-overlay">
                <span>Chapter 7 — The Golden Light</span>
              </div>
            </div>
            <div className="book-showcase__spread">
              <img src="/images/hero-elephant.png" alt="Elephant spread" />
              <div className="book-showcase__spread-overlay">
                <span>Chapter 12 — Last Giants</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
