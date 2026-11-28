// Crop Card request validation. Rules are declared as data rather than a
// wall of if-statements, so the field list and its limits read at a glance.
// Authoritative even though the React form validates too.

const ApiError = require('../lib/ApiError');
const { LIMITS } = require('../config');

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

// typeof, not truthiness: "55" has to fail, and 0 has to pass.
const between = (field, { min, max, exclusiveMin = false }) => ({
  field,
  validate(value) {
    if (!isNumber(value)) return `${field} must be a number`;
    if (exclusiveMin ? value <= min : value < min) {
      return `${field} must be ${exclusiveMin ? 'greater than' : 'at least'} ${min}`;
    }
    if (value > max) return `${field} must be at most ${max}`;
    return null;
  }
});

const cardRules = [
  {
    field: 'location',
    validate(value) {
      if (typeof value !== 'string' || value.trim().length < LIMITS.location.min) {
        return 'location is required';
      }
      if (value.trim().length > LIMITS.location.max) {
        return `location must be ${LIMITS.location.max} characters or fewer`;
      }
      return null;
    }
  },

  between('target_min', LIMITS.target),
  between('target_max', LIMITS.target),
  between('normal_water', { ...LIMITS.water, exclusiveMin: true }),

  {
    field: 'notes',
    validate(value) {
      if (value === undefined || value === null) return null;
      if (typeof value !== 'string') return 'notes must be a string';
      if (value.length > LIMITS.notes.max) {
        return `notes must be ${LIMITS.notes.max} characters or fewer`;
      }
      return null;
    }
  }
];

// Returns a clean record, or throws a 400 naming the first problem.
function checkCard(body = {}) {
  for (const rule of cardRules) {
    const problem = rule.validate(body[rule.field]);
    if (problem) throw ApiError.badRequest(problem);
  }

  // Checked last, once both values are known to be numbers.
  if (body.target_min >= body.target_max) {
    throw ApiError.badRequest('target_min must be less than target_max');
  }

  return {
    location: body.location.trim(),
    target_min: body.target_min,
    target_max: body.target_max,
    normal_water: body.normal_water,
    notes: typeof body.notes === 'string' ? body.notes : ''
  };
}

module.exports = { checkCard };
