const express = require("express");
const router = require("./routers");
const sessionMiddleware = require("./config/session");
const notFoundMiddleware = require("./middlewares/notFound.middleware");
const errorMiddleware = require("./middlewares/error.middleware");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sessionMiddleware);

app.use("/api", router);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;