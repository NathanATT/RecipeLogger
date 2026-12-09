// Vercel serverless entry point: serves the Express API under /api/*.
const { app } = require('../Backend/app');

module.exports = app;
