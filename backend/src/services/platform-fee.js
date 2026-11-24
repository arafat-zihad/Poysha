const { sql } = require("drizzle-orm");

function platformFee(grossAmount) {
  return sql`ROUND(${grossAmount}::numeric * 0.025, 2)`;
}

function netCreatorCredit(grossAmount) {
  return sql`(${grossAmount}::numeric - ${platformFee(grossAmount)})`;
}

module.exports = { platformFee, netCreatorCredit };
