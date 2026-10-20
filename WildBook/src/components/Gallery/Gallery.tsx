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
  { src: '/images/gallery/animals2.jpg', title: 'Quiet Majesty', location: 'Ranthambore, India', category: 'Birds', size: 'medium' },
  { src: '/images/gallery/animals3.jpg', title: 'The Open Plains', location: 'Serengeti, Tanzania', category: 'Mammals', size: 'wide' },
  { src: '/images/gallery/animals4.jpg', title: 'Stillness', location: 'Kaziranga, India', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/animals7.jpg', title: 'Wild Horizon', location: 'Bandhavgarh, India', category: 'Birds', size: 'medium' },

  // --- Birds ---
  { src: '/images/gallery/owl.jpg', title: 'Night Watch', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/lilac-roller.jpg', title: 'Lilac-breasted Roller', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/bee-eater.jpg', title: 'Little Bee-eater', location: 'Serengeti, Tanzania', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/roller.jpg', title: 'First Light Roller', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/stilt.jpg', title: 'Black-winged Stilt', location: 'Bharatpur, India', category: 'Birds', size: 'tall' },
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

  // --- New feedback images (added Sep 2026) ---
  // Mammals
  { src: '/images/gallery/lions-pair.jpg', title: "The Pride's Bond", location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'wide' },
  { src: '/images/gallery/leopard.jpg', title: 'The Watchful Eye', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/black-rhino.jpg', title: 'The Black Rhino', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'wide' },
  { src: '/images/gallery/hyena.jpg', title: 'The Opportunist', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'tall' },
  { src: '/images/gallery/hippo.jpg', title: 'River Guardian', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/buffalo.jpg', title: 'Old Warrior', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/baboon-tree.jpg', title: 'The Climber', location: 'Serengeti, Tanzania', category: 'Mammals', size: 'tall' },
  { src: '/images/gallery/dikdik.jpg', title: 'The Smallest Antelope', location: 'Serengeti, Tanzania', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/giraffe.jpg', title: 'Above the Canopy', location: 'Kapama, South Africa', category: 'Mammals', size: 'tall' },
  { src: '/images/gallery/jackal.jpg', title: 'Black-backed Jackal', location: 'Serengeti, Tanzania', category: 'Mammals', size: 'medium' },
  { src: '/images/gallery/lion-male.jpg', title: "The King's Walk", location: 'Madikwe, South Africa', category: 'Mammals', size: 'tall' },
  { src: '/images/gallery/warthogs.jpg', title: 'Warthog Siblings', location: 'Maasai Mara, Kenya', category: 'Mammals', size: 'wide' },
  { src: '/images/gallery/wildebeest.jpg', title: 'The Great Migration', location: 'Serengeti, Tanzania', category: 'Mammals', size: 'wide' },
  // Birds
  { src: '/images/gallery/egyptian-goose.jpg', title: 'Egyptian Goose', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/grey-heron.jpg', title: 'Grey Heron', location: 'Maasai Mara, Kenya', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/hornbill.jpg', title: 'Yellow-billed Hornbill', location: 'Kapama, South Africa', category: 'Birds', size: 'medium' },
  { src: '/images/gallery/guineafowl.jpg', title: 'Helmeted Guineafowl', location: 'Madikwe, South Africa', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/perched-bird.jpg', title: 'Perched at First Light', location: 'Madikwe, South Africa', category: 'Birds', size: 'tall' },
  { src: '/images/gallery/superb-starling.jpg', title: 'Superb Starling', location: 'Serengeti, Tanzania', category: 'Birds', size: 'tall' },
  // Author in Action
  { src: '/images/gallery/author9.jpg', title: 'Beside the Mara', location: 'On Expedition', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author10.jpg', title: 'Weight of the Wild', location: 'On Expedition', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author11.jpg', title: 'The Long View', location: 'On Location', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author12.jpg', title: 'By the Hippo Pool', location: 'Maasai Mara, Kenya', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author13.jpg', title: 'Touchdown in the Mara', location: 'Maasai Mara, Kenya', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author14.jpg', title: 'With the Maasai', location: 'Maasai Mara, Kenya', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author15.jpg', title: 'Up the Kopje', location: 'Serengeti, Tanzania', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author16.jpg', title: 'Sunset on the Plains', location: 'Maasai Mara, Kenya', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author17.jpg', title: 'The Vantage Point', location: 'Serengeti, Tanzania', category: 'Author in Action', size: 'wide' },
  { src: '/images/gallery/author18.jpg', title: 'Among the Hippos', location: 'Maasai Mara, Kenya', category: 'Author in Action', size: 'wide' },
];

const categories = ['All', 'Mammals', 'Birds', 'Author in Action'];

// Photos shown for a single category before "See More".
const PREVIEW_COUNT = 3;

// Photos shown on "All" before "See More" — one per category.
const FEATURED_SRCS = [
  '/images/gallery/animals4.jpg', // Mammals — tiger
  '/images/gallery/animals2.jpg', // Birds — kingfisher
  '/images/gallery/author1.jpg',  // Author in Action
];

export default function Gallery() {
  const { ref, isVisible } = useScrollAnimation(0.05);
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const filteredImages =
    activeCategory === 'All'
      ? galleryImages
      : galleryImages.filter(img => img.category === activeCategory);

  // Only a small preview renders until "See More", so the page stays light on
  // first load (hidden photos aren't downloaded at all). On "All" the preview
  // shows the featured photo from each category.
  const visibleImages = showAll
    ? filteredImages
    : activeCategory === 'All'
    ? FEATURED_SRCS.flatMap(src => galleryImages.filter(img => img.src === src))
    : filteredImages.slice(0, PREVIEW_COUNT);
  const hasMore = filteredImages.length > visibleImages.length;

  const showLess = () => {
    setShowAll(false);
    setLightboxIndex(null);
    // Bring the visitor back up to the (now short) gallery instead of leaving
    // them far down the page.
    const section = document.getElementById('gallery-section');
    if (section) {
      const navHeight = 80;
      window.scrollTo({
        top: section.getBoundingClientRect().top + window.scrollY - navHeight,
        behavior: 'smooth',
      });
    }
  };

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);

  const nextImage = useCallback(() => {
    setLightboxIndex(prev =>
      prev !== null ? (prev + 1) % visibleImages.length : null
    );
  }, [visibleImages.length]);

  const prevImage = useCallback(() => {
    setLightboxIndex(prev =>
      prev !== null ? (prev - 1 + visibleImages.length) % visibleImages.length : null
    );
  }, [visibleImages.length]);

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

        {/* Masonry Grid (a single tidy row while showing the preview) */}
        <div className={`gallery__grid ${showAll ? '' : 'gallery__grid--preview'}`}>
          {visibleImages.map((image, index) => (
            <div
              key={`${image.src}-${index}`}
              className={`gallery__item gallery__item--${image.size}`}
              onClick={() => openLightbox(index)}
            >
              <img
                src={image.src}
                alt={image.title}
                loading="lazy"
                decoding="async"
                className="gallery__image"
              />
            </div>
          ))}
        </div>

        {(hasMore || showAll) && (
          <div className="gallery__more">
            {showAll ? (
              <button type="button" className="btn btn-outline" onClick={showLess}>
                Show Less
              </button>
            ) : (
              <button type="button" className="btn btn-outline" onClick={() => setShowAll(true)}>
                See More
              </button>
            )}
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <Lightbox
          image={visibleImages[lightboxIndex]}
          onClose={closeLightbox}
          onPrev={prevImage}
          onNext={nextImage}
        />
      )}
    </section>
  );
}
