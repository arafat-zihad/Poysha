const assert = require("node:assert/strict");
const { test } = require("node:test");
const { encodeTotpSecret, verifyTotp } = require("../src/services/admin-auth");

test("verifies six-digit TOTP against the SHA-1 RFC 6238 vector", () => {
  const secret = Buffer.from("12345678901234567890");
  assert.equal(encodeTotpSecret(secret), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.equal(verifyTotp(secret, "287082", 59_000), 1);
  assert.equal(verifyTotp(secret, "287082", 60_000), 1);
  assert.equal(verifyTotp(secret, "287082", 90_000), null);
  assert.equal(verifyTotp(secret, "abcdef", 59_000), null);
});
