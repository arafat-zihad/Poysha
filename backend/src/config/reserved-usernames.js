// Static frontend routes take precedence over the public creator page.
const reservedUsernames = new Set(["login", "register"]);

module.exports = { reservedUsernames };
