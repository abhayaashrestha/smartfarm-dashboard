// Errors that carry an HTTP status. Routes throw these instead of writing
// responses inline, so the error contract lives in one place.

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }

  static badRequest(message) {
    return new ApiError(400, message);
  }

  static notFound(message = 'Crop card not found') {
    return new ApiError(404, message);
  }

  static conflict(message) {
    return new ApiError(409, message);
  }

  static invalidSensorFile() {
    return new ApiError(500, 'Sensor data file is invalid');
  }
}

module.exports = ApiError;
