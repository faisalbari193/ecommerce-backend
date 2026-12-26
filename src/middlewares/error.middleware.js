const apiResponse = require("../utils/apiResponse");

const errorMiddleware = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal server error";
  return apiResponse(res, statusCode, message);
};

module.exports = errorMiddleware;
