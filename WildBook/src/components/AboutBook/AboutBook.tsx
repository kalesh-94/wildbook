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
              src="/images\cover1.jpeg"
              alt="When You Die, Your Stories Die With You — book cover"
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
            When you die, your stories <em>die with you.</em>
          </h2>
          <p className="about-book__tagline">
            What begins as a simple desire — to see a big cat in the wild — becomes a
            fourteen-year obsession across India and Africa.
          </p>
          <p className="about-book__description">
            "When You Die, Your Stories Die With You!" is Sanjay Rohida's raw, personal
            account of solo wildlife encounters — from Ranthambore in 2011 to the Maasai
            Mara in 2025. Thirty chapters. Thirty unforgettable moments. A tiger three feet
            away. A lion at your tent door at 3 AM. The Great Mara Crossing and its heartbreak.
          </p>
          <p className="about-book__description">
            Not a guidebook. Not polished for spectacle. Just the wild, exactly as it
            revealed itself.
          </p>
          <p
            className="about-book__description"
            style={{ borderLeft: '2px solid var(--color-gold)', paddingLeft: '1rem', fontStyle: 'italic' }}
          >
            This book exists because of one guide, Alfonso, who said at a departing airstrip:
            "When you die, your stories die with you. Leave them behind for wildlife lovers
            to enjoy."
          </p>

          {/* Book Details Grid */}
          <div className="about-book__details">
            <div className="about-book__detail">
              <span className="about-book__detail-label">Chapters</span>
              <span className="about-book__detail-value">30</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Years</span>
              <span className="about-book__detail-value">14</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Span</span>
              <span className="about-book__detail-value">2011–2025</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Publisher</span>
              <span className="about-book__detail-value">Bhabad International Publication</span>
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
