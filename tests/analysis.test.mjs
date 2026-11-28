/*
 * analysis.test.mjs - verifies every row of the Section 10 decision table,
 * the Section 15 worked examples, and the Section 9 matching rules.
 *
 * Run from the project root:  node tests/analysis.test.mjs
 */

import assert from 'node:assert';
import fs from 'node:fs';
import {
  getLatestReading,
  analyseCrop,
  getAvailableCropNames,
  calculateFarmStatus
} from '../frontend/src/utils/analysis.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed++;
  } catch (err) {
    console.log(`  FAIL  ${name}`);
    console.log(`        ${err.message}`);
    failed++;
  }
}

const readings = JSON.parse(
  fs.readFileSync(new URL('../backend/data/sensor-readings.json', import.meta.url), 'utf8')
);

const TOMATO = { crop_name: 'Tomato', location: 'Greenhouse A', target_min: 55, target_max: 75, normal_water: 500 };
const LETTUCE = { crop_name: 'Lettuce', location: 'Greenhouse B', target_min: 60, target_max: 80, normal_water: 400 };
const WHEAT = { crop_name: 'Wheat', location: 'North Field', target_min: 35, target_max: 55, normal_water: 300 };
const MAIZE = { crop_name: 'Maize', location: 'South Field', target_min: 50, target_max: 70, normal_water: 600 };

const reading = (over = {}) => ({
  crop_name: 'Tomato',
  timestamp: '2026-08-05T09:00:00',
  soil_moisture: 65,
  temperature: 25,
  rainfall: 0,
  sensor_status: 'Online',
  notes: '',
  ...over
});

console.log('\n--- Section 9: matching and latest timestamp ---');

test('exact case-sensitive match only', () => {
  assert.strictEqual(getLatestReading('tomato', readings), null);
  assert.ok(getLatestReading('Tomato', readings));
});

test('greatest timestamp is selected regardless of array order', () => {
  assert.strictEqual(getLatestReading('Tomato', readings).timestamp, '2026-08-05T09:00:00');
  assert.strictEqual(getLatestReading('Lettuce', readings).timestamp, '2026-08-05T10:00:00');
  assert.strictEqual(getLatestReading('Wheat', readings).timestamp, '2026-08-06T08:00:00');
  assert.strictEqual(getLatestReading('Maize', readings).timestamp, '2026-08-06T09:00:00');
});

test('latest reading is not simply the last array element', () => {
  const last = readings[readings.length - 1];
  assert.notStrictEqual(getLatestReading(last.crop_name, readings).timestamp, last.timestamp);
});

console.log('\n--- Section 10: decision table priority ---');

test('P1 Offline -> Sensor Problem', () => {
  const r = analyseCrop(TOMATO, reading({ sensor_status: 'Offline' }));
  assert.strictEqual(r.condition, 'Sensor Problem');
  assert.strictEqual(r.recommended_water, 'N/A');
  assert.strictEqual(r.action, 'Check sensor');
});

test('P1 beats P2: Faulty + moisture 120 -> Sensor Problem, not Invalid Data', () => {
  const r = analyseCrop(TOMATO, reading({ sensor_status: 'Faulty', soil_moisture: 120 }));
  assert.strictEqual(r.condition, 'Sensor Problem');
});

test('P2 Online + moisture 120 -> Invalid Data with field named', () => {
  const r = analyseCrop(WHEAT, reading({ crop_name: 'Wheat', soil_moisture: 120 }));
  assert.strictEqual(r.condition, 'Invalid Data');
  assert.strictEqual(r.invalid_field, 'soil_moisture');
  assert.strictEqual(r.recommended_water, 'N/A');
  assert.strictEqual(r.action, 'Check reading');
});

test('P2 temperature out of range -> Invalid Data', () => {
  assert.strictEqual(analyseCrop(TOMATO, reading({ temperature: 60 })).condition, 'Invalid Data');
});

test('P3 Dry -> recommends normal_water', () => {
  const r = analyseCrop(TOMATO, reading({ soil_moisture: 42 }));
  assert.strictEqual(r.condition, 'Dry');
  assert.strictEqual(r.recommended_water, 500);
  assert.strictEqual(r.action, 'Water crop');
});

test('P4 Healthy -> 0 L, Monitor', () => {
  const r = analyseCrop(TOMATO, reading({ soil_moisture: 65 }));
  assert.strictEqual(r.condition, 'Healthy');
  assert.strictEqual(r.recommended_water, 0);
  assert.strictEqual(r.action, 'Monitor');
});

test('P5 Too Wet -> 0 L, Stop watering', () => {
  const r = analyseCrop(TOMATO, reading({ soil_moisture: 90 }));
  assert.strictEqual(r.condition, 'Too Wet');
  assert.strictEqual(r.action, 'Stop watering');
});

console.log('\n--- Section 10: boundary rules ---');

test('moisture exactly target_min is Healthy', () => {
  assert.strictEqual(analyseCrop(TOMATO, reading({ soil_moisture: 55 })).condition, 'Healthy');
});

test('moisture exactly target_max is Healthy', () => {
  assert.strictEqual(analyseCrop(TOMATO, reading({ soil_moisture: 75 })).condition, 'Healthy');
});

test('temperature exactly 35 is NOT high', () => {
  assert.ok(!analyseCrop(TOMATO, reading({ temperature: 35 })).alerts.includes('High temperature'));
});

