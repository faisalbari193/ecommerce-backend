const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const { sessionSecret, nodeEnv, mongoUri } = require("./env");

const store = mongoUri
  ? MongoStore.create({
      mongoUrl: mongoUri,
      collectionName: "sessions",
      ttl: 60 * 60 * 24 * 7,
    })
  : undefined;

const sessionMiddleware = session({
  name: "sid",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  ...(store && { store }),
  cookie: {
    httpOnly: true,
    secure: nodeEnv === "development",
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 7,
  },
});

module.exports = sessionMiddleware;
