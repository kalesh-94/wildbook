import { useEffect } from 'react';
import './Lightbox.css';

interface LightboxProps {
  image: { src: string; title: string; location: string } | null;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export default function Lightbox({ image, onClose, onPrev, onNext }: LightboxProps) {
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    if (image) {
      document.addEventListener('keydown', handleKeydown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeydown);
      document.body.style.overflow = '';
    };
  }, [image, onClose, onPrev, onNext]);

  if (!image) return null;

  return (
    <div className="lightbox" onClick={onClose} id="lightbox">
      <div className="lightbox__content" onClick={e => e.stopPropagation()}>
        <button className="lightbox__close" onClick={onClose} aria-label="Close lightbox">
          ✕
        </button>
        <button className="lightbox__nav lightbox__nav--prev" onClick={onPrev} aria-label="Previous image">
          ‹
        </button>
        <img src={image.src} alt={image.title} className="lightbox__image" />
        <button className="lightbox__nav lightbox__nav--next" onClick={onNext} aria-label="Next image">
          ›
        </button>
        <div className="lightbox__info">
          <span className="lightbox__title">{image.title}</span>
          <span className="lightbox__location">{image.location}</span>
        </div>
      </div>
    </div>
  );
}
