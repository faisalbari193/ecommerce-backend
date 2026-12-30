const Category = require("../models/category.model");
const SubCategory = require("../models/sub-category.model");
const slugify = require("slugify");
const asyncHandler = require("../utils/asyncHandler");
const apiResponse = require("../utils/apiResponse");

exports.createCategoryController = asyncHandler(async (req, res) => {
  const { name, image, isActive } = req.body;

  if (typeof name !== "string" || !name.trim()) {
    return apiResponse(res, 400, "Category name is required");
  }
  if (typeof image !== "string" || !image.trim()) {
    return apiResponse(res, 400, "Category image is required");
  }
  if (isActive !== undefined && typeof isActive !== "boolean") {
    return apiResponse(res, 400, "isActive must be a boolean");
  }

  const category = await Category.create({
    name: name.trim(),
    image: image.trim(),
    slug: slugify(name.trim(), { lower: true, trim: true }),
    ...(isActive === undefined ? {} : { isActive }),
  });
  return apiResponse(res, 201, "Category created successfully", category);
});

exports.getCategoriesController = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  return apiResponse(res, 200, "Categories retrieved successfully", categories);
});

exports.updateCategoryController = asyncHandler(async (req, res) => {
  const { name, image, isActive } = req.body;
  if (name === undefined && image === undefined && isActive === undefined) {
    return apiResponse(res, 400, "Provide a category field to update");
  }
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    return apiResponse(res, 400, "Category name must not be empty");
  }
  if (image !== undefined && (typeof image !== "string" || !image.trim())) {
    return apiResponse(res, 400, "Category image must not be empty");
  }
  if (isActive !== undefined && typeof isActive !== "boolean") {
    return apiResponse(res, 400, "isActive must be a boolean");
  }

  const updates = {};
  if (name !== undefined) {
    updates.name = name.trim();
    updates.slug = slugify(name.trim(), { lower: true, trim: true });
  }
  if (image !== undefined) updates.image = image.trim();
  if (isActive !== undefined) updates.isActive = isActive;

  const category = await Category.findByIdAndUpdate(
    req.params.id,
    updates,
    { new: true, runValidators: true },
  );

  if (!category) {
    return apiResponse(res, 404, "Category not found");
  }

  return apiResponse(res, 200, "Category updated successfully", category);
});

exports.deleteCategoryController = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    return apiResponse(res, 404, "Category not found");
  }

  const hasSubCategories = await SubCategory.exists({ category: category._id });
  if (hasSubCategories) {
    return apiResponse(res, 409, "Delete this category's subcategories first");
  }

  await category.deleteOne();
  return apiResponse(res, 200, "Category deleted successfully");
});
