const jwt = require("jsonwebtoken");
const { createHmac, randomUUID } = require("node:crypto");
const { allowAuthAttempt } = require("./auth-attempts");
const { registrationsMessage } = require("./platform-controls");

const audience = "poysha-registration";

function registrationKey() {
  return createHmac("sha256", process.env.JWT_SECRET).update(audience).digest();
}

function normalizeRegistrationEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 255 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)
    ? email : null;
}

function verifiedRegistrationEmail(email, code) {
  if (typeof code !== "string" || code.length > 1024) return false;
  try {
    return jwt.verify(code.trim(), registrationKey(), {
      algorithms: ["HS256"], audience,
    }).sub === email;
  } catch {
    return false;
  }
}

async function requestRegistrationEmail(req, res) {
  if (!req.platformControls.registrationsOpen) {
    return res.status(503).json({ message: registrationsMessage });
  }
  const email = normalizeRegistrationEmail(req.body?.email);
  if (!email) return res.status(400).json({ message: "Please provide a valid email address." });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.REGISTRATION_EMAIL_FROM;
  if (!apiKey || !from) {
    return res.status(503).json({ message: "Registration email is temporarily unavailable." });
  }

  // The same delivery flow applies to existing accounts and new addresses.
  const accepted = () => res.status(202).json({ message: "Check your email for a registration code.", data: null });
  try {
    if (!await allowAuthAttempt("registration-address", email, 1, 60)) return accepted();
    const code = jwt.sign({}, registrationKey(), {
      algorithm: "HS256", subject: email, audience, jwtid: randomUUID(), expiresIn: "15m",
    });
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from, to: [email], subject: "Your Poysha registration code",
        text: `Paste this code into the Poysha registration form. It expires in 15 minutes.\n\n${code}\n\nIf you did not request this, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    await emailResponse.body?.cancel();
    if (!emailResponse.ok) {
      console.error("Registration email provider rejected delivery:", emailResponse.status);
      return res.status(503).json({ message: "Could not send registration email. Please try again shortly." });
    }
    return accepted();
  } catch (error) {
    console.error("Registration email unavailable:", error.cause?.code ?? error.code ?? error.name);
    return res.status(503).json({ message: "Could not send registration email. Please try again shortly." });
  }
}

module.exports = { normalizeRegistrationEmail, requestRegistrationEmail, verifiedRegistrationEmail };
