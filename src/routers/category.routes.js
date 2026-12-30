const express = require("express");
const {
  createCategoryController,
  getCategoriesController,
  updateCategoryController,
  deleteCategoryController,
} = require("../controllers/category.controller");
const {
  createSubCategoryController,
  getSubCategoriesController,
  updateSubCategoryController,
  deleteSubCategoryController,
} = require("../controllers/sub-category.controller");
const { isAuthenticated } = require("../middlewares/auth.middleware");
const { isAdmin } = require("../middlewares/role.middleware");

const router = express.Router();

router.use(isAuthenticated, isAdmin);

router.route("/categories")
  .post(createCategoryController)
  .get(getCategoriesController);
router.route("/categories/:id")
  .patch(updateCategoryController)
  .delete(deleteCategoryController);

router.route("/sub-categories")
  .post(createSubCategoryController)
  .get(getSubCategoriesController);
router.get("/categories/:categoryId/sub-categories", getSubCategoriesController);
router.route("/sub-categories/:id")
  .patch(updateSubCategoryController)
  .delete(deleteSubCategoryController);

module.exports = router;
