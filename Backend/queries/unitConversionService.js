const convert = require('convert-units');
const ConversionSetting = require('../models/conversionSetting');

let globalSettings = null;
let lastFetched = 0;
// Short, so a settings change made on another serverless instance applies quickly.
const CACHE_DURATION = 10 * 1000; // 10 seconds

const getGlobalSettings = async () => {
    const now = Date.now();
    if (globalSettings && (now - lastFetched < CACHE_DURATION)) {
        return globalSettings;
    }
    
    globalSettings = await ConversionSetting.findOne({ key: 'global' });
    if (!globalSettings) {
        // extra catch just in case 
        throw new Error('Global conversion settings are not configured.');
    }
    lastFetched = now;
    return globalSettings;
};


const convertToGrams = async (amount, unit) => {
    const fromUnit = unit.toLowerCase();

    // 1. Base Case: Already in grams.
    if (fromUnit === 'g' || fromUnit === 'gram') {
        return amount;
    }

    // 2. Custom Conversion: Check our global settings first.
    const settings = await getGlobalSettings();
    const customConversionFactor = settings.customToGramConversions.get(fromUnit);
    if (customConversionFactor) {
        return amount * customConversionFactor;
    }

    // 3. Standard Conversion: Fall back to the convert-units library.
    try {
        return convert(amount).from(fromUnit).to('g');
    } catch (error) {
        throw new Error(
        `Cannot convert from '${unit}' to grams. ` +
        `The unit is not a standard convertible unit and has no custom setting defined.`
        );
    }
};

/**
 * Converts an amount to the unit an item is priced in: grams for ingredients,
 * pieces for packaging (packaging amounts are counts whatever unit is written).
 */
const convertToPricingUnits = async (amount, unit, category) => {
    if (category === 'packaging') {
        return Number(amount);
    }
    return convertToGrams(amount, unit);
};

// Drop the cached settings so a settings change applies straight away.
const clearSettingsCache = () => {
    globalSettings = null;
    lastFetched = 0;
};

module.exports = {
  convertToGrams,
  convertToPricingUnits,
  clearSettingsCache,
};