// Dashboard state and the loading / refresh timing rules.
// Nothing derived is stored: cards plus readings are recalculated on every
// change.

import { useCallback, useEffect, useMemo, useState } from 'react';

import * as api from './services/api.js';
import {
  analyseCrop,
  calculateFarmStatus,
  getAvailableCropNames,
  getLatestReading
} from './utils/analysis.js';

import SummaryBar from './components/SummaryBar.jsx';
import CropCard from './components/CropCard.jsx';
import CropForm from './components/CropForm.jsx';
import SensorHistory from './components/SensorHistory.jsx';

// Also shown by the loading and error states.
function AppBar({ children }) {
  return (
    <header className="appbar">
      <div className="appbar__inner">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true" />
          <span className="brand__name">SmartFarm</span>
          <span className="brand__divider" aria-hidden="true" />
          <span className="brand__context">GreenFields Farm</span>
        </div>
        <div className="appbar__meta">{children}</div>
      </div>
    </header>
  );
}

export default function App() {
  // cards come from SQLite
  const [crops, setCrops] = useState([]);
  const [cardsBusy, setCardsBusy] = useState(true);
  const [cardsError, setCardsError] = useState(null);

  // readings come from the read-only feed
  const [readings, setReadings] = useState([]);
  const [feedReady, setFeedReady] = useState(false); // one request has succeeded
  const [feedError, setFeedError] = useState(null);
  const [feedBusy, setFeedBusy] = useState(true);
  const [lastRefresh, setLastRefresh] = useState('Never'); // never persisted

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewingHistory, setViewingHistory] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchCards = useCallback(async () => {
    setCardsBusy(true);
    try {
      const data = await api.getCrops();
      setCrops(data);
      setCardsError(null);
    } catch (err) {
      // No cards and no forms until this succeeds.
      setCardsError(err.message);
    } finally {
      setCardsBusy(false);
    }
  }, []);

  /**
   * @param {boolean} isRefresh false on first load, true for the Refresh button
   *
   * Section 11: a FAILED later refresh must keep the previous readings, card
   * dashboard, Overall Farm Status and lastRefresh untouched.
   */
  const fetchFeed = useCallback(async (isRefresh = false) => {
    setFeedBusy(true);
    try {
      const data = await api.getReadings();
      setReadings(data);
      setFeedReady(true);
      setFeedError(null);
      setLastRefresh(new Date().toLocaleTimeString());
      if (isRefresh) notify('Sensor data refreshed');
    } catch (err) {
      setFeedError(err.message);
      // Deliberately leaves readings, feedReady and lastRefresh alone.
    } finally {
      setFeedBusy(false);
    }
  }, []);

  useEffect(() => {
    fetchCards();
    fetchFeed(false);
  }, [fetchCards, fetchFeed]);

  // Derived on every change, never stored.
  const dashboard = useMemo(
    () =>
      crops.map((crop) =>
        analyseCrop(crop, feedReady ? getLatestReading(crop.crop_name, readings) : null)
      ),
    [crops, readings, feedReady]
  );

  const status = useMemo(
    () => calculateFarmStatus(dashboard, feedReady),
    [dashboard, feedReady]
  );

  const freeNames = useMemo(
    () => getAvailableCropNames(readings, crops),
    [readings, crops]
  );

  // After a write: refetch cards, reuse the readings already in state.
  const handleCreate = async (values) => {
    await api.createCrop(values);
    await fetchCards();
    setCreating(false);
    notify(values.crop_name + ' card created');
  };

  const handleUpdate = async (values) => {
    await api.updateCrop(editing.id, values);
    await fetchCards();
    setEditing(null);
    notify(editing.crop_name + ' card updated');
  };

  const handleDelete = async (crop) => {
    const ok = window.confirm(
      'Delete the ' + crop.crop_name + ' card? Sensor readings are not affected.'
    );
    if (!ok) return;

    try {
      await api.deleteCrop(crop.id);
      await fetchCards();
      notify(crop.crop_name + ' card deleted. Sensor data unchanged.');
    } catch (err) {
      notify('Delete failed: ' + err.message);
    }
  };

  // Cards failed to load: error and Retry, nothing else.
  if (cardsError) {
    return (
      <div className="shell">
        <AppBar />
        <main className="content">
          <div className="panel panel--error">
            <h2>Could not load crop cards</h2>
            <p>{cardsError}</p>
            <button className="btn btn--primary" onClick={fetchCards}>
              Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (cardsBusy) {
    return (
      <div className="shell">
        <AppBar />
        <main className="content">
          <div className="panel">
            <span className="spinner" /> Loading crop cards…
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="shell">
      <AppBar>
        <span className="appbar__stat">
          <span className="appbar__stat-label">Cards</span>
          <span className="appbar__stat-value">{crops.length}</span>
        </span>
        <span className="appbar__stat">
          <span className="appbar__stat-label">Last refresh</span>
          <span className="appbar__stat-value mono">{lastRefresh}</span>
        </span>
      </AppBar>

      <main className="content">
        <SummaryBar
          status={status}
          cropCount={crops.length}
          lastRefresh={lastRefresh}
          feedBusy={feedBusy}
          canCreate={feedReady && freeNames.length > 0}
          onAdd={() => setCreating(true)}
          onRefresh={() => fetchFeed(true)}
        />

        {feedError && (
          <div className="banner banner--error">
            <strong>Sensor feed error.</strong> {feedError}
            {feedReady && ' Showing the last successful readings.'}
          </div>
        )}

        {!feedReady && !feedBusy && (
          <div className="banner banner--warn">
            <strong>Sensor feed unavailable.</strong> Crop cards are shown, but sensor dashboard
            are N/A and new cards cannot be created until a reading request succeeds.
          </div>
        )}

        {toast && <div className="banner banner--ok">{toast}</div>}

        {crops.length === 0 ? (
          <div className="panel panel--empty">
            <h2>No crop cards yet</h2>
            <p>
              Overall farm status is <strong>No Crops</strong>. Use Add crop card to create one
              from the crop names in the sensor feed.
            </p>
          </div>
        ) : (
          <div className="grid">
            {dashboard.map((result) => (
              <CropCard
                key={result.crop.id}
                result={result}
                history={readings.filter((r) => r.crop_name === result.crop.crop_name)}
                feedReady={feedReady}
                onEdit={() => setEditing(result.crop)}
                onDelete={() => handleDelete(result.crop)}
                onHistory={() => setViewingHistory(result.crop)}
              />
            ))}
          </div>
        )}

        {creating && (
          <CropForm
            mode="create"
            freeNames={freeNames}
            onSubmit={handleCreate}
            onCancel={() => setCreating(false)}
          />
        )}

        {editing && (
          <CropForm
            mode="edit"
            crop={editing}
            onSubmit={handleUpdate}
            onCancel={() => setEditing(null)}
          />
        )}

        {viewingHistory && (
          <SensorHistory
            crop={viewingHistory}
            readings={readings}
            onClose={() => setViewingHistory(null)}
          />
        )}

      </main>
    </div>
  );
}
