import { useRef, useState, useEffect, useCallback } from 'react';
import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import { API_URL } from '../../config';
import './Testimonials.css';

type Review = { quote: string; name: string; role: string; avatar: string; rating: number };

// Shown if the API returns nothing or is unreachable — preserves the original design.
const fallbackTestimonials: Review[] = [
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

// Long reviews are clamped to a few lines so cards stay a tidy, equal size;
// "Read more" opens the full review in a popup instead of growing the card.
function ReviewQuote({ text, onReadMore }: { text: string; onReadMore: () => void }) {
  const ref = useRef<HTMLQuoteElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    document.fonts?.ready.then(check);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  return (
    <div className="testimonials__quote-wrap">
      <blockquote ref={ref} className="testimonials__quote testimonials__quote--clamped">
        {text}
      </blockquote>
      {overflows && (
        <button
          type="button"
          className="testimonials__read-more"
          aria-haspopup="dialog"
          onClick={(e) => {
            e.stopPropagation();
            onReadMore();
          }}
        >
          Read more
        </button>
      )}
    </div>
  );
}

export default function Testimonials() {
  const { ref, isVisible } = useScrollAnimation(0.1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [testimonials, setTestimonials] = useState<Review[]>(fallbackTestimonials);
  const trackRef = useRef<HTMLDivElement>(null);

  // Manual carousel: scroll the track one card left/right on button click.
  const scrollByCard = (dir: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector('.testimonials__card') as HTMLElement | null;
    const amount = card ? card.offsetWidth + 24 : track.clientWidth * 0.85;
    track.scrollBy({ left: dir * amount, behavior: 'smooth' });
  };

  // "Add your Voice" modal + form state
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [form, setForm] = useState({ name: '', role: '', quote: '', rating: 5 });
  // Review shown in full in the "Read more" popup.
  const [openReview, setOpenReview] = useState<Review | null>(null);

  const loadTestimonials = useCallback(() => {
    fetch(`${API_URL}/api/testimonials`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: any[]) => {
        if (!Array.isArray(data) || data.length === 0) return;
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
  }, []);

  // Refetch on tab focus so admin add/remove reviews show without a manual reload.
  useEffect(() => {
    loadTestimonials();
    const onFocus = () => loadTestimonials();
    const onVisible = () => { if (document.visibilityState === 'visible') loadTestimonials(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadTestimonials]);

  // Close the modals on Escape for accessibility.
  useEffect(() => {
    if (!showForm && !openReview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowForm(false);
        setOpenReview(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showForm, openReview]);

  const openForm = () => {
    setFormError(null);
    setShowForm(true);
  };

  // Once there are more than 4 voices, lay them out as a moving marquee strip
  // so the section never looks crowded. At 4 or fewer, keep the static grid.
  const isMarquee = testimonials.length > 4;

  // Stars sit beside the quote mark, so a long name/role can't push them out of the card.
  const renderCardTop = (testimonial: Review) => (
    <div className="testimonials__card-top">
      <div className="testimonials__quote-icon">❝</div>
      <div className="stars">
        {[...Array(testimonial.rating)].map((_, i) => (
          <span key={i} className="star">★</span>
        ))}
      </div>
    </div>
  );

  const renderAuthor = (testimonial: Review) => (
    <div className="testimonials__author">
      <img src={testimonial.avatar} alt={testimonial.name} className="testimonials__avatar" />
      <div className="testimonials__author-info">
        <span className="testimonials__name">{testimonial.name}</span>
        <span className="testimonials__role">{testimonial.role}</span>
      </div>
    </div>
  );

  const renderCard = (testimonial: Review, index: number, marquee: boolean, dup = false) => (
    <div
      key={`${dup ? 'dup-' : ''}${index}`}
      className={`testimonials__card ${
        marquee
          ? 'testimonials__card--marquee'
          : index === activeIndex
          ? 'testimonials__card--active'
          : ''
      }`}
      onClick={marquee ? undefined : () => setActiveIndex(index)}
      aria-hidden={dup || undefined}
    >
      {renderCardTop(testimonial)}
      <ReviewQuote text={testimonial.quote} onReadMore={() => setOpenReview(testimonial)} />
      {renderAuthor(testimonial)}
    </div>
  );

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const name = form.name.trim();
    const role = form.role.trim();
    const quote = form.quote.trim();

    if (!name || quote.length < 4) {
      setFormError('Please add your name and a short review (at least a few words).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/testimonials`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, role: role || null, quote, rating: form.rating }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setForm({ name: '', role: '', quote: '', rating: 5 });
        setShowForm(false);
        setJustSubmitted(true);
        loadTestimonials();
        setTimeout(() => setJustSubmitted(false), 4500);
      } else {
        const detail =
          typeof data.detail === 'string'
            ? data.detail
            : 'Could not submit your review. Please try again.';
        setFormError(detail);
      }
    } catch {
      setFormError('Could not reach the server. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="testimonials section" id="voices-section">
      <div className={`testimonials__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        <div className="testimonials__header">
          <span className="section-label">Reader Reviews</span>
          <h2 className="section-title">
            What readers <em>are saying</em>
          </h2>
          <button type="button" className="btn btn-primary testimonials__add-btn" onClick={openForm}>
            <span className="testimonials__add-icon">＋</span> Add your Review
          </button>
        </div>

        {/* Testimonial Cards — static grid up to 4, manual carousel beyond that */}
        {isMarquee ? (
          <div className="testimonials__carousel">
            <div className="testimonials__carousel-track" ref={trackRef}>
              {testimonials.map((t, i) => renderCard(t, i, true, false))}
            </div>
            <div className="testimonials__carousel-nav">
              <button
                type="button"
                className="testimonials__nav-btn"
                onClick={() => scrollByCard(-1)}
                aria-label="Previous reviews"
              >
                ‹
              </button>
              <button
                type="button"
                className="testimonials__nav-btn"
                onClick={() => scrollByCard(1)}
                aria-label="Next reviews"
              >
                ›
              </button>
            </div>
          </div>
        ) : (
          <div className="testimonials__grid">
            {testimonials.map((t, i) => renderCard(t, i, false, false))}
          </div>
        )}
      </div>

      {/* Success toast */}
      {justSubmitted && (
        <div className="testimonials__toast" role="status">
          <span className="testimonials__toast-check">✓</span>
          Thank you! Your review is now live.
        </div>
      )}

      {/* Full-review popup ("Read more") */}
      {openReview && (
        <div className="testimonials__modal-overlay" onClick={() => setOpenReview(null)}>
          <div
            className="testimonials__modal testimonials__modal--review"
            role="dialog"
            aria-modal="true"
            aria-label={`Review by ${openReview.name}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="testimonials__modal-close"
              aria-label="Close"
              onClick={() => setOpenReview(null)}
            >
              ×
            </button>
            {renderCardTop(openReview)}
            <div className="testimonials__quote-wrap">
              <blockquote className="testimonials__quote">{openReview.quote}</blockquote>
            </div>
            {renderAuthor(openReview)}
          </div>
        </div>
      )}

      {/* Add-review modal */}
      {showForm && (
        <div className="testimonials__modal-overlay" onClick={() => setShowForm(false)}>
          <div
            className="testimonials__modal"
            role="dialog"
            aria-modal="true"
            aria-label="Add your review"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="testimonials__modal-close"
              aria-label="Close"
              onClick={() => setShowForm(false)}
            >
              ×
            </button>
            <span className="section-label">Reader Reviews</span>
            <h3 className="testimonials__modal-title">Share your <em>experience</em></h3>
            <p className="testimonials__modal-sub">
              Tell fellow readers what this book meant to you.
            </p>

            <form className="testimonials__form" onSubmit={handleSubmitReview}>
              <div className="form-group">
                <label htmlFor="review-name">Your Name</label>
                <input
                  id="review-name"
                  type="text"
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Aarti Menon"
                  required
                />
              </div>

              <div className="form-group">
                <label>Your Rating</label>
                <div className="testimonials__rating-input" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      key={n}
                      className={`testimonials__rating-star ${n <= form.rating ? 'is-filled' : ''}`}
                      aria-label={`${n} star${n > 1 ? 's' : ''}`}
                      aria-pressed={n === form.rating}
                      onClick={() => setForm({ ...form, rating: n })}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="review-quote">Your Review</label>
                <textarea
                  id="review-quote"
                  rows={4}
                  maxLength={1000}
                  value={form.quote}
                  onChange={(e) => setForm({ ...form, quote: e.target.value })}
                  placeholder="What did you love about the book?"
                  required
                />
              </div>

              {formError && (
                <p className="testimonials__form-error" role="alert">{formError}</p>
              )}

              <button type="submit" className="btn btn-primary testimonials__form-submit" disabled={submitting}>
                {submitting ? 'Submitting…' : <>Post my Review <span className="arrow">→</span></>}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
