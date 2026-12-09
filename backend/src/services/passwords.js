// A cost-12 bcrypt hash of a discarded random value. Missing accounts still
// perform the same password comparison without hashing anything at startup.
const missingAccountPasswordHash = "$2b$12$YSp7sXvYQcIZfJE4JtIaV.j0VFagKqLYDpts0.3on8OJfkfCu9gEu";

module.exports = { missingAccountPasswordHash };