test('temperature 35.1 IS high', () => {
  assert.ok(analyseCrop(TOMATO, reading({ temperature: 35.1 })).alerts.includes('High temperature'));
});

test('rainfall exactly 5 adds Rain detected', () => {
  assert.ok(analyseCrop(TOMATO, reading({ rainfall: 5 })).alerts.includes('Rain detected'));
});

test('rainfall 4.9 does not', () => {
  assert.ok(!analyseCrop(TOMATO, reading({ rainfall: 4.9 })).alerts.includes('Rain detected'));
});

test('alerts never change recommended water', () => {
  const r = analyseCrop(TOMATO, reading({ soil_moisture: 42, temperature: 40, rainfall: 10 }));
  assert.strictEqual(r.recommended_water, 500);
  assert.strictEqual(r.condition, 'Dry');
});

test('no alerts on a Sensor Problem reading', () => {
  const r = analyseCrop(TOMATO, reading({ sensor_status: 'Faulty', temperature: 45 }));
  assert.ok(!r.alerts.includes('High temperature'));
});

console.log('\n--- Section 15: worked examples ---');

test('Example 1 - Dry Tomato with high temperature', () => {
  const r = analyseCrop(TOMATO, getLatestReading('Tomato', readings));
  assert.strictEqual(r.condition, 'Dry');
  assert.strictEqual(r.recommended_water, 500);
  assert.ok(r.alerts.includes('High temperature'));
  assert.strictEqual(r.action, 'Water crop');
});

test('Example 2 - Faulty Maize sensor', () => {
  const r = analyseCrop(MAIZE, getLatestReading('Maize', readings));
  assert.strictEqual(r.condition, 'Sensor Problem');
  assert.strictEqual(r.recommended_water, 'N/A');
  assert.strictEqual(r.action, 'Check sensor');
});

test('Example 3 - historical invalid Wheat reading is returned and labelled', () => {
  const older = readings.find((r) => r.crop_name === 'Wheat' && r.soil_moisture === 120);
  assert.ok(older, 'invalid reading must exist in the file');
  assert.notStrictEqual(older.timestamp, getLatestReading('Wheat', readings).timestamp);
  const r = analyseCrop(WHEAT, older);
  assert.strictEqual(r.condition, 'Invalid Data');
  assert.strictEqual(r.invalid_field, 'soil_moisture');
});

console.log('\n--- Section 16: required latest cases ---');

test('latest Lettuce is Healthy', () => {
  assert.strictEqual(analyseCrop(LETTUCE, getLatestReading('Lettuce', readings)).condition, 'Healthy');
});

test('latest Wheat is Too Wet with Rain detected', () => {
  const r = analyseCrop(WHEAT, getLatestReading('Wheat', readings));
  assert.strictEqual(r.condition, 'Too Wet');
  assert.ok(r.alerts.includes('Rain detected'));
});

console.log('\n--- Section 10: Overall Farm Status ---');

const analyse = (card) => analyseCrop(card, getLatestReading(card.crop_name, readings));

test('no cards -> No Crops', () => {
  assert.strictEqual(calculateFarmStatus([], true), 'No Crops');
});

test('cards but no sensor data -> Sensor Feed Unavailable', () => {
  const results = [analyseCrop(TOMATO, null)];
  assert.strictEqual(calculateFarmStatus(results, false), 'Sensor Feed Unavailable');
});

test('No Crops takes priority over Sensor Feed Unavailable', () => {
  assert.strictEqual(calculateFarmStatus([], false), 'No Crops');
});

test('any Sensor Problem -> Critical', () => {
  assert.strictEqual(calculateFarmStatus([analyse(TOMATO), analyse(MAIZE)], true), 'Critical');
});

test('three seeded cards -> Watch (Tomato Dry)', () => {
  assert.strictEqual(calculateFarmStatus([analyse(TOMATO), analyse(LETTUCE), analyse(WHEAT)], true), 'Watch');
});

test('all four cards -> Critical (Maize Faulty)', () => {
  assert.strictEqual(
    calculateFarmStatus([analyse(TOMATO), analyse(LETTUCE), analyse(WHEAT), analyse(MAIZE)], true),
    'Critical'
  );
});

test('Rain detected alone does not change status', () => {
  const healthyRainy = analyseCrop(TOMATO, reading({ soil_moisture: 65, rainfall: 12 }));
  assert.strictEqual(calculateFarmStatus([healthyRainy], true), 'Normal');
});

test('High temperature alone -> Watch', () => {
  const hot = analyseCrop(TOMATO, reading({ soil_moisture: 65, temperature: 40 }));
  assert.strictEqual(calculateFarmStatus([hot], true), 'Watch');
});

console.log('\n--- Section 6: Create dropdown ---');

test('available names exclude crops that already have cards', () => {
  const crops = [{ crop_name: 'Tomato' }, { crop_name: 'Lettuce' }, { crop_name: 'Wheat' }];
  assert.deepStrictEqual(getAvailableCropNames(readings, crops), ['Maize']);
});

test('deleting a card makes its name available again', () => {
  const crops = [{ crop_name: 'Tomato' }, { crop_name: 'Lettuce' }];
  assert.deepStrictEqual(getAvailableCropNames(readings, crops), ['Maize', 'Wheat']);
});

test('no readings -> empty dropdown', () => {
  assert.deepStrictEqual(getAvailableCropNames([], []), []);
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
