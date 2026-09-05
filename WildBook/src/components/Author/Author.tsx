import { useScrollAnimation } from '../../hooks/useScrollAnimation';
import { FaInstagram, FaWhatsapp, FaFacebookF, FaYoutube, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import './Author.css';

// TODO: replace the WhatsApp number once the client provides it (format: wa.me/<countrycode><number>, no +/spaces).
const WHATSAPP_URL = 'https://wa.me/91XXXXXXXXXX';

export default function Author() {
  const { ref, isVisible } = useScrollAnimation(0.1);

  const socialLinks = [
    { name: 'Instagram', Icon: FaInstagram, url: 'https://www.instagram.com/tentno9/' },
    { name: 'WhatsApp', Icon: FaWhatsapp, url: WHATSAPP_URL },
    { name: 'Facebook', Icon: FaFacebookF, url: 'https://www.facebook.com/profile.php?id=61590538935729' },
    { name: 'YouTube', Icon: FaYoutube, url: 'https://www.youtube.com/channel/UCLQ63M5hOxiP4_dHFz7XztQ' },
    { name: 'LinkedIn', Icon: FaLinkedinIn, url: 'https://www.linkedin.com/in/tentno-9-153215417/' },
    { name: 'X', Icon: FaXTwitter, url: 'https://x.com/Tentno9' },
  ];

  return (
    <section className="author section" id="author-section">
      <div className="glow-line" />
      <div className={`author__inner container fade-in ${isVisible ? 'visible' : ''}`} ref={ref}>
        {/* Author Photo */}
        <div className="author__image-wrapper">
          <img
            src="/images/author.jpeg"
            alt="Sanjay Rohida — Wildlife Photographer"
            className="author__image"
          />
        </div>

        {/* Author Content */}
        <div className="author__content">
          <span className="section-label">The Author</span>
          <h2 className="author__name">
            Sanjay  <em>Rohida.</em>
          </h2>
          <p className="author__tagline">
            Entrepreneur · Wildlife Conservation Advocate · Singer · Philanthropist
          </p>

          <div className="author__bio">
            <p>
              Sanjay Rohida is the Founder of <em>Aryans Properties</em>, a leading
              corporate real estate consultancy with over three decades of experience
              in commercial real estate. A successful entrepreneur, he has facilitated
              transactions exceeding 15 million square feet servicing over 1000 multinational
              corporates and reputed Indian companies.
            </p>
            <p>
              Beyond business, Sanjay is a wildlife enthusiast, photographer, conservation
              supporter, amateur singer, and founder of <em>Nirvana Musical Group</em>. He
              is also a committed philanthropist, leading community initiatives through the
              Rotary Club of Chandivali Mumbai, the Nirvana Foundation, and the annual Daan
              Utsav Grain Collection Drive supporting tribal families in rural Maharashtra.
            </p>
            <p>
              At present, he is a member at the Rotary Club of Mumbai Parleshwar.
            </p>
            <p className="author__quote">
              <em>“Life is one, live it to the fullest.”</em>
            </p>
          </div>

          <div className="author__social">
            {socialLinks.map((link, index) => (
              <a
                key={index}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="author__social-link"
                title={link.name}
                aria-label={link.name}
              >
                <link.Icon />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
