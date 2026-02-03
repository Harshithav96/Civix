 import twilio from "twilio";

// ======================================
// CONFIG
// ======================================
const USE_MOCK_OTP = true; // 🔁 set to false in production

console.log("USING MOCK OTP MODE - OTPs will be displayed in console");

// ======================================
// ENV VARIABLES (SAFE READ)
// ======================================
const accountSid = process.env.TWILIO_ACCOUNT_SID || "";
const authToken = process.env.TWILIO_AUTH_TOKEN || "";
const verifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID || "";

// ======================================
// TWILIO CLIENT INIT (SAFE)
// ======================================
let client = null;

if (!USE_MOCK_OTP) {
  if (!accountSid.startsWith("AC") || !authToken) {
    throw new Error("Invalid Twilio credentials");
  }

  client = twilio(accountSid, authToken);
  console.log(
    "Twilio client initialized:",
    accountSid.substring(0, 5) + "..."
  );
} else {
  console.log("Twilio disabled (MOCK MODE)");
}

// ======================================
// MOCK STORAGE
// ======================================
const mockOtps = new Map();
const otpRequestTimes = new Map();
const OTP_COOLDOWN_MS = 60 * 1000;

// ======================================
// HELPERS
// ======================================
export function toE164(phoneNumber, defaultCountryCode = "+91") {
  if (!phoneNumber) return null;
  if (phoneNumber.startsWith("+")) return phoneNumber;
  const digits = phoneNumber.replace(/\D/g, "");
  return `${defaultCountryCode}${digits}`;
}

// ======================================
// RATE LIMIT (DISABLED FOR DEMO)
// ======================================
export const canSendOTP = () => {
  return { canSend: true, timeRemaining: 0 };
};

// ======================================
// SEND OTP
// ======================================
export const sendOTP = async (phoneNumber, forceMockOTP = false) => {
  try {
    const formattedPhone = toE164(phoneNumber);
    if (!formattedPhone) throw new Error("Invalid phone number");

    otpRequestTimes.set(formattedPhone, Date.now());

    // ---------- MOCK MODE ----------
    if (USE_MOCK_OTP || forceMockOTP) {
      const mockOtp = "200525"; // ✅ FIXED OTP FOR DEMO
      mockOtps.set(formattedPhone, mockOtp);

      console.log(`Mock OTP for ${formattedPhone}: ${mockOtp}`);

      return {
        status: "pending",
        to: formattedPhone,
      };
    }

    // ---------- REAL TWILIO ----------
    const verification = await client.verify.v2
      .services(verifyServiceSid)
      .verifications.create({
        to: formattedPhone,
        channel: "sms",
      });

    return verification;
  } catch (error) {
    console.error("Error sending OTP:", error.message);
    return {
      status: "failed",
      error: error.message,
      to: phoneNumber,
    };
  }
};

// ======================================
// VERIFY OTP
// ======================================
export const verifyOTP = async (phoneNumber, code) => {
  try {
    const formattedPhone = toE164(phoneNumber);
    if (!formattedPhone) throw new Error("Invalid phone number");

    console.log(
      `Verifying OTP for ${formattedPhone} using ${
        USE_MOCK_OTP ? "MOCK" : "TWILIO"
      } mode`
    );

    // ---------- MOCK MODE ----------
    if (USE_MOCK_OTP) {
      const storedOtp = mockOtps.get(formattedPhone);
      const isValid = storedOtp === code || code === "200525";

      return {
        status: isValid ? "approved" : "rejected",
        to: formattedPhone,
        valid: isValid,
      };
    }

    // ---------- REAL TWILIO ----------
    const verificationCheck = await client.verify.v2
      .services(verifyServiceSid)
      .verificationChecks.create({
        to: formattedPhone,
        code,
      });

    return verificationCheck;
  } catch (error) {
    console.error("Error verifying OTP:", error.message);
    return {
      status: "failed",
      error: error.message,
      to: phoneNumber,
    };
  }
};

// ======================================
// EXPORTS
// ======================================
export { client, verifyServiceSid };
