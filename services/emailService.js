const nodemailer = require('nodemailer');

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

/**
 * Generate a 6-digit OTP
 */
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Send OTP email for high-value transaction verification
 */
const sendOTPEmail = async (toEmail, userName, otp, amount, receiverEmail) => {
  const transporter = createTransporter();

  const mailOptions = {
    from: `"SecureWallet" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: `🔐 OTP Verification — ₹${Number(amount).toLocaleString('en-IN')} Transfer`,
    html: `
      <div style="font-family: 'Inter', Arial, sans-serif; max-width: 500px; margin: 0 auto; background: #0a1128; border-radius: 16px; overflow: hidden; border: 1px solid #1e2d50;">
        <div style="background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); padding: 32px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">SecureWallet</h1>
          <p style="color: rgba(255,255,255,0.8); margin: 8px 0 0;">Transaction Verification</p>
        </div>
        <div style="padding: 32px;">
          <p style="color: #94a3b8; font-size: 15px; margin: 0 0 20px;">Hi ${userName},</p>
          <p style="color: #94a3b8; font-size: 15px; margin: 0 0 24px;">
            You are attempting a high-value transfer. Please use the OTP below to verify this transaction:
          </p>
          <div style="background: #111a35; border: 1px solid #1e2d50; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
            <p style="color: #64748b; font-size: 13px; margin: 0 0 8px;">Your OTP Code</p>
            <div style="font-size: 36px; font-weight: 700; letter-spacing: 8px; color: #3b82f6; font-family: monospace;">${otp}</div>
            <p style="color: #ef4444; font-size: 12px; margin: 8px 0 0;">Expires in 5 minutes</p>
          </div>
          <div style="background: #111a35; border: 1px solid #1e2d50; border-radius: 12px; padding: 18px; margin-bottom: 24px;">
            <p style="color: #64748b; font-size: 13px; margin: 0 0 12px;">Transaction Details:</p>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="color: #64748b; font-size: 14px; padding: 4px 0;">Amount</td>
                <td style="color: #10b981; font-size: 14px; font-weight: 700; text-align: right; font-family: monospace;">₹${Number(amount).toLocaleString('en-IN')}</td>
              </tr>
              <tr>
                <td style="color: #64748b; font-size: 14px; padding: 4px 0;">To</td>
                <td style="color: #f1f5f9; font-size: 14px; text-align: right;">${receiverEmail}</td>
              </tr>
            </table>
          </div>
          <p style="color: #ef4444; font-size: 13px; margin: 0;">
            ⚠ If you did not initiate this transaction, ignore this email and secure your account immediately.
          </p>
        </div>
        <div style="border-top: 1px solid #1e2d50; padding: 20px; text-align: center;">
          <p style="color: #64748b; font-size: 11px; margin: 0;">SecureWallet © 2024 — Do not share this OTP with anyone</p>
        </div>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Email send error:', error.message);
    // In development, log OTP to console if email fails
    console.log(`\n📧 OTP for ${toEmail}: ${otp} (email delivery failed, showing in console)\n`);
    return false;
  }
};

module.exports = { generateOTP, sendOTPEmail };
