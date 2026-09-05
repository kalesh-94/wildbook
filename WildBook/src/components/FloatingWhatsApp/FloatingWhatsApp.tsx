import { FaWhatsapp } from 'react-icons/fa6';
import './FloatingWhatsApp.css';

const WHATSAPP_URL = 'https://wa.me/919809807575';

export default function FloatingWhatsApp() {
  return (
    <a
      className="floating-wa"
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      title="Chat on WhatsApp"
    >
      <FaWhatsapp />
    </a>
  );
}
