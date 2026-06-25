"""Idempotent database seed.

Run AFTER migrations:  python -m scripts.seed

Creates the admin/user roles, the first admin account (from env), the single
book, and sample content that mirrors the data currently hardcoded in the
React frontend. Safe to run multiple times — it upserts by natural key.
"""
import logging

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.book import Book
from app.models.content import FAQ, GalleryImage, Testimonial
from app.models.user import Role, User

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed")


def _get_or_create_role(db, name: str, description: str) -> Role:
    role = db.query(Role).filter(Role.name == name).first()
    if role is None:
        role = Role(name=name, description=description)
        db.add(role)
        db.flush()
        logger.info("Created role: %s", name)
    return role


def seed() -> None:
    db = SessionLocal()
    try:
        # ---- Roles ----
        admin_role = _get_or_create_role(db, "admin", "Full administrative access")
        _get_or_create_role(db, "user", "Standard customer account")

        # ---- First admin ----
        admin = db.query(User).filter(User.username == settings.first_admin_username).first()
        if admin is None:
            admin = User(
                username=settings.first_admin_username,
                email=settings.first_admin_email,
                hashed_password=hash_password(settings.first_admin_password),
                full_name="Site Administrator",
                role_id=admin_role.id,
                is_active=True,
            )
            db.add(admin)
            logger.info("Created admin user: %s", settings.first_admin_username)
        else:
            logger.info("Admin user already exists: %s", settings.first_admin_username)

        # ---- Book (single product) ----
        if db.query(Book).count() == 0:
            db.add(Book(
                title="When You Die Your Stories Die With You - First Edition (Signed)",
                subtitle="Premium Coffee Table Book",
                description=(
                    "312 pages · 220 photographs · Acid-free archival paper · Cloth-bound "
                    "hardcover with gold foil stamping · Includes a handwritten note from the author."
                ),
                price=2499,
                original_price=3499,
                currency="INR",
                stock=100,
                pages=312,
                edition="First Edition",
                cover_image_url="/images/book-deer.png",
                is_active=True,
            ))
            logger.info("Created book record")

        # ---- Sample testimonials (mirror frontend) ----
        if db.query(Testimonial).count() == 0:
            db.add_all([
                Testimonial(name="Priya Nair", role="Travel Blogger", rating=5, sort_order=1,
                            quote="The deep forest greens, the dust, the silence — somehow it all leaps off the page. Cinematic."),
                Testimonial(name="Rajesh Sharma", role="Wildlife Conservationist", rating=5, sort_order=2,
                            quote="Every photograph tells a story that words alone could never capture. A masterpiece of patience and light."),
                Testimonial(name="Meera Desai", role="Photographer", rating=5, sort_order=3,
                            quote="I've gifted this to everyone I know who loves nature. The print quality alone is worth twice the price."),
            ])
            logger.info("Created sample testimonials")

        # ---- Sample FAQ ----
        if db.query(FAQ).count() == 0:
            db.add_all([
                FAQ(question="Is the book signed by the author?", sort_order=1,
                    answer="Yes, every First Edition copy is hand-signed by Sanjay Rohida."),
                FAQ(question="What are the shipping charges?", sort_order=2,
                    answer="Shipping is free on all orders within India."),
                FAQ(question="How long does delivery take?", sort_order=3,
                    answer="Orders are typically delivered within 5–7 business days."),
            ])
            logger.info("Created sample FAQ")

        # ---- Sample gallery (mirror frontend) ----
        if db.query(GalleryImage).count() == 0:
            db.add_all([
                GalleryImage(title="Morning Vigil", location="Ranthambore, Rajasthan",
                             category="Mammals", image_url="/images/gallery-tiger.png", sort_order=1),
                GalleryImage(title="The Silent Monarch", location="Jim Corbett, Uttarakhand",
                             category="Mammals", image_url="/images/book-deer.png", sort_order=2),
                GalleryImage(title="The Last Giants", location="Periyar, Kerala",
                             category="Mammals", image_url="/images/hero-elephant.png", sort_order=3),
            ])
            logger.info("Created sample gallery images")

        db.commit()
        logger.info("Seed complete.")
    except Exception:
        db.rollback()
        logger.exception("Seeding failed")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
