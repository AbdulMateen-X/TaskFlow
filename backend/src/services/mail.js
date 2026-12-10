import nodemailer from 'nodemailer';
export function createResetMailer(config) {
  const transporter = config.smtp ? nodemailer.createTransport({ ...config.smtp, ...(config.smtp.secure ? {} : { requireTLS: true }), connectionTimeout: 10000, socketTimeout: 20000, disableFileAccess: true, disableUrlAccess: true }) : null;
  return async (email, token) => {
    const link = new URL('/reset-password', config.origin);
    link.hash = `token=${token}`; // Fragment prevents the token reaching HTTP access logs/referrers.
    if (transporter) {
      await transporter.sendMail({ from: config.mailFrom, to: email, subject: 'Reset your TaskFlow password', text: `Reset your password using this link (valid for 30 minutes):\n${link}\nIf you did not request a reset, ignore this email.` });
    } else if (config.devResetLog) {
      console.log(`[DEV ONLY] Password reset for ${email}: ${link}`);
    } else {
      console.warn('Password reset delivery not configured.');
    }
  };
}
