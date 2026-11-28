// Application assembly. Everything substantial lives in config, db,
// validation, routes, middleware and lib.

const express = require('express');
const cors = require('cors');

const { PORT } = require('./config');
const { seedIfEmpty } = require('./db');
const cropRoutes = require('./routes/crops');
const readingRoutes = require('./routes/readings');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors());          // frontend runs on a different port
app.use(express.json());  // populates req.body for POST and PUT

app.use('/api/crops', cropRoutes);
app.use('/api/readings', readingRoutes);

// Fallbacks last.
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  const seeded = seedIfEmpty();
  if (seeded) {
    console.log('Seeded 3 crop cards (Tomato, Lettuce, Wheat). Maize is left for the UI.');
  }
  app.listen(PORT, () => {
    console.log(`SmartFarm backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
