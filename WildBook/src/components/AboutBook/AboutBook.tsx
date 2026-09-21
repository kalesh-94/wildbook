import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import './AboutBook.css';
import Brand from '../Brand/Brand';

export default function AboutBook() {
  const { ref: sectionRef, isVisible } = useScrollAnimation(0.1);

  return (
    <section className="about-book section" id="book-section">
      <div className="glow-line" />
      <div className={`about-book__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={sectionRef}>
        <span className="section-label about-book__section-label">About the Book</span>

        <div className="about-book__grid">
        {/* Left - 3D Book Mockup (moved from the old Book Preview section) */}
        <div className="about-book__book-3d">
          <div className="about-book__book-wrapper">
            <div className="about-book__book">
              <div className="about-book__book-cover">
                <img src="/book_cover.jpeg" alt="TentNo9 book cover" />
                <div className="about-book__book-spine" />
              </div>
            </div>
            <div className="about-book__book-shadow" />
          </div>
        </div>

        {/* Right - Content */}
        <div className="about-book__content">
          <h2 className="section-title">
            <Brand />
          </h2>
          <p className="about-book__tagline">
            What begins as a simple desire — to see a big cat in the wild — becomes a
            fourteen-year obsession across India and Africa.
          </p>
          <p className="about-book__description">
            "<span className="brand-white"><Brand /></span>" is Sanjay Rohida's raw, personal
            account of solo wildlife encounters — from Ranthambore in 2011 to the Maasai
            Mara in 2025. Thirty chapters. Thirty unforgettable moments. A tiger 40 to 50
            metres away. A lion at the tent door in midnight. The Great Mara Crossing and its heartbreak.
          </p>
          <p className="about-book__description">
            Not a guidebook. Not polished for spectacle. Just the wild, exactly as it
            revealed itself.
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
              <span className="about-book__detail-label">Year</span>
              <span className="about-book__detail-value">2011–2025</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Pages</span>
              <span className="about-book__detail-value">198</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Photographs</span>
              <span className="about-book__detail-value">210+</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Hard Bound Cover</span>
              <span className="about-book__detail-value">170 GSM</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Paper Quality</span>
              <span className="about-book__detail-value">Matte Paper</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Bookmark</span>
              <span className="about-book__detail-value">Lovely Bookmark</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Dust Jacket</span>
              <span className="about-book__detail-value">Strong Dust Jacket</span>
            </div>
            <div className="about-book__detail">
              <span className="about-book__detail-label">Author's Signature</span>
              <span className="about-book__detail-value">Limited to First Edition</span>
            </div>
          </div>

        </div>
        </div>
      </div>
    </section>
  );
}
