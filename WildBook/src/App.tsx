import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

import LegalPage from './components/Legal/LegalPage';
import Loader from './components/Loader/Loader';
import Navbar from './components/Navbar/Navbar';
import Hero from './components/Hero/Hero';
import AboutBook from './components/AboutBook/AboutBook';
import Gallery from './components/Gallery/Gallery';
import Testimonials from './components/Testimonials/Testimonials';
import Shop from './components/Shop/Shop';
import Author from './components/Author/Author';
import Contact from './components/Contact/Contact';
import Footer from './components/Footer/Footer';
import FloatingWhatsApp from './components/FloatingWhatsApp/FloatingWhatsApp';
import Checkout from './components/Checkout/Checkout';
import TrackOrder from './components/Track/TrackOrder';

// Admin pages load on demand, so visitors never download admin-only code
// (e.g. the drag-and-drop library used for ordering reviews).
const AdminLogin = lazy(() => import('./components/Admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./components/Admin/AdminDashboard'));
const adminFallback = <div className="container section"><p>Loading…</p></div>;

// Show the intro loader only once per session — not when navigating back to home
// from checkout/cart (which re-mounts this layout). Resets on a full page reload.
let loaderShownThisSession = false;

function MainLayout() {
  const [loading, setLoading] = useState(() => !loaderShownThisSession);
  const [activeSection, setActiveSection] = useState('home');

  // Scrollspy — keep the navbar highlight in sync with the section in view.
  useEffect(() => {
    const ids = ['home', 'book', 'gallery', 'shop', 'voices', 'author', 'contact'];
    const onScroll = () => {
      const line = 100; // just below the fixed navbar
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(`${id}-section`);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      if (window.scrollY < 4) {
        // At the very top we're always on Home — guards against the sections
        // being bunched near the top before images/layout settle on load
        // (which otherwise made the loop pick the last section, Contact).
        current = ids[0];
      } else if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2) {
        // At the very bottom, force the last section active (it may be short).
        current = ids[ids.length - 1];
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const reaimTimer = useRef<number | undefined>(undefined);

  const handleNavigate = (sectionId: string) => {
    setActiveSection(sectionId);
    const element = document.getElementById(`${sectionId}-section`);
    if (element) {
      const navHeight = 80;
      const targetTop = () => element.getBoundingClientRect().top + window.scrollY - navHeight;

      window.scrollTo({
        top: targetTop(),
        behavior: 'smooth'
      });

      // Lazy-loaded gallery photos grow as the smooth scroll passes them, pushing
      // later sections (Reviews, Author, Contact) down — so for a few seconds keep
      // re-aiming whenever the target moves. Stops early if the visitor scrolls.
      window.clearInterval(reaimTimer.current);
      const stop = () => window.clearInterval(reaimTimer.current);
      ['wheel', 'touchstart', 'keydown'].forEach((ev) =>
        window.addEventListener(ev, stop, { once: true, passive: true })
      );
      let lastTarget = targetTop();
      let ticks = 0;
      reaimTimer.current = window.setInterval(() => {
        const t = targetTop();
        if (Math.abs(t - lastTarget) > 1) {
          window.scrollTo({ top: t, behavior: 'smooth' });
          lastTarget = t;
        }
        if (++ticks >= 33) stop(); // ~5s
      }, 150);
    }
  };

  return (
    <>
      {loading && <Loader onComplete={() => { loaderShownThisSession = true; setLoading(false); }} />}
      <div className={`app-container ${loading ? 'overflow-hidden' : ''}`}>
        <Navbar onNavigate={handleNavigate} activeSection={activeSection} />
        
        <main>
          <Hero onNavigate={handleNavigate} />
          <AboutBook />
          <Gallery />
          <Shop />
          <Testimonials />
          <Author />
          <Contact />
        </main>

        <Footer onNavigate={handleNavigate} />
      </div>
      <FloatingWhatsApp />
    </>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />} />
      <Route path="/checkout" element={<Checkout />} />
      {/* Legal / policy pages — one consolidated page; named routes scroll to their section */}
      <Route path="/policies" element={<LegalPage />} />
      <Route path="/privacy" element={<LegalPage slug="privacy" />} />
      <Route path="/terms" element={<LegalPage slug="terms" />} />
      <Route path="/refund-cancellation" element={<LegalPage slug="refund" />} />
      <Route path="/shipping" element={<LegalPage slug="shipping" />} />
      {/* Public order tracking — phone-based, no login */}
      <Route path="/track" element={<TrackOrder />} />
      {/* Retired customer account routes -> home (kept as redirects so old links don't 404) */}
      <Route path="/account" element={<Navigate to="/" replace />} />
      <Route path="/profile" element={<Navigate to="/" replace />} />
      <Route path="/reset-password" element={<Navigate to="/" replace />} />
      {/* Admin — auth REQUIRED (separate from customers) */}
      <Route path="/admin" element={<Suspense fallback={adminFallback}><AdminLogin /></Suspense>} />
      <Route path="/admin/dashboard" element={<Suspense fallback={adminFallback}><AdminDashboard /></Suspense>} />
    </Routes>
  );
}

export default App;
