import axios from "axios";

const isDev = (process.env.NODE_ENV || "").toLowerCase() !== "production";

const getApiConfig = () => {
  const apiKey = process.env.RESEND_API_KEY || "";
  const fromEmail = process.env.OTP_FROM_EMAIL || "onboarding@resend.dev";
  const configured = Boolean(apiKey && !apiKey.toLowerCase().includes("your_"));

  return { apiKey, fromEmail, configured };
};

const getOtpTemplate = (otp) => `
  <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 10px 10px 0 0; color: white; text-align: center;">
      <h1 style="margin: 0;">Revelation</h1>
    </div>
    <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
      <h2 style="color: #333; margin-bottom: 20px;">Email Verification</h2>
      <p style="color: #666; font-size: 16px; margin-bottom: 20px;">
        Thank you for registering! To complete your account setup, please verify your email using the OTP below:
      </p>
      <div style="background: white; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0; border: 2px solid #667eea;">
        <p style="margin: 0; font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px;">
          ${otp}
        </p>
      </div>
      <p style="color: #999; font-size: 14px; margin-bottom: 20px;">
        This OTP is valid for 10 minutes only.
      </p>
      <p style="color: #666; font-size: 14px;">
        If you didn't register for this account, please ignore this email.
      </p>
    </div>
    <div style="padding: 20px; background: #f0f0f0; border-radius: 0 0 10px 10px; text-align: center; color: #999; font-size: 12px;">
      <p style="margin: 0;">(c) 2026 Revelation. All rights reserved.</p>
    </div>
  </div>
`;

/**
 * Send OTP to user email (API based, no nodemailer/SMTP)
 * @param {string} email - User email
 * @param {string} otp - OTP code
 * @returns {Promise<{delivered:boolean, mode:string, info:any}>}
 */
export const sendOTPEmail = async (email, otp) => {
  try {
    const cfg = getApiConfig();

    if (!cfg.configured) {
      if (isDev) {
        console.warn("[OTP] RESEND_API_KEY is missing. Using development OTP fallback.");
        console.log(`[OTP] Dev OTP for ${email}: ${otp}`);
        return { delivered: false, mode: "dev-console", info: null };
      }
      throw new Error("Email API key is missing. Set RESEND_API_KEY.");
    }

    const payload = {
      from: cfg.fromEmail,
      to: [email],
      subject: "Email Verification OTP - Revelation",
      html: getOtpTemplate(otp),
    };

    const response = await axios.post("https://api.resend.com/emails", payload, {
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 10000,
      // Bypass machine-level HTTP(S)_PROXY that may point to dead localhost proxies.
      proxy: false,
    });

    console.log(`[OTP] Sent to ${email}`);
    return { delivered: true, mode: "resend-api", info: response.data };
  } catch (error) {
    const apiMessage =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      "Failed to send OTP email";

    if (isDev) {
      console.warn("[OTP] Provider send failed in development:", apiMessage);
      console.log(`[OTP] Dev OTP for ${email}: ${otp}`);
      return { delivered: false, mode: "dev-console", info: { error: apiMessage } };
    }

    console.error("[OTP] Error sending email:", apiMessage);
    throw new Error(apiMessage);
  }
};

/**
 * Generate a random 6-digit OTP
 * @returns {string} OTP code
 */
export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Verify email provider configuration
 */
export const verifyEmailConfig = async () => {
  const cfg = getApiConfig();

  if (!cfg.configured && isDev) {
    console.warn("[OTP] RESEND_API_KEY not configured. Development fallback enabled.");
    return true;
  }

  if (!cfg.configured) {
    console.error("[OTP] RESEND_API_KEY is missing.");
    return false;
  }

  console.log("[OTP] Email API configuration is valid");
  return true;
};

export default {
  sendOTPEmail,
  generateOTP,
  verifyEmailConfig,
};
