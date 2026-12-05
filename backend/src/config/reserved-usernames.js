// Application routes share their top-level namespace with public creator pages.
const reservedUsernames = new Set(["admin", "login", "register", "join"]);

module.exports = { reservedUsernames };
