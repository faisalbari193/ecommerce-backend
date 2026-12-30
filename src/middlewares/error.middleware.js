const apiResponse = require("../utils/apiResponse");

const errorMiddleware = (err, req, res, next) => {
  if (err.code === 11000) {
    return apiResponse(res, 409, "A record with this value already exists");
  }

  if (err.name === "CastError") {
    return apiResponse(res, 400, "Invalid value");
  }

  if (err.name === "ValidationError") {
    return apiResponse(res, 400, "Invalid input");
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal server error";
  return apiResponse(res, statusCode, message);
};

module.exports = errorMiddleware;
