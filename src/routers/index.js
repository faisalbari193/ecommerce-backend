const express = require('express');
const router = express.Router();
const authRoutes = require("./auth.routes");
const categoryRoutes = require("./category.routes");

router.use("/auth", authRoutes);
router.use("/", categoryRoutes);

module.exports = router;