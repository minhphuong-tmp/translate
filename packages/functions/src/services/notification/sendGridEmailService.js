import sgMail from '@sendgrid/mail';

if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

/**
 * @param {Object} message
 * @returns {Promise<void>}
 */
export async function sendEmail(message) {
  if (!process.env.SENDGRID_API_KEY) {
    return;
  }

  await sgMail.send(message);
}
