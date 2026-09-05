import "./Footer.css";
import { Link } from "react-router-dom";

interface FooterProps {
  onNavigate: (section: string) => void;
}
import { FaInstagram, FaWhatsapp, FaYoutube, FaFacebookF, FaLinkedinIn, FaXTwitter } from "react-icons/fa6";

// TODO: replace the WhatsApp number once the client provides it.
const WHATSAPP_URL = "https://wa.me/919809807575";

export default function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <h3 className="footer__logo">
              TentNo9
            </h3>
            <p className="footer__desc">
              Premium Coffee Table Book.
              Breathing wilderness of India &amp; Africa.
            </p>
          </div>

          <div className="footer__links">
            <h4 className="footer__heading">Quick Links</h4>
            <ul>
              <li>
                <button onClick={() => onNavigate("home")}>Home</button>
              </li>
              <li>
                <button onClick={() => onNavigate("book")}>The Book</button>
              </li>
              <li>
                <button onClick={() => onNavigate("gallery")}>Gallery</button>
              </li>
              <li>
                <button onClick={() => onNavigate("shop")}>Shop</button>
              </li>
              <li>
                <button onClick={() => onNavigate("author")}>Author</button>
              </li>
              <li>
                <button onClick={() => onNavigate("contact")}>Contact</button>
              </li>
            </ul>
          </div>

          <div className="footer__newsletter">
            <h4 className="footer__heading">Newsletter</h4>
            <p className="footer__desc">
              Subscribe to receive field notes and new print releases.
            </p>
            <form
              className="footer__form"
              onSubmit={(e) => {
                e.preventDefault();
                alert("Subscribed!");
              }}
            >
              <input type="email" placeholder="Email address" required />
              <button type="submit">→</button>
            </form>
          </div>
        </div>

        <nav className="footer__legal" aria-label="Legal">
          <Link to="/policies">Policies</Link>
        </nav>

        <div className="footer__bottom">
          <p className="footer__copyright">
            &copy; {new Date().getFullYear()} TentNo9. All rights
            reserved.
          </p>
          <div className="footer__social">
            <a
              href="https://www.instagram.com/tentno9/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
            >
              <FaInstagram />
            </a>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
            >
              <FaWhatsapp />
            </a>

            <a
              href="https://www.facebook.com/profile.php?id=61590538935729"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <FaFacebookF />
            </a>

            <a
              href="https://www.youtube.com/channel/UCLQ63M5hOxiP4_dHFz7XztQ"

              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
            >
              <FaYoutube />
            </a>

            <a
              href="https://www.linkedin.com/in/tentno-9-153215417/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
            >
              <FaLinkedinIn />
            </a>

            <a
              href="https://x.com/Tentno9"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="X"
            >
              <FaXTwitter />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
