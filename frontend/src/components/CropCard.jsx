// One card per row in the crops table. Does no analysis of its own - it
// renders whatever analyseCrop returned, which is why a card and the history
// table can never disagree.

const LOOK = {
  Dry: { className: 'is-dry', glyph: '↓' },
  Healthy: { className: 'is-healthy', glyph: '✓' },
  'Too Wet': { className: 'is-wet', glyph: '↑' },
  'Sensor Problem': { className: 'is-problem', glyph: '!' },
  'Invalid Data': { className: 'is-invalid', glyph: '?' },
  'N/A': { className: 'is-none', glyph: '-' }
};

const formatWater = (value) => (typeof value === 'number' ? `${value} L` : value);

// "2026-08-05T09:00:00" -> date and HH:mm
function splitStamp(timestamp) {
  const [date, time] = timestamp.split('T');
  return { date, time: time.slice(0, 5) };
}

// Shaded band is the target range, needle is the current reading.
function MoistureScale({ moisture, min, max }) {
  const pct = (n) => `${Math.max(0, Math.min(100, n))}%`;
  const onScale = typeof moisture === 'number' && moisture >= 0 && moisture <= 100;

  return (
    <div className="scale">
      <div className="scale__head">
        <span className="scale__caption">Soil moisture</span>
        <span className="scale__target-label">
          target {min}&ndash;{max}%
        </span>
      </div>

      <div className="scale__track">
        <div className="scale__target" style={{ left: pct(min), right: pct(100 - max) }} />
        {onScale ? (
          <div className="scale__needle" style={{ left: pct(moisture) }}>
            <span className="scale__value">{moisture}%</span>
          </div>
        ) : (
          <span className="scale__offscale">{moisture}% off scale</span>
        )}
      </div>

      <div className="scale__ticks">
        <span>0</span>
        <span>50</span>
        <span>100</span>
      </div>
    </div>
  );
}

// Past moisture, oldest to newest. Display only - no rules applied here.
function Trend({ history }) {
  if (history.length < 2) return null;

  const series = [...history]
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map((r) => r.soil_moisture);

  const width = 100;
  const height = 26;
  const lo = Math.min(...series);
  const hi = Math.max(...series);
  const span = hi - lo || 1;

  const coords = series.map((value, i) => {
    const x = (i / (series.length - 1)) * width;
    const y = height - ((value - lo) / span) * (height - 8) - 4;
    return [x, y];
  });

  const line = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `0,${height} ${line} ${width},${height}`;
  const [lastX, lastY] = coords[coords.length - 1];

  return (
    <div className="trend">
      <div className="trend__head">
        <span className="trend__label">Moisture trend</span>
        <span className="trend__range">
          {lo}&ndash;{hi}%
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <polygon className="trend__fill" points={area} />
        <polyline className="trend__line" points={line} />
        <circle className="trend__dot" cx={lastX.toFixed(1)} cy={lastY.toFixed(1)} r="2.5" />
      </svg>
    </div>
  );
}

export default function CropCard({
  result,
  history = [],
  feedReady,
  onEdit,
  onDelete,
  onHistory
}) {
  const { crop, latest_reading, condition, recommended_water, alerts, action } = result;
  const look = LOOK[condition] || LOOK['N/A'];

  return (
    <article className={`card ${look.className}`}>
      <header className="card__head">
        <div className="card__ident">
          <h2 className="card__title">{crop.crop_name}</h2>
          <p className="card__location">{crop.location}</p>
        </div>
        <span className="badge">
          <span className="badge__glyph" aria-hidden="true">
            {look.glyph}
          </span>
          {condition}
        </span>
      </header>

      {latest_reading ? (
        <>
          <div className="stamp">
            <span className="stamp__label">Latest</span>
            <span className="stamp__value">
              {splitStamp(latest_reading.timestamp).date}
            </span>
            <span className="stamp__value">
              {splitStamp(latest_reading.timestamp).time}
            </span>
            <span className="stamp__sep" />
            <span className={`dot dot--${latest_reading.sensor_status.toLowerCase()}`} />
            <span className="stamp__status">{latest_reading.sensor_status}</span>
          </div>

          <MoistureScale
            moisture={latest_reading.soil_moisture}
            min={crop.target_min}
            max={crop.target_max}
          />

          <div className="gauges">
            <div className="gauge">
              <span className="gauge__label">Temp</span>
              <span className="gauge__value">
                {latest_reading.temperature}
                <em>&deg;C</em>
              </span>
            </div>
            <div className="gauge">
              <span className="gauge__label">Rain</span>
              <span className="gauge__value">
                {latest_reading.rainfall}
                <em>mm</em>
              </span>
            </div>
            <div className="gauge">
              <span className="gauge__label">Water</span>
              <span className="gauge__value">
                {crop.normal_water}
                <em>L</em>
              </span>
            </div>
          </div>

          <Trend history={history} />
        </>
      ) : (
        <div className="nodata">
          {feedReady
            ? 'No sensor reading matches this crop name.'
            : 'Sensor feed unavailable — values shown as N/A.'}
        </div>
      )}

      {/* soaks up uneven height so the block below lines up across cards */}
      <div className="card__grow" />

      {alerts.length > 0 && (
        <ul className="alerts">
          {alerts.map((alert) => (
            <li key={alert}>{alert}</li>
          ))}
        </ul>
      )}

      <div className="verdict">
        <div className="verdict__cell">
          <span className="verdict__label">Recommended</span>
          <span className="verdict__value">{formatWater(recommended_water)}</span>
        </div>
        <div className="verdict__cell">
          <span className="verdict__label">Action</span>
          <span className="verdict__value">{action}</span>
        </div>
      </div>

      {crop.notes && <p className="card__notes">{crop.notes}</p>}

      <footer className="card__actions">
        <button className="btn btn--ghost" onClick={onHistory}>
          Sensor history
        </button>
        <span className="card__spacer" />
        <button className="btn btn--ghost" onClick={onEdit}>
          Edit
        </button>
        <button className="btn btn--ghost btn--danger" onClick={onDelete}>
          Delete
        </button>
      </footer>
    </article>
  );
}
