import { useState, useCallback } from 'react';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import Lightbox from '../Lightbox/Lightbox';
import './Gallery.css';

const galleryImages = [
  {
    src: '/images/gallery-tiger.png',
    title: 'Morning Vigil',
    location: 'Ranthambore, Rajasthan',
    category: 'Mammals',
    size: 'large',
  },
  {
    src: '/images/book-deer.png',
    title: 'The Silent Monarch',
    location: 'Jim Corbett, Uttarakhand',
    category: 'Mammals',
    size: 'tall',
  },
  {
    src: '/images/gallery-leopard.png',
    title: 'Golden Stride',
    location: 'Gir Forest, Gujarat',
    category: 'Mammals',
    size: 'medium',
  },
  {
    src: '/images/hero-elephant.png',
    title: 'The Last Giants',
    location: 'Periyar, Kerala',
    category: 'Mammals',
    size: 'wide',
  },
  {
    src: '/images/gallery-peacock.png',
    title: 'Flamingo Ballet',
    location: 'Bharatpur, Rajasthan',
    category: 'Birds',
    size: 'medium',
  },
  {
    src: 'https://images.unsplash.com/photo-1564349683136-77e08dba1ef7?w=800&q=80',
    title: 'Forest Path',
    location: 'Bandipur, Karnataka',
    category: 'Landscapes',
    size: 'tall',
  },
  {
    src: 'https://images.unsplash.com/photo-1474511320723-9a56873571b7?w=800&q=80',
    title: 'Stripes of Grace',
    location: 'Kaziranga, Assam',
    category: 'Mammals',
    size: 'medium',
  },
  {
    src: 'https://images.unsplash.com/photo-1518709766631-a6a7f45921c3?w=800&q=80',
    title: 'Silent Observer',
    location: 'Pench, Madhya Pradesh',
    category: 'Birds',
    size: 'large',
  },
  {
    src: 'https://images.unsplash.com/photo-1535338454528-1b5c8e9b19c1?w=800&q=80',
    title: 'Dawn Patrol',
    location: 'Sundarbans, West Bengal',
    category: 'Conservation',
    size: 'wide',
  },
];

const categories = ['All', 'Mammals', 'Birds', 'Landscapes', 'Conservation'];

export default function Gallery() {
  const { ref, isVisible } = useScrollAnimation(0.05);
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredImages =
    activeCategory === 'All'
      ? galleryImages
      : galleryImages.filter(img => img.category === activeCategory);

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);

  const nextImage = useCallback(() => {
    setLightboxIndex(prev =>
      prev !== null ? (prev + 1) % filteredImages.length : null
    );
  }, [filteredImages.length]);

  const prevImage = useCallback(() => {
    setLightboxIndex(prev =>
      prev !== null ? (prev - 1 + filteredImages.length) % filteredImages.length : null
    );
  }, [filteredImages.length]);

  return (
    <section className="gallery section" id="gallery-section">
      <div className="glow-line" />
      <div className={`gallery__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        <div className="gallery__header">
          <span className="section-label">Wildlife Gallery</span>
          <h2 className="section-title">
            Through the <em>lens</em>
          </h2>
        </div>

        {/* Category Filter */}
        <div className="gallery__filters">
          {categories.map(cat => (
            <button
              key={cat}
              className={`gallery__filter ${activeCategory === cat ? 'gallery__filter--active' : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Masonry Grid */}
        <div className="gallery__grid">
          {filteredImages.map((image, index) => (
            <div
              key={`${image.src}-${index}`}
              className={`gallery__item gallery__item--${image.size}`}
              onClick={() => openLightbox(index)}
            >
              <img
                src={image.src}
                alt={image.title}
                loading="lazy"
                className="gallery__image"
              />
              <div className="gallery__item-overlay">
                <span className="gallery__item-title">{image.title}</span>
                <span className="gallery__item-location">{image.location}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <Lightbox
          image={filteredImages[lightboxIndex]}
          onClose={closeLightbox}
          onPrev={prevImage}
          onNext={nextImage}
        />
      )}
    </section>
  );
}
