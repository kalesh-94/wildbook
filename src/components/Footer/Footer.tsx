import './Footer.css';

interface FooterProps {
  onNavigate: (section: string) => void;
}

export default function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <h3 className="footer__logo">Echoes <em>of the</em> Wild</h3>
            <p className="footer__desc">
              Twelve years. Twenty-seven national parks. 220 photographs from the breathing wilderness of India.
            </p>
          </div>
          
          <div className="footer__links">
            <h4 className="footer__heading">Quick Links</h4>
            <ul>
              <li><button onClick={() => onNavigate('home')}>Home</button></li>
              <li><button onClick={() => onNavigate('book')}>The Book</button></li>
              <li><button onClick={() => onNavigate('gallery')}>Gallery</button></li>
              <li><button onClick={() => onNavigate('shop')}>Shop</button></li>
              <li><button onClick={() => onNavigate('author')}>Author</button></li>
              <li><button onClick={() => onNavigate('contact')}>Contact</button></li>
            </ul>
          </div>
          
          <div className="footer__newsletter">
            <h4 className="footer__heading">Newsletter</h4>
            <p className="footer__desc">Subscribe to receive field notes and new print releases.</p>
            <form className="footer__form" onSubmit={(e) => { e.preventDefault(); alert('Subscribed!')}}>
              <input type="email" placeholder="Email address" required />
              <button type="submit">→</button>
            </form>
          </div>
        </div>
        
        <div className="footer__bottom">
          <p className="footer__copyright">
            &copy; {new Date().getFullYear()} Echoes of the Wild. All rights reserved.
          </p>
          <div className="footer__social">
            <a href="#" aria-label="Instagram">IG</a>
            <a href="#" aria-label="YouTube">YT</a>
            <a href="#" aria-label="Facebook">FB</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
