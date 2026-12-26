const apiResponse = require("../utils/apiResponse");

const notFoundMiddleware = (req, res) => {
  return apiResponse(res, 404, "Route not found");
};

module.exports = notFoundMiddleware;
