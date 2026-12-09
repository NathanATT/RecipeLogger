const ConversionSetting = require('../models/conversionSetting');
const { clearSettingsCache } = require('./unitConversionService');

// Custom error for better handling
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

const findGlobalSettings = async () => {
    const settings = await ConversionSetting.findOne({ key: 'global' });
    if (!settings) {
        throw new AppError('Global settings document not found. The application may need to be restarted.', 500);
    }
    return settings;
};

const parsePercent = (value, name, max) => {
    const n = Number(value);
    if (value === null || value === '' || !isFinite(n) || n < 0 || (max !== undefined && n > max)) {
        throw new AppError(`\`${name}\` must be a number between 0 and ${max ?? 'any positive value'}.`, 400);
    }
    return n;
};

const updateGlobalSettings = async (updateData) => {
    const { customToGramConversions, defaultProfitMargin, miscCostPercent } = updateData;
    const $set = {};

    if (customToGramConversions !== undefined) {
        if (!customToGramConversions || typeof customToGramConversions !== 'object') {
            throw new AppError('Invalid data format. `customToGramConversions` must be an object.', 400);
        }
        $set.customToGramConversions = new Map(Object.entries(customToGramConversions));
    }
    if (defaultProfitMargin !== undefined) {
        $set.defaultProfitMargin = parsePercent(defaultProfitMargin, 'defaultProfitMargin', 95);
    }
    if (miscCostPercent !== undefined) {
        $set.miscCostPercent = parsePercent(miscCostPercent, 'miscCostPercent');
    }
    if (Object.keys($set).length === 0) {
        throw new AppError('Nothing to update.', 400);
    }

    // Find the single settings document and update it.
    const updatedSettings = await ConversionSetting.findOneAndUpdate(
        { key: 'global' },
        { $set },
        { new: true, runValidators: true }
    );

    if (!updatedSettings) {
        throw new AppError('Could not find settings to update.', 404);
    }

    clearSettingsCache();
    return updatedSettings;
};

module.exports = {
  findGlobalSettings,
  updateGlobalSettings,
};
