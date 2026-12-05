const { sql } = require("drizzle-orm");

const withdrawalFeeBasisPoints = 250;

function platformFee(grossAmount) {
  return sql`ROUND(${grossAmount}::numeric * ${withdrawalFeeBasisPoints}::numeric / 10000, 2)`;
}

module.exports = { platformFee, withdrawalFeeBasisPoints };
