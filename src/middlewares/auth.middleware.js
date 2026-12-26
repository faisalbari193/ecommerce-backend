const apiResponse = require("../utils/apiResponse");

const isAuthenticated = (req, res, next) => {
  if (!req.session || !req.session.user) {
    return apiResponse(res, 401, "Unauthorized");
  }

  req.user = req.session.user;
  return next();
};

module.exports = { isAuthenticated };
