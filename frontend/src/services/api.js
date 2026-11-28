// Every backend call lives here, so components never build URLs and the
// error shape is unwrapped in one place.

const BASE_URL = 'http://localhost:3001';

// Throws with the backend's own message so callers can show it as-is.
async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
  } catch (networkError) {
    // not running, wrong port, or blocked by CORS
    throw new Error('Could not reach the backend. Is it running on port 3001?');
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    throw new Error(body?.error || `Request failed with status ${response.status}`);
  }

  return body;
}

export const getCrops = () => request('/api/crops');

export const getCrop = (id) => request(`/api/crops/${id}`);

export const createCrop = (crop) =>
  request('/api/crops', { method: 'POST', body: JSON.stringify(crop) });

export const updateCrop = (id, crop) =>
  request(`/api/crops/${id}`, { method: 'PUT', body: JSON.stringify(crop) });

export const deleteCrop = (id) => request(`/api/crops/${id}`, { method: 'DELETE' });

export const getReadings = () => request('/api/readings');
