import sgMail from '@sendgrid/mail';

// Initialise SendGrid with the API Key from environment variables
if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

/**
 * Sends a notification email when a large translation task is completed.
 * 
 * @param {Object} params
 * @param {string} params.toEmail - Recipient email address
 * @param {string} params.shopDomain - The shop's Shopify domain
 * @param {string} params.locale - The target locale
 * @param {number} params.itemCount - Number of items translated
 * @returns {Promise<void>}
 */
export async function sendTranslationCompleteEmail({ toEmail, shopDomain, locale, itemCount }) {
  const senderEmail = process.env.SENDER_EMAIL;

  if (!process.env.SENDGRID_API_KEY) {
    console.warn('[SendGrid] SENDGRID_API_KEY is not configured. Skipping email.');
    return;
  }

  if (!senderEmail || senderEmail.includes('your-verified-email')) {
    console.warn('[SendGrid] SENDER_EMAIL is not properly configured. Email will not be sent.');
    return;
  }

  const msg = {
    to: toEmail,
    from: senderEmail,
    subject: `[Auto-Translate] Translation Drafts Ready: ${shopDomain}`,
    text: `Hello,\n\nThe bulk translation of ${itemCount} items to '${locale}' for ${shopDomain} has been completed.\n\nTranslation drafts are now available in the app dashboard. Please review them and click Save Changes to apply.\n\nBest regards,\nAuto-Translate Team`,
    html: `
      <div style="font-family: sans-serif; padding: 20px; color: #333;">
        <h2 style="color: #5c6ac4;">Translation Drafts Ready</h2>
        <p>Hello,</p>
        <p>Your request to translate <strong>${itemCount}</strong> items to <strong>'${locale}'</strong> for <strong>${shopDomain}</strong> has been successfully processed.</p>
        <p>Translation drafts are now available in the app dashboard. Please review them and click <strong>Save Changes</strong> to apply.</p>
        <br />
        <p>Best regards,<br />Auto-Translate Task Team</p>
      </div>
    `,
  };

  try {
    await sgMail.send(msg);
    console.log(`[SendGrid] Task completion email sent to ${toEmail}`);
  } catch (error) {
    console.error('[SendGrid] Error sending email:', error.response?.body || error.message);
  }
}
