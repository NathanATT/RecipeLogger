const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ingredientSchema = new Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true,
  },

    description: {
        type: String,
        trim: true,
  },

    // 'ingredient' items are priced per gram; 'packaging' items (boxes, bags, labels)
    // are priced per piece and their recipe amounts are counts.
    category: {
        type: String,
        enum: ['ingredient', 'packaging'],
        default: 'ingredient',
  },

  // Price per gram for ingredients, price per piece for packaging
    latestPricePerGram: {
        type: Number,
        default: 0,
  },

    lastUpdated: {
        type: Date,
  },
}, { timestamps: true });


module.exports = mongoose.model('Ingredient', ingredientSchema);


