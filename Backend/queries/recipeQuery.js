const Recipe = require('../models/Recipe');
const Ingredient = require('../models/Ingredient');
const mongoose = require('mongoose');
const { convertToPricingUnits } = require('../queries/unitConversionService')
const { findOrCreateIngredient } = require('./ingredientQuery')

// custom error handler
class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
    }
}

// Function to find all recipes
const findAllRecipes = async () => {
    try {
        const recipes = await Recipe.find().select('recipeName description servings');
        return recipes;
    } catch (error) {
        throw new AppError('Error fetching recipes', 500);
    }
}

// Function to find a recipe by its ID
const findRecipeById = async (recipeId) => {
    try {
        const recipe = await Recipe.findById(recipeId);
        if (!recipe) {
            throw new AppError('Recipe not found', 404);
        }
        return recipe;
    } catch (error) {
        if (error instanceof AppError) {
            throw error; // Re-throw custom errors
        }
        throw new AppError('Error fetching recipe', 500);
    }
}

// Function to create a new recipe
const createRecipe = async (recipeData) => {
    try {
        const recipe = new Recipe(recipeData);
        await recipe.save();
        return recipe;
    } catch (error) {
        // Handle MongoDB's duplicate key error (code 11000)
        if (error.code === 11000) {
            throw new AppError('A recipe with this name already exists.', 409); // 409 Conflict
        }
        // Re-throw other errors
        throw error;
    }
}

// Function to update a recipe
const updateRecipe = async (id, updateData) => {
  // Find the recipe first to ensure it exists.
  const recipeToUpdate = await Recipe.findById(id);
  if (!recipeToUpdate) {
    throw new AppError('Recipe not found.', 404);
  }
  const processedGroups = await processTextIngredients(updateData.ingredients);

  recipeToUpdate.set({
    ...updateData,
    ingredientGroups: processedGroups,
    ingredients: undefined,
  });
  
  await recipeToUpdate.save();
  return recipeToUpdate;
};

// Function to delete a recipe
const deleteRecipeById = async (recipeId) => {
    try {
        const deletedRecipe = await Recipe.findByIdAndDelete(recipeId);
        if (!deletedRecipe) {
            throw new AppError('Recipe not found', 404);
        }
        return deletedRecipe;
    } catch (error) {
        if (error instanceof AppError) {
            throw error; // Re-throw custom errors
        }
        throw new AppError('Error deleting recipe', 500);
    }
}

// Function to calculate recipe cost, split into ingredients and packaging.
// ingredientCosts keeps the recipe's order (group by group) so the UI can line
// each cost up with its ingredient row.
const calculateRecipeCost = async (recipeId) => {
    const recipe = await Recipe.findById(recipeId).lean(); // .lean() for performance
    if (!recipe) throw new AppError('Recipe not found.', 404);

    const lines = [];
    (recipe.ingredientGroups || []).forEach((group, groupIndex) => {
        (group.ingredients || []).forEach((ingredient, index) => {
            lines.push({ group, groupIndex, index, ingredient });
        });
    });

    const ingredientIds = lines.map(line => line.ingredient.ingredientId);
    const ingredientsData = await Ingredient.find({ '_id': { $in: ingredientIds } }).lean();
    const ingredientMap = new Map(ingredientsData.map(ing => [ing._id.toString(), ing]));

    let ingredientTotal = 0;
    let packagingTotal = 0;
    const ingredientCosts = [];

    for (const { group, groupIndex, index, ingredient: recipeIngredient } of lines) {
        const masterIngredient = ingredientMap.get(recipeIngredient.ingredientId.toString());
        if (!masterIngredient) throw new AppError(`Data for ingredient '${recipeIngredient.ingredientName}' not found.`, 404);

        const category = masterIngredient.category || 'ingredient';
        // One line with a unit we can't convert shouldn't break the whole
        // recipe: cost it at $0 and tell the UI which unit needs a conversion.
        let units = 0;
        let unitError;
        try {
            units = await convertToPricingUnits(recipeIngredient.amount, recipeIngredient.unit, category);
        } catch (error) {
            unitError = `Unknown unit '${recipeIngredient.unit}'. Add it under Settings > Unit conversions.`;
        }

        const cost = unitError ? 0 : units * (masterIngredient.latestPricePerGram || 0);
        if (category === 'packaging') packagingTotal += cost;
        else ingredientTotal += cost;

        ingredientCosts.push({
            ingredientId: recipeIngredient.ingredientId,
            name: recipeIngredient.ingredientName,
            groupName: group.groupName,
            groupIndex,
            index,
            category,
            amount: recipeIngredient.amount,
            unit: recipeIngredient.unit,
            pricePerUnit: masterIngredient.latestPricePerGram || 0,
            hasPrice: (masterIngredient.latestPricePerGram || 0) > 0 && !unitError,
            unitError,
            cost,
        });
    }

    return {
        _id: recipe._id,
        recipeName: recipe.recipeName,
        servings: recipe.servings,
        ingredientTotal,
        packagingTotal,
        totalCost: ingredientTotal + packagingTotal,
        ingredientCosts,
    };
};

/**
 * Creates a recipe from a payload where ingredients are specified by name.
 * It finds or creates ingredients as needed.
 * @param {object} recipeData - Recipe data with a text-based ingredient list.
 * @returns {Promise<Object>} The newly created recipe document.
 */
const createRecipeFromText = async (recipeData) => {
  const processedGroups = await processTextIngredients(recipeData.ingredients);

  const newRecipe = new Recipe({
    ...recipeData,
    ingredientGroups: processedGroups,
    ingredients: undefined // Ensure the old field is not saved
  });

  await newRecipe.save();
  return newRecipe;
};

/**
 * Takes a text-based ingredient list and resolves it into a structured
 * list with valid ingredient IDs by finding or creating each ingredient.
 * @param {Array<object>} textIngredients - Array of {name, amount, unit}.
 * @returns {Promise<Array<object>>} The processed ingredients array.
 */
const processTextIngredients = async (textIngredients) => {
  if (!textIngredients || !Array.isArray(textIngredients)) {
    throw new AppError('An ingredients array is required.', 400);
  }

  const groups = [];
  let currentGroup = null;

  for (const item of textIngredients) {
    if (item.isGroupHeader) {
      // If we find a new group header, create a new group object.
      currentGroup = {
        groupName: item.name,
        ingredients: [],
      };
      // Add this new, empty group to our main array.
      groups.push(currentGroup);
      continue; 
    }

    // If we encounter an ingredient before any group header, create a default "Main" group.
    if (!currentGroup) {
      currentGroup = {
        groupName: 'Main',
        ingredients: [],
      };
      groups.push(currentGroup);
    }

    // New items listed under a "Packaging" section are created as packaging.
    const category = /^packag/i.test(currentGroup.groupName.trim()) ? 'packaging' : 'ingredient';
    const ingredientDoc = await findOrCreateIngredient(item.name, category);

    currentGroup.ingredients.push({
      ingredientId: ingredientDoc._id,
      ingredientName: ingredientDoc.name,
      amount: item.amount,
      unit: item.unit,
    });
  }

  return groups;
};

module.exports = {
    findAllRecipes,
    findRecipeById,
    createRecipe,
    updateRecipe,
    deleteRecipeById,
    calculateRecipeCost,
    createRecipeFromText
};