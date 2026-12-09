const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const ConversionSetting = require('./models/conversionSetting');
const recipeRoutes = require('./routes/recipeRoutes');
const ingredientRoutes = require('./routes/ingredientRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const settingRoutes = require('./routes/settingRoutes');

async function initializeSettings() {
  try {
    const settings = await ConversionSetting.findOne({ key: 'global' });
    if (!settings) {
      console.log('No global settings found. Creating default settings...');
      await new ConversionSetting().save();
    }
  } catch (error) {
    console.error('Error initializing settings:', error);
  }
}

// Reuse one connection across requests (and across warm serverless invocations).
let connectionPromise = null;
function connectDB() {
  if (!process.env.MONGO_URI) {
    return Promise.reject(new Error('MONGO_URI is not defined in your environment variables.'));
  }
  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGO_URI)
      .then(async (conn) => {
        console.log('Successfully connected to MongoDB!');
        await initializeSettings();
        return conn;
      })
      .catch((err) => {
        connectionPromise = null; // allow a retry on the next request
        throw err;
      });
  }
  return connectionPromise;
}

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());

app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err);
    res.status(500).json({ message: 'Database connection failed.' });
  }
});

app.use('/api/recipes', recipeRoutes);
app.use('/api/ingredients', ingredientRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/settings', settingRoutes);

module.exports = { app, connectDB };
