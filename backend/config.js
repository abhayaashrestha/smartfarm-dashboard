// Constants and domain vocabulary. Nothing else hard-codes a crop name,
// status or limit.

const path = require('path');

module.exports = {
  PORT: process.env.PORT || 3001,

  DB_FILE: path.join(__dirname, 'db', 'smartfarm.db'),
  SCHEMA_FILE: path.join(__dirname, 'db', 'init.sql'),
  READINGS_FILE: path.join(__dirname, 'data', 'sensor-readings.json'),

  // Domain vocabulary
  CROPS: ['Tomato', 'Lettuce', 'Wheat', 'Maize'],
  SENSOR_STATUSES: ['Online', 'Offline', 'Faulty'],
  READING_FIELDS: [
    'crop_name',
    'timestamp',
    'soil_moisture',
    'temperature',
    'rainfall',
    'sensor_status',
    'notes'
  ],

  // Sensor file shape
  TOTAL_READINGS: 20,
  READINGS_PER_CROP: 5,

  // Card field limits
  LIMITS: {
    location: { min: 1, max: 100 },
    target: { min: 0, max: 100 },
    water: { min: 0, max: 10000 },
    notes: { max: 500 }
  },

  // Maize is deliberately absent so Create can be tested straight away.
  SEED_CARDS: [
    { crop_name: 'Tomato',  location: 'Greenhouse A', target_min: 55, target_max: 75, normal_water: 500, notes: 'Check each morning' },
    { crop_name: 'Lettuce', location: 'Greenhouse B', target_min: 60, target_max: 80, normal_water: 400, notes: 'Shade cloth in use' },
    { crop_name: 'Wheat',   location: 'North Field',  target_min: 35, target_max: 55, normal_water: 300, notes: 'Rain-fed paddock' }
  ]
};
