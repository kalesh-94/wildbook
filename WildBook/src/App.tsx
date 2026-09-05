import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import './App.css';
import { maybeStartWelcomeTour, startWelcomeTour } from './tour/welcomeTour';

import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import AuthModal from './components/Auth/AuthModal';
import ResetPassword from './components/Auth/ResetPassword';
import MyOrders from './components/Account/MyOrders';
import MyProfile from './components/Account/MyProfile';
import LegalPage from './components/Legal/LegalPage';
import Loader from './components/Loader/Loader';
import Navbar from './components/Navbar/Navbar';
import Hero from './components/Hero/Hero';
import AboutBook from './components/AboutBook/AboutBook';
import BookShowcase from './components/BookShowcase/BookShowcase';
import Gallery from './components/Gallery/Gallery';
import Testimonials from './components/Testimonials/Testimonials';
import Shop from './components/Shop/Shop';
import Author from './components/Author/Author';
import Contact from './components/Contact/Contact';
import Footer from './components/Footer/Footer';
import Cart from './components/Cart/Cart';
import FloatingWhatsApp from './components/FloatingWhatsApp/FloatingWhatsApp';
import Checkout from './components/Checkout/Checkout';
import AdminLogin from './components/Admin/AdminLogin';
import AdminDashboard from './components/Admin/AdminDashboard';

// Show the intro loader only once per session — not when navigating back to home
// from checkout/cart (which re-mounts this layout). Resets on a full page reload.
let loaderShownThisSession = false;

function MainLayout() {
  const [loading, setLoading] = useState(() => !loaderShownThisSession);
  const [activeSection, setActiveSection] = useState('home');

  // Start the Welcome Tour on the first visit, once the loader is gone and the
  // sections are on screen. `?tour=1` in the URL always replays it (handy for testing).
  useEffect(() => {
    if (loading) return;
    const force = new URLSearchParams(window.location.search).get('tour') === '1';
    const timer = setTimeout(() => {
      if (force) startWelcomeTour();
      else maybeStartWelcomeTour();
    }, 900);
    return () => clearTimeout(timer);
  }, [loading]);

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
      // At the very bottom, force the last section active (it may be short).
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2) {
        current = ids[ids.length - 1];
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavigate = (sectionId: string) => {
    setActiveSection(sectionId);
    const element = document.getElementById(`${sectionId}-section`);
    if (element) {
      const navHeight = 80;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.scrollY - navHeight;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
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
          <BookShowcase />
          <Gallery />
          <Shop />
          <Testimonials />
          <Author />
          <Contact />
        </main>

        <Footer onNavigate={handleNavigate} />
        <Cart />
      </div>
      <FloatingWhatsApp />
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Routes>
          <Route path="/" element={<MainLayout />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/account" element={<MyOrders />} />
          <Route path="/profile" element={<MyProfile />} />
          {/* Legal / policy pages — one consolidated page; named routes scroll to their section */}
          <Route path="/policies" element={<LegalPage />} />
          <Route path="/privacy" element={<LegalPage slug="privacy" />} />
          <Route path="/terms" element={<LegalPage slug="terms" />} />
          <Route path="/refund-cancellation" element={<LegalPage slug="refund" />} />
          <Route path="/shipping" element={<LegalPage slug="shipping" />} />
          {/* Old guest track page retired -> use the logged-in My Orders tracking */}
          <Route path="/track" element={<Navigate to="/account" replace />} />
          <Route path="/admin" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
        </Routes>
        {/* Global auth modal — opened from Navbar / checkout gate */}
        <AuthModal />
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
