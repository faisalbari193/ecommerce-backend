const apiResponse = require("../utils/apiResponse");

const isAdmin = (req, res, next) => {
  if (!req.user) {
    return apiResponse(res, 401, "Unauthorized");
  }

  if (req.user.role !== "admin") {
    return apiResponse(res, 403, "Admin access required");
  }

  return next();
};

module.exports = { isAdmin };