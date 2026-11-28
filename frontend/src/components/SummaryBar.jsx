// Top strip: farm status, card count, last refresh, and the two actions.

const TONE = {
  'No Crops': { className: 'tone--idle', note: 'No crop cards exist yet' },
  'Sensor Feed Unavailable': { className: 'tone--idle', note: 'No sensor request has succeeded' },
  Normal: { className: 'tone--ok', note: 'All crops within their target range' },
  Watch: { className: 'tone--warn', note: 'One or more crops need attention' },
  Critical: { className: 'tone--bad', note: 'Sensor problem or invalid reading' }
};

export default function SummaryBar({
  status,
  cropCount,
  lastRefresh,
  feedBusy,
  canCreate,
  onAdd,
  onRefresh
}) {
  const tone = TONE[status] || TONE.Normal;

  return (
    <section className="summary">
      <div className={'tile tile--status ' + tone.className}>
        <span className="tile__label">Overall farm status</span>
        <span className="tile__figure">{status}</span>
        <span className="tile__note">{tone.note}</span>
      </div>

      <div className="tile">
        <span className="tile__label">Crop cards</span>
        <span className="tile__figure tile__figure--num">{cropCount}</span>
      </div>

      <div className="tile">
        <span className="tile__label">Last sensor refresh</span>
        <span className="tile__figure tile__figure--num mono">{lastRefresh}</span>
      </div>

      <div className="summary__actions">
        <button
          className="btn btn--primary"
          onClick={onAdd}
          disabled={!canCreate}
          title={
            canCreate
              ? 'Create a card for a crop name that has no card yet'
              : 'Needs successful sensor data and an unused crop name'
          }
        >
          Add crop card
        </button>
        <button className="btn" onClick={onRefresh} disabled={feedBusy}>
          {feedBusy ? 'Refreshing…' : 'Refresh sensor data'}
        </button>
      </div>
    </section>
  );
}
