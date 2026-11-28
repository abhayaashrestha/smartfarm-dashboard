// Read-only sensor feed. There are deliberately no write routes here.
// Returns raw readings: no condition, water or status is calculated.

const express = require('express');

const ApiError = require('../lib/ApiError');
const { loadReadings, SensorFileError } = require('../validation/sensorFile');

const router = express.Router();

router.get('/', (req, res) => {
  try {
    res.json(loadReadings());
  } catch (err) {
    if (err instanceof SensorFileError) {
      // Reason goes to the log; the client gets one message.
      console.error(`[sensor] file rejected: ${err.message}`);
      throw ApiError.invalidSensorFile();
    }
    throw err;
  }
});

module.exports = router;
