// Crop analysis. Pure functions only - no fetch, no React, no side effects.
// Every card and every Sensor History row calls analyseCrop, so the decision
// rules exist in exactly one place.

const BOUNDS = {
  soil_moisture: [0, 100],
  temperature: [0, 50],
  rainfall: [0, 50]
};

const HOT_C = 35;   // above this, not equal to it
const WET_MM = 5;   // at or above this

// Crop names in the feed that do not have a card yet.
export function getAvailableCropNames(readings, crops) {
  if (!Array.isArray(readings)) return [];
  const taken = new Set((crops || []).map((c) => c.crop_name));
  return [...new Set(readings.map((r) => r.crop_name))]
    .filter((name) => !taken.has(name))
    .sort();
}

// Newest reading for one crop. Matching is exact and case-sensitive.
// Timestamps share a fixed zero-padded width, so string order is date order.
export function getLatestReading(cropName, readings) {
  if (!Array.isArray(readings)) return null;
  const forCrop = readings.filter((r) => r.crop_name === cropName);
  return [...forCrop].sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0] ?? null;
}

// First field outside its business range, or null.
function outOfRangeField(reading) {
  for (const field of Object.keys(BOUNDS)) {
    const [low, high] = BOUNDS[field];
    const value = reading[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) {
      return field;
    }
  }
  return null;
}

// Applies the decision table. Priority is strict: the first match wins and
// later rows are never reached. High temperature and rain are alerts only -
// they never become the condition and never change recommended water.
export function analyseCrop(cropCard, reading) {
  if (!reading) {
    return {
      crop: cropCard,
      latest_reading: null,
      condition: 'N/A',
      recommended_water: 'N/A',
      alerts: [],
      action: 'N/A',
      invalid_field: null
    };
  }

  const shared = { crop: cropCard, latest_reading: reading, invalid_field: null };

  // 1. Sensor state is checked before any value.
  if (reading.sensor_status === 'Offline' || reading.sensor_status === 'Faulty') {
    return {
      ...shared,
      condition: 'Sensor Problem',
      recommended_water: 'N/A',
      alerts: ['Check sensor'],
      action: 'Check sensor'
    };
  }

  // 2. Structurally fine, but the number is impossible.
  const badField = outOfRangeField(reading);
  if (badField) {
    return {
      ...shared,
      condition: 'Invalid Data',
      recommended_water: 'N/A',
      alerts: [`Invalid ${badField}`],
      action: 'Check reading',
      invalid_field: badField
    };
  }

  // 3-5. Moisture against the card's target range. Equal to either bound is Healthy.
  const moisture = reading.soil_moisture;
  let condition, recommended_water, action;

  if (moisture < cropCard.target_min) {
    condition = 'Dry';
    recommended_water = cropCard.normal_water;
    action = 'Water crop';
  } else if (moisture <= cropCard.target_max) {
    condition = 'Healthy';
    recommended_water = 0;
    action = 'Monitor';
  } else {
    condition = 'Too Wet';
    recommended_water = 0;
    action = 'Stop watering';
  }

  const alerts = [];
  if (reading.temperature > HOT_C) alerts.push('High temperature');
  if (reading.rainfall >= WET_MM) alerts.push('Rain detected');

  return { ...shared, condition, recommended_water, alerts, action };
}

// Overall status. Rain alone never moves it off Normal.
export function calculateFarmStatus(results, sensorDataLoaded = true) {
  if (!results || results.length === 0) return 'No Crops';
  if (!sensorDataLoaded) return 'Sensor Feed Unavailable';

  const anyCondition = (name) => results.some((r) => r.condition === name);

  if (anyCondition('Sensor Problem') || anyCondition('Invalid Data')) return 'Critical';

  const anyHot = results.some((r) => r.alerts.includes('High temperature'));
  if (anyCondition('Dry') || anyCondition('Too Wet') || anyHot) return 'Watch';

  return 'Normal';
}
