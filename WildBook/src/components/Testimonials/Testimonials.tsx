import { useState, useEffect } from 'react';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import { API_URL } from '../../config';
import './Testimonials.css';

// Shown if the API returns nothing or is unreachable — preserves the original design.
const fallbackTestimonials = [
  {
    quote: '"The deep forest greens, the dust, the silence — somehow it all leaps off the page. Cinematic."',
    name: 'Priya Nair',
    role: 'Travel Blogger',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=100&h=100&fit=crop&crop=face',
    rating: 5,
  },
  {
    quote: '"Every photograph tells a story that words alone could never capture. This book is a masterpiece of patience and light."',
    name: 'Rajesh Sharma',
    role: 'Wildlife Conservationist',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=face',
    rating: 5,
  },
  {
    quote: '"I\'ve gifted this to everyone I know who loves nature. The print quality alone is worth twice the price."',
    name: 'Meera Desai',
    role: 'Photographer',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop&crop=face',
    rating: 5,
  },
  {
    quote: '"A deeply personal and moving journey through India\'s wilderness. The field notes add such intimate context."',
    name: 'Arjun Patel',
    role: 'Nature Enthusiast',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop&crop=face',
    rating: 5,
  },
];

export default function Testimonials() {
  const { ref, isVisible } = useScrollAnimation(0.1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [testimonials, setTestimonials] = useState(fallbackTestimonials);

  // Refetch on tab focus so admin add/remove reviews show without a manual reload.
  useEffect(() => {
    let cancelled = false;
    const loadTestimonials = () => {
      fetch(`${API_URL}/api/testimonials`)
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data: any[]) => {
          if (cancelled || !Array.isArray(data) || data.length === 0) return;
          setTestimonials(
            data.map((t) => ({
              quote: t.quote,
              name: t.name,
              role: t.role || '',
              // Fall back to a generated initials avatar when none is provided.
              avatar:
                t.avatar_url ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(t.name)}&background=1d2a24&color=c8a951&size=88`,
              rating: t.rating || 5,
            }))
          );
        })
        .catch(() => {
          /* keep fallback testimonials */
        });
    };
    loadTestimonials();
    const onFocus = () => loadTestimonials();
    const onVisible = () => { if (document.visibilityState === 'visible') loadTestimonials(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return (
    <section className="testimonials section" id="voices-section">
      <div className={`testimonials__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        <div className="testimonials__header">
          <span className="section-label">Reader Voices</span>
          <h2 className="section-title">
            What readers <em>are saying</em>
          </h2>
        </div>

        {/* Testimonial Cards */}
        <div className="testimonials__grid">
          {testimonials.map((testimonial, index) => (
            <div
              key={index}
              className={`testimonials__card ${index === activeIndex ? 'testimonials__card--active' : ''}`}
              onClick={() => setActiveIndex(index)}
            >
              <div className="testimonials__quote-icon">❝</div>
              <blockquote className="testimonials__quote">
                {testimonial.quote}
              </blockquote>
              <div className="testimonials__author">
                <img
                  src={testimonial.avatar}
                  alt={testimonial.name}
                  className="testimonials__avatar"
                />
                <div className="testimonials__author-info">
                  <span className="testimonials__name">{testimonial.name}</span>
                  <span className="testimonials__role">{testimonial.role}</span>
                </div>
                <div className="stars">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <span key={i} className="star">★</span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
