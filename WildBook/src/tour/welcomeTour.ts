import { driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import './welcomeTour.css';

// Shown once on a visitor's first visit (remembered in localStorage).
const TOUR_KEY = 'welcome_tour_seen';

const steps: DriveStep[] = [
  {
    popover: {
      title: 'Welcome to Wildlife',
      description:
        'Take a quick interactive tour to see how to buy the book, explore the gallery and reader reviews, and place a bulk order. It only takes about a minute.',
      popoverClass: 'tour-welcome',
      showButtons: ['close'], // default Next/Back hidden; custom buttons added below
    },
  },
  {
    element: '.shop__actions',
    onHighlightStarted: (el) => {
      el?.classList.add('tour-glow');
    },
    onDeselected: (el) => {
      el?.classList.remove('tour-glow');
    },
    popover: {
      title: '1. Buy the Book',
      description:
        'Choose your quantity, then tap <b>Add to Cart</b> or <b>Buy Now</b>. It’s a signed First Edition, delivered to your door.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '#cart-button',
    onHighlightStarted: (el) => {
      el?.classList.add('tour-glow');
    },
    onDeselected: (el) => {
      el?.classList.remove('tour-glow');
    },
    popover: {
      title: 'Your Cart',
      description:
        'Your items collect here. Open the cart and hit <b>Proceed to Checkout</b> to pay securely (UPI, cards, net banking).',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '#book-section',
    popover: {
      title: 'About the Book',
      description: 'The story behind the book and the fourteen-year journey that inspired it.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '#gallery-section',
    popover: {
      title: 'Wildlife Gallery',
      description: 'A glimpse of the photographs — filter by category and click any image to view it full-screen.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '#voices-section',
    popover: {
      title: 'Reader Reviews',
      description: 'See what readers are saying about the book.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '#author-section',
    popover: {
      title: 'The Author',
      description: 'Meet the author and follow along on social media.',
      side: 'top',
      align: 'center',
    },
  },
  {
    element: '#subject',
    popover: {
      title: 'Bulk Orders & Enquiries',
      description:
        'Ordering in bulk, or have a question? Select <b>“Bulk Order”</b> here, write your message below, and send — we’ll get back to you.',
      side: 'top',
      align: 'start',
    },
  },
];

let activeDriver: ReturnType<typeof driver> | undefined;

function buildTour() {
  activeDriver = driver({
    showProgress: true,
    allowClose: true, // ✕ button + click-outside + Esc all skip the tour
    overlayColor: 'rgba(6, 10, 8, 0.78)',
    stagePadding: 6,
    stageRadius: 8,
    nextBtnText: 'Next →',
    prevBtnText: '← Back',
    doneBtnText: 'Finish',
    progressText: '{{current}} of {{total}}',
    steps,
    // First card: inject custom "Skip for now" / "Take the Tour" buttons.
    onPopoverRender: (popover, opts) => {
      if (opts.state.activeIndex !== 0) return;
      if (popover.footerButtons.querySelector('.tour-welcome-take')) return;

      const skip = document.createElement('button');
      skip.type = 'button';
      skip.textContent = 'Skip for now';
      skip.className = 'driver-popover-prev-btn tour-welcome-skip';
      skip.onclick = () => activeDriver?.destroy();

      const take = document.createElement('button');
      take.type = 'button';
      take.textContent = 'Take the Tour';
      take.className = 'driver-popover-next-btn tour-welcome-take';
      take.onclick = () => activeDriver?.moveNext();

      popover.footerButtons.append(skip, take);
    },
    onDestroyed: () => {
      try {
        localStorage.setItem(TOUR_KEY, '1');
      } catch {
        /* storage unavailable — ignore */
      }
    },
  });
  return activeDriver;
}

export function hasSeenTour(): boolean {
  try {
    return localStorage.getItem(TOUR_KEY) === '1';
  } catch {
    return true; // if storage is blocked, don't nag
  }
}

/** Start the tour unconditionally (used by a manual "Take a tour" trigger). */
export function startWelcomeTour(): void {
  buildTour().drive();
}

/** Start only if the visitor hasn't seen it before. */
export function maybeStartWelcomeTour(): void {
  if (!hasSeenTour()) startWelcomeTour();
}