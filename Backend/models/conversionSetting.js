const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const conversionSettingSchema = new Schema({
  
  key: {
    type: String,
    default: 'global',
    unique: true, // set unique key for only a single copy of conversion 
  },
  // Create map for custom set measurements
  customToGramConversions: {
    type: Map,
    of: Number,
    default: {
      'cup': 250, 
      'tbsp': 15,   
      'tsp': 5,     
    },
  },
  // Pricing defaults, as percentages
  // Profit margin the recipe price analysis starts at (margin on selling price)
  defaultProfitMargin: {
    type: Number,
    default: 30,
    min: 0,
    max: 95,
  },
  // Misc cost (utilities, labour, etc.) added on top of ingredient cost for every recipe
  miscCostPercent: {
    type: Number,
    default: 30,
    min: 0,
  },
}, { timestamps: true });

module.exports = mongoose.model('ConversionSetting', conversionSettingSchema);