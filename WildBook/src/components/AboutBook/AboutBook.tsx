import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import './AboutBook.css';

export default function AboutBook() {
  const { ref: sectionRef, isVisible } = useScrollAnimation(0.1);

  return (
    <section className="about-book section" id="book-section">
      <div className="glow-line" />
      <div className={`about-book__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={sectionRef}>
        {/* Left - Book Image */}
        <div className="about-book__image-wrapper">
          <div className="about-book__image-container">
            <img
              src="/images/book-deer.png"
              alt="Echoes of the Wild book cover - Deer in forest"
              className="about-book__image"
            />
            <div className="about-book__badge">
              <span className="about-book__badge-label">First Edition</span>
              <span className="about-book__badge-text">Signed</span>
            </div>
          </div>
        </div>

        {/* Right - Content */}
        <div className="about-book__content">
          <span className="section-label">About the Book</span>
          <h2 className="section-title">
            A field journal made <em>of light.</em>
          </h2>
          <p className="about-book__tagline">
            A photographer's pilgrimage through India's untamed corners.
          </p>
          <p className="about-book__description">
            Across twelve years and twenty-seven national parks, Echoes of
            the Wild gathers 220 photographs and intimate field notes into a
            single hardbound volume. From the tiger trails of Ranthambore to
            the high-altitude silence of Ladakh, this is a love letter to the
            creatures that share our subcontinent — and an urgent reminder
            that they are leaving.
          </p>

          {/* Book Details Grid */}
          <div className="about-book__details">
            <div className="about-book__detail">
              <span className="about-book__detail-label">Pages</span>
              <span className="about-book__detail-value">312</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Edition</span>
              <span className="about-book__detail-value">First</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Photographs</span>
              <span className="about-book__detail-value">220</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Publisher</span>
              <span className="about-book__detail-value">Lantana</span>
            </div>
          </div>

          <button className="btn-ghost" onClick={() => document.getElementById('shop-section')?.scrollIntoView({ behavior: 'smooth' })}>
            Read the full story <span className="arrow">↗</span>
          </button>
        </div>
      </div>
    </section>
  );
}
