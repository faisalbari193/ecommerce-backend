const apiResponse = require("../utils/apiResponse");

const notFoundMiddleware = (req, res) =>
  apiResponse(res, 404, `Route ${req.originalUrl} not found`);

module.exports = notFoundMiddleware;
