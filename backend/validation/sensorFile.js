// Structural validation of the sensor feed.
//
// Structural error  -> file is unusable (bad JSON, wrong counts, missing or
//                      extra field, wrong type, bad or repeated timestamp,
//                      unknown status). GET /api/readings returns 500.
// Invalid Data      -> object is fine, one Online number is out of business
//                      range. Returned as-is; React labels it.
//
// So this file checks shape only. Checking business ranges here would suppress
// the reading the assignment requires to be delivered.

const fs = require('fs');
const {
  READINGS_FILE, CROPS, SENSOR_STATUSES, READING_FIELDS,
  TOTAL_READINGS, READINGS_PER_CROP
} = require('../config');

class SensorFileError extends Error {
  constructor(reason) {
    super(reason);
    this.name = 'SensorFileError';
  }
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

// The pattern alone would accept 2026-02-31T25:00:00, so the parts are
// range-checked and the day compared against the length of that month.
function isTimestamp(value) {
  if (typeof value !== 'string') return false;

  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(value);
  if (!parts) return false;

  const [, year, month, day, hour, min, sec] = parts.map(Number);
  if (month < 1 || month > 12) return false;
  if (hour > 23 || min > 59 || sec > 59) return false;

  return day >= 1 && day <= new Date(year, month, 0).getDate();
}

// Ordered checks. Each throws, so a rejection says which one failed.
const checks = [
  function shape(readings) {
    if (!Array.isArray(readings)) throw new SensorFileError('top-level value is not an array');
    if (readings.length !== TOTAL_READINGS) {
      throw new SensorFileError(`expected ${TOTAL_READINGS} readings, found ${readings.length}`);
    }
  },

  function fieldSet(readings) {
    readings.forEach((reading, i) => {
      if (!isObject(reading)) throw new SensorFileError(`reading ${i} is not an object`);

      // Exactly seven fields: nothing missing, nothing extra.
      const keys = Object.keys(reading);
      if (keys.length !== READING_FIELDS.length) {
        throw new SensorFileError(`reading ${i} has ${keys.length} fields, expected ${READING_FIELDS.length}`);
      }
      const absent = READING_FIELDS.find((f) => !keys.includes(f));
      if (absent) throw new SensorFileError(`reading ${i} is missing "${absent}"`);
    });
  },

  function types(readings) {
    readings.forEach((reading, i) => {
      const reject = (why) => { throw new SensorFileError(`reading ${i}: ${why}`); };

      if (!CROPS.includes(reading.crop_name)) reject('unknown crop_name');
      if (!isTimestamp(reading.timestamp)) reject('invalid timestamp');
      if (!isNumber(reading.soil_moisture)) reject('soil_moisture is not a number');
      if (!isNumber(reading.temperature)) reject('temperature is not a number');
      if (!isNumber(reading.rainfall)) reject('rainfall is not a number');
      if (!SENSOR_STATUSES.includes(reading.sensor_status)) reject('unknown sensor_status');
      if (typeof reading.notes !== 'string') reject('notes is not a string');
    });
  },

  function perCrop(readings) {
    for (const crop of CROPS) {
      const forCrop = readings.filter((r) => r.crop_name === crop);

      if (forCrop.length !== READINGS_PER_CROP) {
        throw new SensorFileError(`expected ${READINGS_PER_CROP} ${crop} readings, found ${forCrop.length}`);
      }

      // Distinct within a crop. Reuse across crops is allowed.
      const stamps = forCrop.map((r) => r.timestamp);
      if (new Set(stamps).size !== stamps.length) {
        throw new SensorFileError(`duplicate timestamp within ${crop} readings`);
      }
    }
  }
];

// Read from disk on every call, with no cache, so a replaced file is picked up
// by Refresh without restarting the backend.
function loadReadings() {
  let text;
  try {
    text = fs.readFileSync(READINGS_FILE, 'utf8');
  } catch {
    throw new SensorFileError('file could not be read');
  }

  let readings;
  try {
    readings = JSON.parse(text);
  } catch {
    throw new SensorFileError('file is not valid JSON');
  }

  for (const check of checks) check(readings);
  return readings;
}

// Used to confirm a POSTed crop_name really exists in the feed.
function feedCropNames() {
  return [...new Set(loadReadings().map((r) => r.crop_name))];
}

module.exports = { loadReadings, feedCropNames, SensorFileError };
