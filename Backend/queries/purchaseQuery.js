const Purchase = require('../models/Purchase');
const Ingredient = require('../models/Ingredient');
const { convertToPricingUnits } = require("../queries/unitConversionService")

class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
    }
}

const SORTABLE_FIELDS = ['purchaseDate', 'price', 'quantityPurchased', 'purchaseUnit', 'createdAt', 'ingredientId.name'];

// Match user text literally inside a regex.
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Parse a date filter or purchase date, rejecting junk with a 400 instead of a crash.
const toDate = (value, label) => {
    const date = new Date(value);
    if (isNaN(date.getTime())) throw new AppError(`${label} is not a valid date.`, 400);
    return date;
};


// Function to find all purchases
const findAllPurchases = async () => {
    try {
        const purchases = await Purchase.find().populate('ingredientId', 'name').sort({ purchaseDate: -1 });
        return purchases;
    } catch (e) {
        throw new Error('Error creating purchase:'+ e.message)
    }
}

/**
 * Finds all purchases with advanced filtering, sorting, and pagination.
 * @param {object} query - The query parameters from the request (e.g., req.query).
 */
const findAndManagePurchases = async (query) => {
    const {
        page = 1,
        limit = 10,
        sortBy = "purchaseDate",
        order = "desc",
        search = "",
        startDate,
        endDate,
    } = query;

    const filter = {};

    if (search) {
        const ingredients = await Ingredient.find({
        name: { $regex: escapeRegExp(search), $options: "i" },
        }).select("_id");

        const ingredientIds = ingredients.map((ing) => ing._id);

        if (ingredientIds.length === 0) {
        return {
            purchases: [],
            totalPages: 0,
            currentPage: 1,
        };
        }

        filter.ingredientId = { $in: ingredientIds };
    }

    if (startDate || endDate) {
        filter.purchaseDate = {};
        if (startDate) filter.purchaseDate.$gte = toDate(startDate, 'Start date');
        if (endDate) {
            // A bare YYYY-MM-DD end date means "up to the end of that day".
            const end = /^\d{4}-\d{2}-\d{2}$/.test(String(endDate)) ? `${endDate}T23:59:59.999Z` : endDate;
            filter.purchaseDate.$lte = toDate(end, 'End date');
        }
    }

    const direction = order === "asc" ? 1 : -1;
    const sortField = SORTABLE_FIELDS.includes(sortBy) ? sortBy : "purchaseDate";

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 500);
    const skip = (pageNum - 1) * limitNum;

    let purchases;
    if (sortField === "ingredientId.name") {
        // The name lives on the ingredient, so join it in before sorting.
        purchases = await Purchase.aggregate([
            { $match: filter },
            { $lookup: { from: Ingredient.collection.name, localField: "ingredientId", foreignField: "_id", as: "ingredientId" } },
            { $unwind: { path: "$ingredientId", preserveNullAndEmptyArrays: true } },
            { $addFields: { _sortName: { $toLower: { $ifNull: ["$ingredientId.name", ""] } } } },
            { $sort: { _sortName: direction, purchaseDate: -1, _id: 1 } },
            { $skip: skip },
            { $limit: limitNum },
            { $project: { _sortName: 0, "ingredientId.description": 0, "ingredientId.category": 0,
                "ingredientId.latestPricePerGram": 0, "ingredientId.lastUpdated": 0,
                "ingredientId.createdAt": 0, "ingredientId.updatedAt": 0, "ingredientId.__v": 0 } },
        ]);
    } else {
        purchases = await Purchase.find(filter)
            .populate("ingredientId", "name")
            .sort({ [sortField]: direction, _id: 1 })
            .skip(skip)
            .limit(limitNum)
            .lean(); // Use .lean() for faster read-only queries
    }

    const totalPurchases = await Purchase.countDocuments(filter);

    return {
        purchases,
        totalPages: Math.ceil(totalPurchases / limitNum),
        currentPage: pageNum,
    };
};


const createPurchaseAndUpdateIngredient = async (purchaseData) => {
    const { ingredientId, quantityPurchased, purchaseUnit, price, purchaseDate } = purchaseData || {};
    if (!ingredientId || !quantityPurchased || !purchaseUnit || price === undefined || price === null || price === '') {
        throw new AppError('All fields are required', 400);
    }
    if (!(Number(quantityPurchased) > 0) || !(Number(price) >= 0)) {
        throw new AppError('Quantity and price must be positive numbers.', 400);
    }
    if (purchaseDate) toDate(purchaseDate, 'Purchase date');

    const ingredient = await Ingredient.findById(ingredientId);
    if (!ingredient) {
        throw new AppError('Ingredient not found', 404);
    }

    // Grams for ingredients, pieces for packaging. Work this out before saving
    // anything so a bad unit doesn't leave an orphan purchase behind.
    let totalUnits;
    try {
        totalUnits = await convertToPricingUnits(quantityPurchased, purchaseUnit, ingredient.category);
    } catch (e) {
        throw new AppError(e.message, 400);
    }
    const pricePerUnit = price / totalUnits;

    if (isNaN(pricePerUnit) || !isFinite(pricePerUnit)) {
        throw new AppError(`Calculation resulted in an invalid number: ${pricePerUnit}. Check inputs.`, 400);
    }

    const purchase = new Purchase(purchaseData);
    await purchase.save();

    ingredient.latestPricePerGram = pricePerUnit;
    ingredient.lastUpdated = purchase.purchaseDate || new Date();
    await ingredient.save();
    return { purchase };
}

module.exports = {
    findAllPurchases,
    createPurchaseAndUpdateIngredient,
    findAndManagePurchases
};