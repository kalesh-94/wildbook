"""Email service.

If SMTP_HOST is not configured (typical in local dev) emails are logged to the
console instead of being sent. Sending is synchronous but is intended to be
invoked via FastAPI BackgroundTasks so it never blocks the request.
"""
import html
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
    <span style="color:#c8a951;font-size:16px;letter-spacing:0.5px">When You Die, Your Stories Die With You</span>
  </div>
  <div style="padding:28px 24px;line-height:1.6">{body}</div>
  <div style="padding:18px;text-align:center;color:#888;font-size:12px">
    © When You Die Your Stories Die With You · This is an automated message.
  </div>
</div>"""


def _send(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
    reply_to: Optional[str] = None,
) -> None:
    html_doc = _WRAP.format(body=html_body)
    text = text_body or "Please view this email in an HTML-capable client."

    if not settings.smtp_host:
        logger.info("[EMAIL:console] To=%s | Subject=%s\n%s", to_email, subject, text)
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    if reply_to:
        msg["Reply-To"] = reply_to
    msg.attach(MIMEText(text, "plain", "utf-8"))
    msg.attach(MIMEText(html_doc, "html", "utf-8"))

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
        "<p>Thank you for joining When You Die Your Stories Die With You. We're thrilled to have you "
        "in our community of nature and wildlife enthusiasts.</p>"
    )
    _send(to_email, "Welcome to When You Die Your Stories Die With You", body, f"Welcome, {name}!")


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


def _row(label: str, value: str) -> str:
    return (
        "<tr>"
        f"<td style='padding:6px 12px 6px 0;color:#888;font-size:13px;white-space:nowrap;vertical-align:top'>{label}</td>"
        f"<td style='padding:6px 0;color:#2b2b2b;font-size:14px'>{value}</td>"
        "</tr>"
    )


def send_contact_notification(
    to_email: str,
    *,
    name: str,
    email: str,
    phone: Optional[str],
    subject: Optional[str],
    message: str,
) -> None:
    """Notify the site owner of a new contact-form submission.

    All user-supplied values are HTML-escaped to prevent injection into the
    email body. Reply-To is set to the sender so the owner can reply directly.
    """
    # Escape everything that came from the form.
    s_name = html.escape(name or "")
    s_email = html.escape(email or "")
    s_phone = html.escape(phone or "—")
    s_subject = html.escape(subject or "General Inquiry")
    s_message = html.escape(message or "").replace("\n", "<br/>")

    body = (
        "<h2 style='color:#1d2a24;margin-top:0'>New Contact Enquiry</h2>"
        "<table style='border-collapse:collapse;margin-bottom:16px'>"
        + _row("Name", s_name)
        + _row("Email", f"<a href='mailto:{s_email}' style='color:#c8a951'>{s_email}</a>")
        + _row("Phone", s_phone)
        + _row("Subject", s_subject)
        + "</table>"
        "<p style='color:#888;font-size:13px;margin-bottom:4px'>Message</p>"
        "<div style='background:#f6f5f1;border-left:3px solid #c8a951;padding:12px 16px;"
        f"font-size:14px;color:#2b2b2b'>{s_message}</div>"
        "<p style='color:#888;font-size:12px;margin-top:16px'>Reply directly to this email "
        "to respond to the sender.</p>"
    )
    text = (
        f"New contact enquiry\n\nName: {name}\nEmail: {email}\nPhone: {phone or '-'}\n"
        f"Subject: {subject or 'General Inquiry'}\n\nMessage:\n{message}"
    )
    _send(
        to_email,
        f"New enquiry: {subject or 'General Inquiry'} — {name}",
        body,
        text,
        reply_to=email or None,
    )


def send_contact_acknowledgement(to_email: str, name: str) -> None:
    """Friendly auto-reply to the person who submitted the contact form."""
    s_name = html.escape(name or "there")
    body = (
        f"<h2 style='color:#1d2a24;margin-top:0'>Thank you, {s_name}!</h2>"
        "<p>We've received your message and will get back to you as soon as possible — "
        "usually within 1–2 business days.</p>"
        "<p>Warm regards,<br/><strong>When You Die Your Stories Die With You</strong></p>"
    )
    _send(to_email, "We received your message", body, f"Hi {name}, we've received your message and will reply soon.")
