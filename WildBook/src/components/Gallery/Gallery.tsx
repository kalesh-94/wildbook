import { useState, useCallback } from 'react';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import Lightbox from '../Lightbox/Lightbox';
import './Gallery.css';

const galleryImages = [
  /* Removed per request — off-theme / placeholder stock photos:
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
  */
  // {
  //   src: 'https://images.unsplash.com/photo-1564349683136-77e08dba1ef7?w=800&q=80',
  //   title: 'Forest Path',
  //   location: 'Bandipur, Karnataka',
  //   category: 'Landscapes',
  //   size: 'tall',
  // },

  /* Removed per request — off-theme (panda):
  {
    src: 'https://images.unsplash.com/photo-1518709766631-a6a7f45921c3?w=800&q=80',
    title: 'Silent Observer',
    location: 'Pench, Madhya Pradesh',
    category: 'Birds',
    size: 'large',
  },
  */
  // {
  //   src: 'https://www.sundarbantourism.in/blog/wp-content/uploads/2025/10/sundarbantrip.jpg',
  //   title: 'Dawn Patrol',
  //   location: 'Sundarbans, West Bengal',
  //   category: 'Author in Action',
  //   size: 'wide',
  // },

  // --- New wildlife captures (optimized) ---
  { src: '/images/gallery/animals1.jpg', title: 'Eyes of the Wild', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'large' },
  { src: '/images/gallery/animals2.jpg', title: 'Quiet Majesty', location: 'Ranthambore, India', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/animals3.jpg', title: 'The Open Plains', location: 'Serengeti, Tanzania', category: 'Mammals', size: 'wide' },
  { src: '/images/gallery/animals4.jpg', title: 'Stillness', location: 'Kaziranga, India', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/animals7.jpg', title: 'Wild Horizon', location: 'Bandhavgarh, India', category: 'Mammals', size: 'medium' },

  // --- Birds ---
  { src: '/images/gallery/owl.jpg', title: 'Night Watch', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/lilac-roller.jpg', title: 'Lilac-breasted Roller', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/bee-eater.jpg', title: 'Little Bee-eater', location: 'Serengeti, Tanzania', category: 'Birds', size: 'medium' },
  { src: '/images/gallery/roller.jpg', title: 'First Light Roller', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/stilt.jpg', title: 'Black-winged Stilt', location: 'Bharatpur, India', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/peacock.jpg', title: 'The Grand Display', location: 'Ranthambore, India', category: 'Birds', size: 'wide' },
  { src: '/images/gallery/bulbul.jpg', title: 'Red-vented Bulbul', location: 'Pune, India', category: 'Birds', size: 'medium' },
  { src: '/images/gallery/babbler.jpg', title: 'The Babbler', location: 'Gir Forest, India', category: 'Birds', size: 'wide' },

  // --- More mammals ---
  { src: '/images/gallery/spotted-deer.jpg', title: 'The Herd', location: 'Ranthambore, India', category: 'Mammals', size: 'wide' },
  { src: '/images/gallery/elephant-new.jpg', title: 'The Gentle Giant', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'large' },
  { src: '/images/gallery/zebra.jpg', title: 'Stripes of the Savanna', location: 'Serengeti, Tanzania', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/impala.jpg', title: 'Golden Impala', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'wide' },
  { src: '/images/gallery/baboons.jpg', title: 'Young Explorers', location: 'Lake Manyara, Tanzania', category: 'Mammals', size: 'tall' },

  // --- The author in the field ---
  { src: '/images/gallery/author1.jpg', title: 'In the Field', location: 'On Expedition', category: 'Author in Action', size: 'medium' },
  { src: '/images/gallery/author2.jpg', title: 'Behind the Lens', location: 'Maasai Mara, Kenya', category: 'Author in Action', size: 'large' },
  { src: '/images/gallery/author3.jpg', title: 'The Long Wait', location: 'On Location', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author4.jpg', title: 'Chasing Light', location: 'In the Wild', category: 'Author in Action', size: 'tall' },
  { src: '/images/gallery/author5.jpg', title: 'The Naturalist', location: 'On Expedition', category: 'Author in Action', size: 'tall' },
  { src: '/images/gallery/author6.jpg', title: 'Frames of Patience', location: 'In the Field', category: 'Author in Action', size: 'medium' },
  { src: '/images/gallery/author7.jpg', title: 'Into the Wilderness', location: 'On Location', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author8.jpg', title: 'The Storyteller', location: 'On Expedition', category: 'Author in Action', size: 'medium' },
];

const categories = ['All', 'Mammals', 'Birds', 'Landscapes', 'Author in Action'];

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
