import { useEffect, useState } from 'react';
import './Hero.css';

interface HeroProps {
  onNavigate: (section: string) => void;
}

export default function Hero({ onNavigate }: HeroProps) {
  const [parallaxY, setParallaxY] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(true);
    const handleScroll = () => {
      setParallaxY(window.scrollY * 0.4);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <section className="hero" id="home-section">
      {/* Background with parallax */}
      <div
        className="hero__bg"
        style={{ transform: `translateY(${parallaxY}px) scale(1.1)` }}
      >
        <img
          src="/images/hero-elephant.png"
          // src='/book_cover.jpeg'
          alt="Majestic elephant in Indian forest"
          className="hero__bg-img"
        />
        <div className="hero__overlay" />
      </div>

      {/* Content */}
      <div className={`hero__content ${loaded ? 'hero__content--visible' : ''}`}>
        {/* <span className="hero__label">A Wildlife Photography Book</span> */}
        <h1 className="hero__title">

          When You <em>Die</em>
          <br />
          Your Stories Die With You
        </h1>
        <p className="hero__subtitle">
          Premium Coffee Table Book.
          Breathing wilderness of India.
        </p>
        <div className="hero__actions">
          <button className="btn btn-primary" onClick={() => onNavigate('shop')}>
            Buy the Book
            <span className="arrow">→</span>
          </button>
          <button className="btn btn-outline" onClick={() => onNavigate('gallery')}>
            Explore Gallery
            <span className="arrow">↗</span>
          </button>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="hero__scroll-indicator">
        <div className="hero__scroll-line" />
      </div>
    </section>
  );
}
