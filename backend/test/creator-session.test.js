const assert = require("node:assert/strict");
const { test } = require("node:test");
const { issueSession, readSession } = require("../src/services/creator-session");

test("creator web cookies and mobile bearer sessions are accepted only on their own transport", (t) => {
  const oldKey = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "isolated-creator-test-key";
  t.after(() => {
    if (oldKey === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldKey;
  });

  const user = { id: 41, sessionVersion: 2 };
  let webToken;
  const web = { locals: {}, cookie(name, token, options) {
    assert.equal(name, "token");
    assert.equal(options.httpOnly, true);
    webToken = token;
  } };
  const mobile = { locals: { mobileCreator: true }, cookie() { assert.fail("Mobile must use a bearer token."); } };

  assert.equal(issueSession(web, user), undefined);
  const { sessionToken } = issueSession(mobile, user);
  const webSession = readSession(webToken);
  const mobileSession = readSession(sessionToken, { mobile: true });

  assert.equal(webSession.userId, user.id);
  assert.equal(mobileSession.userId, user.id);
  assert.equal(mobileSession.sessionVersion, user.sessionVersion);
  assert.notEqual(mobileSession.tokenHash, webSession.tokenHash);
  assert.throws(() => readSession(sessionToken));
  assert.throws(() => readSession(webToken, { mobile: true }));
});
