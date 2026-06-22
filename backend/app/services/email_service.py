"""Email service.

If SMTP_HOST is not configured (typical in local dev) emails are logged to the
console instead of being sent. Sending is synchronous but is intended to be
invoked via FastAPI BackgroundTasks so it never blocks the request.
"""
import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

from app.core.config import settings

logger = logging.getLogger("email")

_WRAP = """\
<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;color:#2b2b2b">
  <div style="background:#1d2a24;padding:24px;text-align:center">
    <span style="color:#c8a951;font-size:20px;letter-spacing:1px">Echoes of the Wild</span>
  </div>
  <div style="padding:28px 24px;line-height:1.6">{body}</div>
  <div style="padding:18px;text-align:center;color:#888;font-size:12px">
    © Echoes of the Wild · This is an automated message.
  </div>
</div>"""


def _send(to_email: str, subject: str, html_body: str, text_body: Optional[str] = None) -> None:
    html = _WRAP.format(body=html_body)
    text = text_body or "Please view this email in an HTML-capable client."

    if not settings.smtp_host:
        logger.info("[EMAIL:console] To=%s | Subject=%s\n%s", to_email, subject, text)
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    msg.attach(MIMEText(text, "plain", "utf-8"))
    msg.attach(MIMEText(html, "html", "utf-8"))

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as server:
            if settings.smtp_tls:
                server.starttls()
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password)
            server.sendmail(settings.smtp_from, [to_email], msg.as_string())
    except Exception:  # noqa: BLE001 - never let email failure crash a flow
        logger.exception("Failed to send email to %s (subject=%s)", to_email, subject)


# ---- Public helpers (called from routes / services) ----

def send_welcome_email(to_email: str, name: str) -> None:
    body = (
        f"<h2 style='color:#1d2a24'>Welcome, {name}!</h2>"
        "<p>Thank you for joining Echoes of the Wild. We're thrilled to have you "
        "in our community of nature and wildlife enthusiasts.</p>"
    )
    _send(to_email, "Welcome to Echoes of the Wild", body, f"Welcome, {name}!")


def send_order_confirmation_email(to_email: str, name: str, order_number: str, total: int) -> None:
    body = (
        f"<h2 style='color:#1d2a24'>Order Confirmed</h2>"
        f"<p>Hi {name}, your order <strong>{order_number}</strong> has been confirmed.</p>"
        f"<p>Total paid: <strong>₹{total:,}</strong></p>"
        "<p>We'll email you again when it ships. Thank you for your support!</p>"
    )
    _send(to_email, f"Order Confirmed — {order_number}", body,
          f"Order {order_number} confirmed. Total ₹{total}.")


def send_order_status_email(to_email: str, name: str, order_number: str, status: str) -> None:
    body = (
        f"<h2 style='color:#1d2a24'>Order Update</h2>"
        f"<p>Hi {name}, your order <strong>{order_number}</strong> is now "
        f"<strong>{status}</strong>.</p>"
    )
    _send(to_email, f"Order {order_number} — {status}", body,
          f"Order {order_number} is now {status}.")


def send_password_reset_email(to_email: str, name: str, reset_link: str) -> None:
    body = (
        f"<h2 style='color:#1d2a24'>Password Reset</h2>"
        f"<p>Hi {name}, click below to reset your password. This link expires in 30 minutes.</p>"
        f"<p><a href='{reset_link}' style='color:#c8a951'>Reset your password</a></p>"
        "<p>If you didn't request this, you can safely ignore this email.</p>"
    )
    _send(to_email, "Reset your password", body, f"Reset link: {reset_link}")
