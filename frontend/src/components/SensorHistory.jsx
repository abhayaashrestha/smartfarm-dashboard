// All five readings for one crop, newest first. Each row goes through the
// same analyseCrop as the dashboard, so the old out-of-range reading gets
// labelled Invalid Data without duplicating a single rule.

import { analyseCrop } from '../utils/analysis.js';

const TONE = {
  Dry: 'is-dry',
  Healthy: 'is-healthy',
  'Too Wet': 'is-wet',
  'Sensor Problem': 'is-problem',
  'Invalid Data': 'is-invalid'
};

export default function SensorHistory({ crop, readings, onClose }) {
  // Exact match, newest first.
  const history = readings
    .filter((r) => r.crop_name === crop.crop_name)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal__box modal__box--wide" onClick={(e) => e.stopPropagation()}>
        <header className="modal__head">
          <div>
            <h2 className="modal__title">Sensor history</h2>
            <p className="modal__sub">
              {crop.crop_name} &middot; target {crop.target_min}&ndash;{crop.target_max}% &middot; read-only feed data
            </p>
          </div>
          <button className="btn btn--ghost" onClick={onClose}>Close</button>
        </header>

        {history.length === 0 ? (
          <p className="nodata">No readings match this crop name.</p>
        ) : (
          <div className="table-wrap">
            <table className="history">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Moisture</th>
                  <th>Temp</th>
                  <th>Rain</th>
                  <th>Status</th>
                  <th>Condition</th>
                  <th>Recommended</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((reading, index) => {
                  const result = analyseCrop(crop, reading);
                  return (
                    <tr key={reading.timestamp} className={index === 0 ? 'is-latest' : ''}>
                      <td className="mono">
                        {reading.timestamp.replace('T', '  ')}
                        {index === 0 && <span className="tag">latest</span>}
                      </td>
                      <td className="mono">{reading.soil_moisture}%</td>
                      <td className="mono">{reading.temperature}&deg;C</td>
                      <td className="mono">{reading.rainfall}mm</td>
                      <td>
                        <span className={`dot dot--${reading.sensor_status.toLowerCase()}`} />
                        {reading.sensor_status}
                      </td>
                      <td>
                        <span className={`badge badge--sm ${TONE[result.condition] || ''}`}>
                          {result.condition}
                        </span>
                        {result.invalid_field && (
                          <div className="invalid-note">out of range: {result.invalid_field}</div>
                        )}
                      </td>
                      <td className="mono">
                        {typeof result.recommended_water === 'number'
                          ? `${result.recommended_water} L`
                          : result.recommended_water}
                      </td>
                      <td>{result.action}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="modal__foot">
          Deleting this crop card does not change any of these readings.
        </p>
      </div>
    </div>
  );
}
