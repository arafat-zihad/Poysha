const path = require("node:path");

require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const { ssl } = require("./src/config/db-tls");

module.exports = {
  schema: path.resolve(__dirname, "src/db/schema.js"),
  out: path.relative(process.cwd(), path.resolve(__dirname, "drizzle")),
  dialect: "postgresql",
  dbCredentials: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl,
  },
};
