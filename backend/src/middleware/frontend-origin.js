function isFrontendRequest(req) {
  return req.app.locals.frontendOrigins.includes(req.get("origin"));
}

module.exports = { isFrontendRequest };
