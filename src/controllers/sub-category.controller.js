const Category = require("../models/category.model");
const SubCategory = require("../models/sub-category.model");
const slugify = require("slugify");
const asyncHandler = require("../utils/asyncHandler");
const apiResponse = require("../utils/apiResponse");

exports.createSubCategoryController = asyncHandler(async (req, res) => {
  const { name, categoryId, isActive } = req.body;

  if (typeof name !== "string" || !name.trim() || typeof categoryId !== "string" || !categoryId) {
    return apiResponse(res, 400, "Subcategory name and categoryId are required");
  }
  if (isActive !== undefined && typeof isActive !== "boolean") {
    return apiResponse(res, 400, "isActive must be a boolean");
  }

  const category = await Category.findById(categoryId);
  if (!category) {
    return apiResponse(res, 404, "Category not found");
  }

  const subCategory = await SubCategory.create({
    name: name.trim(),
    slug: slugify(name.trim(), { lower: true, trim: true }),
    category: category._id,
    ...(isActive === undefined ? {} : { isActive }),
  });

  return apiResponse(res, 201, "Subcategory created successfully", subCategory);
});

exports.getSubCategoriesController = asyncHandler(async (req, res) => {
  const filter = req.params.categoryId ? { category: req.params.categoryId } : {};
  const subCategories = await SubCategory.find(filter)
    .populate("category", "name")
    .sort({ name: 1 });

  return apiResponse(res, 200, "Subcategories retrieved successfully", subCategories);
});

exports.updateSubCategoryController = asyncHandler(async (req, res) => {
  const { name, categoryId, isActive } = req.body;
  if (name === undefined && categoryId === undefined && isActive === undefined) {
    return apiResponse(res, 400, "Provide a subcategory field to update");
  }
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    return apiResponse(res, 400, "Subcategory name must not be empty");
  }
  if (categoryId !== undefined && (typeof categoryId !== "string" || !categoryId)) {
    return apiResponse(res, 400, "categoryId must be a valid category ID");
  }
  if (isActive !== undefined && typeof isActive !== "boolean") {
    return apiResponse(res, 400, "isActive must be a boolean");
  }

  const updates = {};
  if (name !== undefined) {
    updates.name = name.trim();
    updates.slug = slugify(name.trim(), { lower: true, trim: true });
  }
  if (isActive !== undefined) updates.isActive = isActive;

  if (categoryId !== undefined) {
    const category = await Category.findById(categoryId);
    if (!category) {
      return apiResponse(res, 404, "Category not found");
    }
    updates.category = category._id;
  }

  const subCategory = await SubCategory.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  }).populate("category", "name");

  if (!subCategory) {
    return apiResponse(res, 404, "Subcategory not found");
  }

  return apiResponse(res, 200, "Subcategory updated successfully", subCategory);
});

exports.deleteSubCategoryController = asyncHandler(async (req, res) => {
  const subCategory = await SubCategory.findByIdAndDelete(req.params.id);
  if (!subCategory) {
    return apiResponse(res, 404, "Subcategory not found");
  }

  return apiResponse(res, 200, "Subcategory deleted successfully");
});
