"""Email service — uses Resend API (resend.com) or logs to console if not configured."""
import logging
import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)


async def send_email(to: str, subject: str, html: str) -> bool:
    """Send email via Resend API. Returns True on success."""
    if not settings.RESEND_API_KEY:
        # Dev mode — just log it
        logger.info(f"[EMAIL - NO API KEY] To: {to} | Subject: {subject}")
        logger.info(f"[EMAIL BODY]: {html[:300]}")
        return True

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": f"{settings.EMAILS_FROM_NAME} <{settings.EMAILS_FROM}>",
                    "to": [to],
                    "subject": subject,
                    "html": html,
                },
            )
            if resp.status_code in (200, 201):
                logger.info(f"Email sent to {to}: {subject}")
                return True
            else:
                logger.error(f"Resend API error {resp.status_code}: {resp.text}")
                return False
    except Exception as e:
        logger.error(f"Email send failed: {e}")
        return False


def _otp_box_html(otp: str, name: str, title: str, subtitle: str) -> str:
    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#060612;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#0d0d20;border:1px solid rgba(255,255,255,0.08);border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#7c3aed,#f97316);padding:24px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">Flow<span style="color:#fde68a;">ERP</span></h1>
    </div>
    <div style="padding:32px;">
      <p style="color:#e2e8f0;font-size:15px;margin:0 0 8px;">Hi {name},</p>
      <p style="color:#94a3b8;font-size:14px;margin:0 0 28px;">{subtitle}
        This code expires in <strong style="color:#e2e8f0;">10 minutes</strong>.
      </p>
      <div style="background:rgba(124,58,237,0.1);border:2px solid rgba(124,58,237,0.3);border-radius:12px;padding:20px;text-align:center;margin-bottom:28px;">
        <p style="color:#94a3b8;font-size:11px;text-transform:uppercase;letter-spacing:2px;margin:0 0 8px;">{title}</p>
        <p style="color:#fff;font-size:40px;font-weight:900;letter-spacing:12px;margin:0;font-family:monospace;">{otp}</p>
      </div>
      <p style="color:#64748b;font-size:12px;margin:0;">
        If you didn't request this, you can safely ignore this email.
        Never share this code with anyone.
      </p>
    </div>
    <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.05);">
      <p style="color:#475569;font-size:11px;margin:0;text-align:center;">© 2026 FlowERP · Pakistan's #1 ERP</p>
    </div>
  </div>
</body>
</html>"""


def otp_email_html(otp: str, name: str) -> str:
    return _otp_box_html(
        otp, name,
        title="Verification Code",
        subtitle="Use the code below to verify your email and complete registration.",
    )


def reset_password_email_html(otp: str, name: str) -> str:
    return _otp_box_html(
        otp, name,
        title="Password Reset Code",
        subtitle="Use the code below to reset your FlowERP password.",
    )


def welcome_email_html(name: str, org_name: str, trial_days: int = 14) -> str:
    return f"""
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#060612;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:520px;margin:40px auto;background:#0d0d20;border:1px solid rgba(255,255,255,0.08);border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#7c3aed,#f97316);padding:28px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:24px;font-weight:800;">Flow<span style="color:#fde68a;">ERP</span></h1>
      <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px;">Welcome aboard! 🎉</p>
    </div>
    <div style="padding:32px;">
      <p style="color:#e2e8f0;font-size:16px;margin:0 0 12px;">Hi {name},</p>
      <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;">
        Your <strong style="color:#e2e8f0;">{org_name}</strong> workspace is ready.
        You have <strong style="color:#a78bfa;">{trial_days} days free trial</strong> — no credit card required.
      </p>
      <div style="background:rgba(124,58,237,0.08);border:1px solid rgba(124,58,237,0.2);border-radius:10px;padding:16px;margin-bottom:24px;">
        <p style="color:#c4b5fd;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin:0 0 10px;">What you can do:</p>
        <ul style="color:#94a3b8;font-size:13px;margin:0;padding-left:16px;line-height:2;">
          <li>Manage Job Orders & Shipments</li>
          <li>Create Quotations & Rate Cards</li>
          <li>Track Containers & Fleet</li>
          <li>Handle Customs & Invoicing</li>
        </ul>
      </div>
      <p style="color:#64748b;font-size:12px;margin:0;">
        Questions? WhatsApp us: <a href="https://wa.me/923021234790" style="color:#a78bfa;">0302-1234790</a>
      </p>
    </div>
    <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.05);">
      <p style="color:#475569;font-size:11px;margin:0;text-align:center;">© 2026 FlowERP</p>
    </div>
  </div>
</body>
</html>
"""
