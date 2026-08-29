import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import './Navbar.css';

interface NavbarProps {
  onNavigate: (section: string) => void;
  activeSection: string;
}

export default function Navbar({ onNavigate, activeSection }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { totalItems, setIsCartOpen } = useCart();
  const { isAuthenticated, user, openAuth, logout } = useAuth();
  const navigate = useNavigate();
  const firstName = (user?.full_name || user?.email || '').split(' ')[0];

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks: { id: string; label: string; route?: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'book', label: 'The Book' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'shop', label: 'Shop' },
    { id: 'voices', label: 'Voices' },
    { id: 'author', label: 'Author' },
    { id: 'contact', label: 'Contact' },
    { id: 'track', label: 'Track Order', route: '/account' },
  ];

  const handleNav = (id: string, route?: string) => {
    setMobileOpen(false);
    if (route) {
      navigate(route);       // route pages (e.g. Track Order -> My Orders)
      return;
    }
    onNavigate(id);          // homepage section scroll
  };

  return (
    <nav className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`} id="navbar">
      <div className="navbar__inner">
        {/* Logo */}
        <button className="navbar__logo" onClick={() => handleNav('home')}>
          <div className="navbar__logo-icon">
            <svg viewBox="0 0 40 40" width="40" height="40">
              <circle cx="20" cy="20" r="18" fill="none" stroke="#c8a951" strokeWidth="1.5" />
              <circle cx="20" cy="20" r="4" fill="#c8a951" />
            </svg>
          </div>
          <span className="navbar__logo-text">
          
            TentNo9
          </span>
        </button>

        {/* Desktop Navigation */}
        <ul className="navbar__links">
          {navLinks.map(link => (
            <li key={link.id}>
              <button
                className={`navbar__link ${activeSection === link.id ? 'navbar__link--active' : ''}`}
                onClick={() => handleNav(link.id, link.route)}
              >
                {link.label}
              </button>
            </li>
          ))}
        </ul>

        {/* Auth, Cart & Mobile Toggle */}
        <div className="navbar__actions">
          {isAuthenticated ? (
            <div className="navbar__account">
              <button
                className="navbar__account-name"
                title="View my orders"
                onClick={() => navigate('/account')}
              >
                Hi, {firstName}
              </button>
              <button className="navbar__auth-btn" onClick={logout}>Logout</button>
            </div>
          ) : (
            <button className="navbar__auth-btn" onClick={() => openAuth()} id="login-button">
              Login
            </button>
          )}

          <button
            className="navbar__cart-btn"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open cart"
            id="cart-button"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 01-8 0" />
            </svg>
            {totalItems > 0 && (
              <span className="navbar__cart-badge">{totalItems}</span>
            )}
          </button>

          <button
            className={`navbar__hamburger ${mobileOpen ? 'navbar__hamburger--open' : ''}`}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
            id="mobile-menu-toggle"
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <div className={`navbar__mobile ${mobileOpen ? 'navbar__mobile--open' : ''}`}>
        <ul className="navbar__mobile-links">
          {navLinks.map((link, i) => (
            <li key={link.id} style={{ transitionDelay: `${i * 0.05}s` }}>
              <button
                className={`navbar__mobile-link ${activeSection === link.id ? 'navbar__mobile-link--active' : ''}`}
                onClick={() => handleNav(link.id, link.route)}
              >
                {link.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
