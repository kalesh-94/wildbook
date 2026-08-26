"""Import every model so SQLAlchemy's metadata (and Alembic autogenerate) sees them."""
from app.models.audit import AuditLog
from app.models.book import Book
from app.models.contact import ContactMessage
from app.models.content import FAQ, GalleryImage, Testimonial, Video
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.payment import Payment
from app.models.shipment import Shipment
from app.models.user import Role, User

__all__ = [
    "AuditLog",
    "Book",
    "ContactMessage",
    "FAQ",
    "GalleryImage",
    "Testimonial",
    "Video",
    "Order",
    "OrderItem",
    "OrderStatusHistory",
    "Payment",
    "Shipment",
    "Role",
    "User",
]
