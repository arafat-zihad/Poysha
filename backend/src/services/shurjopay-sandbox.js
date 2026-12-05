const { mockCheckoutEnabled } = require("../config/mock-payments");

const apiOrigin = "https://sandbox.shurjopayment.com";
const checkoutOrigins = new Set([apiOrigin, "https://sandbox.securepay.shurjopayment.com"]);
const orderIdPattern = /^[a-z0-9_-]{1,128}$/i;
const { SHURJOPAY_SANDBOX_USERNAME, SHURJOPAY_SANDBOX_PASSWORD, SHURJOPAY_SANDBOX_PREFIX } = process.env;
const sandboxEnabled = Boolean(mockCheckoutEnabled && SHURJOPAY_SANDBOX_USERNAME &&
  SHURJOPAY_SANDBOX_PASSWORD && SHURJOPAY_SANDBOX_PREFIX);

class SandboxError extends Error {}

async function post(endpoint, body, token) {
  try {
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (!(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const response = await fetch(`${apiOrigin}/api/${endpoint}`, {
      method: "POST", headers, body, redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return await response.json();
  } catch {
    // Provider errors can contain tokens or customer fields.
  }
  throw new SandboxError("ShurjoPay Sandbox is temporarily unavailable. Please try again.");
}

async function authenticate() {
  if (!sandboxEnabled) throw new SandboxError("ShurjoPay Sandbox is unavailable.");
  const auth = await post("get_token", {
    username: SHURJOPAY_SANDBOX_USERNAME,
    password: SHURJOPAY_SANDBOX_PASSWORD,
  });
  if (typeof auth?.token !== "string" || !auth.token || !/^\d+$/.test(String(auth.store_id))) {
    throw new SandboxError("ShurjoPay Sandbox could not authenticate.");
  }
  return auth;
}

async function startSandboxCheckout({ id, amount }) {
  const { token, store_id } = await authenticate();
  const returnUrl = new URL(`/checkout/mock/return/${id}`, process.env.FRONTEND_URL).href;
  // Use synthetic customer details for the shared sandbox.
  const fields = {
    prefix: SHURJOPAY_SANDBOX_PREFIX,
    token,
    store_id,
    return_url: returnUrl,
    cancel_url: returnUrl,
    amount,
    order_id: id,
    currency: "BDT",
    customer_name: "Poysha Sandbox",
    customer_address: "Dhaka",
    customer_email: "sandbox@example.com",
    customer_phone: "01700000000",
    customer_city: "Dhaka",
    customer_post_code: "1200",
    customer_country: "BD",
    client_ip: "127.0.0.1",
  };
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  const result = await post("secret-pay", form, token);
  const checkoutUrl = typeof result?.checkout_url === "string" ? URL.parse(result.checkout_url) : null;
  if (!checkoutUrl || !checkoutOrigins.has(checkoutUrl.origin) || checkoutUrl.username || checkoutUrl.password ||
      typeof result.sp_order_id !== "string" || !orderIdPattern.test(result.sp_order_id) ||
      result.customer_order_id !== id) {
    throw new SandboxError("ShurjoPay Sandbox could not open checkout.");
  }
  return { orderId: result.sp_order_id, checkoutUrl: checkoutUrl.href };
}

function matchesAmount(value, expected) {
  const match = /^(\d{1,10})(?:\.(\d{1,2})0*)?$/.exec(String(value));
  return match && `${BigInt(match[1])}.${(match[2] ?? "").padEnd(2, "0")}` === expected;
}

async function verifySandboxCheckout({ id, amount, shurjopayOrderId }) {
  const { token } = await authenticate();
  const records = await post("verification", { order_id: shurjopayOrderId }, token);
  const [record] = Array.isArray(records) ? records : [];
  if (records?.length !== 1 || record?.order_id !== shurjopayOrderId ||
      record.customer_order_id !== id || record.currency !== "BDT" || !matchesAmount(record.amount, amount)) {
    throw new SandboxError("ShurjoPay Sandbox could not verify this checkout.");
  }
  const code = String(record.sp_code);
  if (code === "1001" || code === "1002") return "cancelled";
  if (code !== "1000") return "pending";
  if (!matchesAmount(record.payable_amount, amount)) {
    throw new SandboxError("The verified ShurjoPay Sandbox amount did not match this checkout.");
  }
  return "completed";
}

module.exports = { sandboxEnabled, SandboxError, startSandboxCheckout, verifySandboxCheckout };
