import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import './Author.css';

export default function Author() {
  const { ref, isVisible } = useScrollAnimation(0.1);

  const socialLinks = [
    { name: 'Instagram', icon: '📷', url: '#' },
    { name: 'YouTube', icon: '▶️', url: '#' },
    { name: 'Facebook', icon: '📘', url: '#' },
    { name: 'LinkedIn', icon: '💼', url: '#' },
  ];

  return (
    <section className="author section" id="author-section">
      <div className="glow-line" />
      <div className={`author__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        {/* Author Photo */}
        <div className="author__image-wrapper">
          <img
            src="public\images\author.jpeg"
            alt="Sanjay Rohida — Wildlife Photographer"
            className="author__image"
          />
          <div className="author__social">
            {socialLinks.map((link, index) => (
              <a
                key={index}
                href={link.url}
                className="author__social-link"
                title={link.name}
                aria-label={link.name}
              >
                {link.icon}
              </a>
            ))}
          </div>
        </div>

        {/* Author Content */}
        <div className="author__content">
          <span className="section-label">The Author</span>
          <h2 className="author__name">
            Sanjay  <em>Rohida.</em>
          </h2>
          <p className="author__tagline">
            Photographer · Naturalist · Quiet trespasser of the wild.
          </p>

          <div className="author__bio">
            <p>
              Sanjay has spent the last fifteen years in the company of tigers,
              elephants, and snow leopards — chasing not the kill or the
              spectacle, but the quiet, ordinary miracle of wild lives unfolding
              without an audience.
            </p>
            <p>
              A graduate of the National Institute of Design, his work has been
              featured in <em>National Geographic Traveller</em>,{' '}
              <em>Sanctuary Asia</em>, and exhibited at the India Habitat Centre
              and the Royal Geographical Society in London. Echoes of the Wild is
              his second book, and his most personal.
            </p>
            <p>
              He lives between Delhi and a small forest cottage in Pench, where he
              writes, edits, and waits for the next bird to surprise him through
              the window.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
