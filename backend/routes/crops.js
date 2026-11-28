// Crop Card CRUD.
// Handlers validate, call the repository, and throw ApiError. They never
// write SQL and never format a response body. better-sqlite3 is
// synchronous, so a throw reaches the error middleware on its own.

const express = require('express');

const ApiError = require('../lib/ApiError');
const { cropStore } = require('../db');
const { checkCard } = require('../validation/cropCard');
const { feedCropNames, SensorFileError } = require('../validation/sensorFile');

const router = express.Router();

// Loads the card or throws 404.
function findCardOr404(id) {
  const card = cropStore.findById(id);
  if (!card) throw ApiError.notFound();
  return card;
}

router.get('/', (req, res) => {
  res.json(cropStore.findAll());
});

router.get('/:id', (req, res) => {
  res.json(findCardOr404(req.params.id));
});

router.post('/', (req, res) => {
  const { crop_name } = req.body || {};

  if (typeof crop_name !== 'string' || crop_name.trim().length === 0) {
    throw ApiError.badRequest('crop_name is required');
  }

  const fields = checkCard(req.body);

  // Re-read the feed rather than trust the dropdown.
  let names;
  try {
    names = feedCropNames();
  } catch (err) {
    if (err instanceof SensorFileError) throw ApiError.invalidSensorFile();
    throw err;
  }

  if (!names.includes(crop_name)) {
    throw ApiError.badRequest('crop_name does not exist in sensor data');
  }

  // Explicit check for a clean 409; the UNIQUE constraint is the backstop.
  if (cropStore.findByName(crop_name)) {
    throw ApiError.conflict('crop_name already exists');
  }

  try {
    res.status(201).json(cropStore.create({ crop_name, ...fields }));
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      throw ApiError.conflict('crop_name already exists');
    }
    throw err;
  }
});

router.put('/:id', (req, res) => {
  const existing = findCardOr404(req.params.id);
  const { crop_name } = req.body || {};

  // The join key is immutable: omit it or send it unchanged, nothing else.
  if (crop_name !== undefined && crop_name !== existing.crop_name) {
    throw ApiError.badRequest('crop_name cannot be changed');
  }

  const fields = checkCard(req.body);
  res.json(cropStore.update(existing.id, fields));
});

router.delete('/:id', (req, res) => {
  const existing = findCardOr404(req.params.id);
  cropStore.remove(existing.id);

  // Card only. Nothing here can touch the sensor file.
  res.json({ deleted: true, id: existing.id });
});

module.exports = router;
