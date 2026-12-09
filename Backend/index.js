if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

const { app, connectDB } = require('./app');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((e) => {
    console.error('Failed to connect to MongoDB:', e);
    process.exit(1);
  });
