// Create and Edit share this form. On edit crop_name is read-only and is not
// sent, because it's the join key. Numbers go out as numbers - text inputs
// hand back strings and the API rejects those.

import { useState } from 'react';

export default function CropForm({ mode, crop, freeNames = [], onSubmit, onCancel }) {
  const isEdit = mode === 'edit';

  const [values, setValues] = useState({
    crop_name: isEdit ? crop.crop_name : freeNames[0] || '',
    location: isEdit ? crop.location : '',
    target_min: isEdit ? String(crop.target_min) : '',
    target_max: isEdit ? String(crop.target_max) : '',
    normal_water: isEdit ? String(crop.normal_water) : '',
    notes: isEdit ? crop.notes : ''
  });

  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const setField = (field) => (event) =>
    setValues((prev) => ({ ...prev, [field]: event.target.value }));

  // Fast feedback only; the backend checks all of this again.
  const validate = () => {
    if (!values.crop_name) return 'A crop name must be selected.';
    if (!values.location.trim()) return 'Location is required.';
    if (values.location.trim().length > 100) return 'Location must be 100 characters or fewer.';

    const min = Number(values.target_min);
    const max = Number(values.target_max);
    const water = Number(values.normal_water);

    if (values.target_min === '' || Number.isNaN(min)) return 'Target min must be a number.';
    if (values.target_max === '' || Number.isNaN(max)) return 'Target max must be a number.';
    if (min < 0 || min > 100) return 'Target min must be between 0 and 100.';
    if (max < 0 || max > 100) return 'Target max must be between 0 and 100.';
    if (min >= max) return 'Target min must be less than target max.';

    if (values.normal_water === '' || Number.isNaN(water)) return 'Normal water must be a number.';
    if (water <= 0 || water > 10000) return 'Normal water must be above 0 and at most 10000 litres.';

    if (values.notes.length > 500) return 'Notes must be 500 characters or fewer.';
    return null;
  };

  const handleSubmit = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      location: values.location.trim(),
      target_min: Number(values.target_min),
      target_max: Number(values.target_max),
      normal_water: Number(values.normal_water),
      notes: values.notes
    };
    if (!isEdit) payload.crop_name = values.crop_name;

    try {
      await onSubmit(payload);
    } catch (err) {
      // Shows backend messages like "crop_name already exists".
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="modal__box">
        <h2 className="modal__title">{isEdit ? `Edit ${crop.crop_name}` : 'Add Crop Card'}</h2>

        {error && <div className="banner banner--error">{error}</div>}

        <label className="field">
          <span>Crop name</span>
          {isEdit ? (
            <input value={values.crop_name} readOnly disabled className="input input--readonly" />
          ) : (
            <select className="input" value={values.crop_name} onChange={setField('crop_name')}>
              {freeNames.length === 0 && <option value="">No crop names available</option>}
              {freeNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
          {isEdit && <small>crop_name is the join key and cannot be changed.</small>}
        </label>

        <label className="field">
          <span>Location</span>
          <input
            className="input"
            value={values.location}
            onChange={setField('location')}
            maxLength={100}
            placeholder="Greenhouse A"
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Target min (%)</span>
            <input
              className="input"
              type="number"
              value={values.target_min}
              onChange={setField('target_min')}
            />
          </label>

          <label className="field">
            <span>Target max (%)</span>
            <input
              className="input"
              type="number"
              value={values.target_max}
              onChange={setField('target_max')}
            />
          </label>
        </div>

        <label className="field">
          <span>Normal water (litres)</span>
          <input
            className="input"
            type="number"
            value={values.normal_water}
            onChange={setField('normal_water')}
          />
        </label>

        <label className="field">
          <span>Notes (optional)</span>
          <textarea
            className="input"
            rows={2}
            value={values.notes}
            onChange={setField('notes')}
            maxLength={500}
          />
        </label>

        <div className="modal__actions">
          <button className="btn" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button
            className="btn btn--primary"
            onClick={handleSubmit}
            disabled={saving || (!isEdit && freeNames.length === 0)}
          >
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create card'}
          </button>
        </div>
      </div>
    </div>
  );
}
