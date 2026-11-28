# SmartFarm Crop IoT Dashboard

Full-stack crop monitoring dashboard developed for GreenFields Farm. Farm staff can manage Crop Cards using SQLite, while a read-only JSON file provides simulated sensor readings. The React frontend combines both data sources using `crop_name`, finds the most recent reading for each crop, and displays its current condition.

CSE3CWA / CSE5006 · Assignment 2 · Semester 2, 2026**
22640875 Abhaya Shrestha

1. Installation and run steps

The project requires Node.js 18 or newer. The backend and frontend need to run at the same time in two separate terminals.

Terminal 1 — backend
cd backend
npm install
npm start

The backend runs on http://localhost:3001.

When it starts for the first time, it creates `backend/db/smartfarm.db`, creates the `crops` table, and adds three default Crop Cards. Restarting the backend does not create duplicates.
Terminal 2 — frontend
cd frontend
npm install
npm run dev

The frontend runs on http://localhost:5173, which can be opened in a browser.
URLs

| Application     | URL                   |
| --------------- | --------------------- |
| React frontend  | http://localhost:5173 |
| Express backend | http://localhost:3001 |

Because the frontend and backend use different origins, the backend enables CORS using the `cors` middleware in `server.js`.
Resetting the database
The SQLite database is not included in the submission, so the marker receives a fresh database that is automatically seeded.
During development, the database can be reset by stopping the backend, deleting:
backend/db/smartfarm.db
along with any `.db-wal` or `.db-shm` files, and then starting the backend again.
Running the logic tests
From the project root:
node tests/analysis.test.mjs
There are **34 assertions** covering the decision table, boundary conditions, crop matching, latest timestamp selection, and Overall Farm Status. All tests pass.

2. Project structure

```text
smartfarm/
├── backend/
│   ├── server.js                    Application assembly only
│   ├── config.js                    Constants and domain vocabulary
│   ├── lib/ApiError.js              Errors that carry an HTTP status
│   ├── db/
│   │   ├── init.sql                 Authoritative Section 17 schema
│   │   └── index.js                 Connection, seeding and crop repository
│   ├── validation/
│   │   ├── cropCard.js              Crop Card field rules
│   │   └── sensorFile.js            Structural rules for the sensor JSON
│   ├── routes/
│   │   ├── crops.js                 CRUD handlers
│   │   └── readings.js              Read-only sensor route
│   ├── middleware/errorHandler.js   The single error responder
│   ├── data/sensor-readings.json    20 read-only sensor readings
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx                  State, loading/refresh rules, orchestration
│   │   ├── services/api.js          All fetch calls
│   │   ├── utils/analysis.js        The four required functions
│   │   ├── styles.css
│   │   └── components/
│   │       ├── SummaryBar.jsx
│   │       ├── CropCard.jsx
│   │       ├── CropForm.jsx         Create and Edit
│   │       └── SensorHistory.jsx
│   └── package.json
├── tests/analysis.test.mjs
└── README.md
```
Backend architecture

`server.js` is mainly responsible for putting the application together. The other responsibilities are separated into their own modules.

Three important design choices are:

Routes do not contain SQL.** Database queries are prepared in `db/index.js` and exposed through the repository. This keeps queries parameterised and prevents user input from being directly added to SQL.
Routes do not create error responses.** Handlers throw an `ApiError`, while `errorHandler.js` is responsible for producing the JSON response. This keeps the error format consistent and prevents SQL errors or stack traces from being exposed.
Validation is separated from the route logic.** Crop Card rules are defined as data in `cropCard.js`, while sensor-file validation uses an ordered set of named rules. This makes the validation easier to understand and maintain.

3. Database creation and seeding

SQLite stores the **Crop Cards only**. The database schema follows the required Section 17 structure:
CREATE TABLE IF NOT EXISTS crops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  crop_name TEXT NOT NULL UNIQUE
    CHECK (crop_name IN ('Tomato','Lettuce','Wheat','Maize')),
  location TEXT NOT NULL,
  target_min REAL NOT NULL CHECK (target_min >= 0 AND target_min <= 100),
  target_max REAL NOT NULL CHECK (target_max >= 0 AND target_max <= 100),
  normal_water REAL NOT NULL CHECK (normal_water > 0 AND normal_water <= 10000),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (target_min < target_max)
);

The database is seeded when the application starts, but only if the table is empty. This prevents duplicate records when the backend is restarted.

| Crop    | Location     | Target min | Target max | Normal water |
| ------- | ------------ | ---------: | ---------: | -----------: |
| Tomato  | Greenhouse A |         55 |         75 |        500 L |
| Lettuce | Greenhouse B |         60 |         80 |        400 L |
| Wheat   | North Field  |         35 |         55 |        300 L |

**Maize is intentionally not seeded** so that its Create functionality can be tested through the UI.

4. API routes and error format

| Method and route        | Purpose                         | Success                         |
| ----------------------- | ------------------------------- | ------------------------------- |
| `GET /api/crops`        | Get all Crop Cards              | 200 + array                     |
| `GET /api/crops/:id`    | Get one Crop Card               | 200 + object                    |
| `POST /api/crops`       | Create a Crop Card              | 201 + created object            |
| `PUT /api/crops/:id`    | Update allowed fields           | 200 + updated object            |
| `DELETE /api/crops/:id` | Delete a Crop Card              | 200 + `{"deleted":true,"id":n}` |
| `GET /api/readings`     | Validate and return sensor JSON | 200 + array                     |

All errors are returned as JSON using an `error` field. The API never returns plain-text errors.

| Failure                         | Status | Response                                              |
| ------------------------------- | -----: | ----------------------------------------------------- |
| Missing or invalid field        |    400 | `{"error":"location is required"}`                    |
| Crop not present in sensor feed |    400 | `{"error":"crop_name does not exist in sensor data"}` |
| Attempt to change `crop_name`   |    400 | `{"error":"crop_name cannot be changed"}`             |
| Duplicate `crop_name`           |    409 | `{"error":"crop_name already exists"}`                |
| Crop Card not found             |    404 | `{"error":"Crop card not found"}`                     |
| Invalid sensor file             |    500 | `{"error":"Sensor data file is invalid"}`             |
| Unexpected error                |    500 | `{"error":"Internal server error"}`                   |

`target_min`, `target_max`, and `normal_water` must be supplied as JSON **numbers**. For example, `"55"` is rejected because it is a string rather than a number.

The backend is the final authority for validation. The React form also performs validation so users receive quick feedback, but the backend independently checks the sensor file before accepting a new Crop Card.

5. Data ownership

| Data              | Where it lives                      | Who may change it        |
| ----------------- | ----------------------------------- | ------------------------ |
| Crop Cards        | SQLite `crops` table                | User through CRUD        |
| Sensor readings   | `backend/data/sensor-readings.json` | Nobody — read-only       |
| Dashboard results | React state                         | Calculated automatically |

Sensor readings, crop conditions, recommended water, alerts, latest readings, and Overall Farm Status are **not stored in SQLite**. They are calculated again whenever the cards or readings change.
lastRefresh  is also kept only in React state. It starts at `Never`, changes after a successful sensor refresh, remains unchanged if a refresh fails, and resets when the page is reloaded.
The responsibilities are divided as follows:
Express validates requests, handles SQLite CRUD, validates the sensor file structure, and returns the raw readings.
React retrieves both data sources, matches crops by `crop_name`, selects the newest reading, and calculates conditions and statuses.

6. crop_name matching

`crop_name` is the only key used to connect a Crop Card with its sensor readings.
readings.filter(r => r.crop_name === cropName)
Matching is exact and case-sensitive. For example:
 `Tomato` matches `Tomato`
 `Tomato` does not match `tomato`
There is no lowercasing, trimming, or other normalisation.
Uniqueness is protected in three ways:
`crop_name TEXT NOT NULL UNIQUE` in SQLite
A lookup before inserting a new card, returning 409 if it already exists
A final `UNIQUE` constraint check around the insert

`crop_name` also cannot be changed during editing. A PUT request can omit it or send the existing value, but trying to change it results in HTTP 400.

The Edit form therefore displays `crop_name` as read-only and does not send it as part of the update request.

Latest-timestamp selection

For every Crop Card, all readings with the matching `crop_name` are found and the reading with the greatest timestamp is selected.
export function getLatestReading(cropName, readings) {
  if (!Array.isArray(readings)) return null;
  const matches = readings.filter(r => r.crop_name === cropName);
  return [...matches].sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0] ?? null;
}

The application does **not** assume that the last object in the JSON file is the newest reading.

String comparison works because every timestamp follows the same fixed format:
YYYY-MM-DDTHH:mm:ss

The zero-padded format means that alphabetical order is the same as chronological order.

The spread operator (`[...]`) creates a copy before sorting, so the original readings stored in React state are not modified.

Dashboard decision priority

All crop analysis is handled in one place: `analyseCrop` inside `frontend/src/utils/analysis.js`.

Both the Crop Cards and Sensor History use this same function, ensuring that they cannot produce different results.

The rules are checked from highest to lowest priority, and the first matching condition determines the main result.

| Priority | Check                                          | Condition      | Result                          |
| -------- | ---------------------------------------------- | -------------- | ------------------------------- |
| 1        | Sensor is Offline or Faulty                    | Sensor Problem | Water N/A; Check sensor         |
| 2        | Online reading contains an out-of-range number | Invalid Data   | Water N/A; Check reading        |
| 3        | `soil_moisture < target_min`                   | Dry            | Normal water amount; Water crop |
| 4        | `target_min <= soil_moisture <= target_max`    | Healthy        | 0 L; Monitor                    |
| 5        | `soil_moisture > target_max`                   | Too Wet        | 0 L; Stop watering              |

Sensor status is checked before the numeric ranges. Therefore, a Faulty sensor reporting `soil_moisture: 120` is classified as **Sensor Problem**, not Invalid Data.

High temperature (`> 35 °C`) and rainfall (`>= 5 mm`) are additional alerts. They only apply to valid Online readings and do not replace the main condition or change the recommended water amount.

Boundary rules
Moisture exactly equal to `target_min` → **Healthy**
Moisture exactly equal to `target_max` → **Healthy**
Temperature exactly `35 °C` → **not high**
Rainfall exactly `5 mm` → **Rain detected**

Overall Farm Status

| Situation                                                    | Status                  |
| ------------------------------------------------------------ | ----------------------- |
| No Crop Cards                                                | No Crops                |
| Cards exist but no successful sensor request                 | Sensor Feed Unavailable |
| Any card is Sensor Problem or Invalid Data                   | Critical                |
| Otherwise, any card is Dry, Too Wet, or has High temperature | Watch                   |
| Otherwise                                                    | Normal                  |

Rain by itself does not change the Overall Farm Status.
No Crops also takes priority over Sensor Feed Unavailable
Structural error vs Invalid Data
The project deliberately treats structural problems and abnormal sensor values differently.
Structural file error

A structural error means the sensor file cannot be trusted as a valid dataset. Examples include:
Invalid JSON
The data is not an array
Incorrect number of readings
Incorrect number of readings per crop
Missing or extra fields
Incorrect field types
Invalid timestamps
Duplicate timestamps within a crop
Unknown sensor status

In this situation, `GET /api/readings` returns HTTP 500:
{"error":"Sensor data file is invalid"}

No sensor data is returned.
Invalid Data condition
Invalid Data is different. The reading itself has the correct structure and types, but an Online sensor contains a value outside the allowed business range.
For example, `soil_moisture: 120` is still a valid number, so the backend returns the reading normally. React then classifies it as Invalid Data, identifies the invalid field, shows recommended water as N/A, and displays Check reading.

This is why `sensorFile.js` only checks the **structure** of the file. It does not reject business-range values.

---
10. Sensor feed

The sensor file contains exactly 20 readings:

5 Tomato
5 Lettuce
5 Wheat
5 Maize

The readings are deliberately stored in mixed order. The last object in the array is not the latest reading.

The backend reads the file from disk every time `GET /api/readings` is called. This means the Refresh Sensor Data button can pick up changes to the JSON file without restarting the backend.
Latest reading for each crop

| Crop    | Latest timestamp    | Result                  |
| ------- | ------------------- | ----------------------- |
| Tomato  | 2026-08-05T09:00:00 | Dry + High temperature  |
| Lettuce | 2026-08-05T10:00:00 | Healthy                 |
| Wheat   | 2026-08-06T08:00:00 | Too Wet + Rain detected |
| Maize   | 2026-08-06T09:00:00 | Sensor Problem          |

With the default Crop Card settings:

Tomato:42% moisture is below the 55% minimum and temperature is 38 °C.
Lettuce:68% moisture is within the 60–80% target range.
Wheat:63% moisture is above the 55% maximum and rainfall is 12 mm.
Maize the latest sensor status is Faulty.

The intentionally invalid reading is:
Wheat
2026-08-01T09:00:00
soil_moisture: 120

It is structurally valid, so it is returned by the API. However, it is not Wheat's latest reading and therefore does not affect the current Wheat dashboard result. It appears in Sensor History as Invalid Data.

The timestamp `2026-08-01T09:00:00` is shared by Tomato, Lettuce, and Wheat. This demonstrates that timestamps only need to be unique **within each crop**, not across the entire dataset.

---

## 11. AI-assisted development

### Tool used

Claude was used during development for project scaaffholding,syntax refinement, express syntax, SQLite queries, React syntax, CSS, the sensor JSON, and the test script.
Final prompt used to generate the 20 sensor readings
Generate a valid JSON array containing exactly 20 simulated SmartFarm sensor readings.
Use these crop_name values exactly and create exactly 5 readings for each:
Tomato, Lettuce, Wheat, Maize.
Every object must contain exactly these fields:
crop_name, timestamp, soil_moisture, temperature, rainfall, sensor_status, notes.
Use timestamps in YYYY-MM-DDTHH:mm:ss format. Timestamps must be distinct
within each crop. The same timestamp may be used by different crops. Mix the
array order so the latest reading is not always the last object.
Use sensor_status only as Online, Offline or Faulty. Most numeric values must
be realistic: soil_moisture 0-100, temperature 0-50, rainfall 0-50. Include
exactly one structurally valid older reading with one deliberately out-of-range
numeric value. That invalid reading must not be the latest reading for its crop.
Make the latest readings produce these cases with the default Crop Card settings:
- latest Tomato: Online, Dry, temperature above 35 C;
- latest Lettuce: Online and Healthy;
- latest Wheat: Online, Too Wet, rainfall at least 5 mm;
- latest Maize: sensor_status Faulty.
Return only the JSON array. Do not use Markdown or explanation.

Problems found and corrected

The generated file was structurally perfect, 20 objects, five per crop, all seven fields with correct types, valid statuses, and timestamps distinct within each crop. The backend validator in `validation/sensorFile.js` accepted it without complaint. Both faults were business-rule failures, visible only after applying the Section 10 decision table.

1. The latest Lettuce reading produced the wrong condition.**
It carried `soil_moisture: 58` against Lettuce's target range of 60–80, so it evaluated to **Dry** instead of the required **Healthy**, missing the lower bound by two. The reading's own `notes` field claimed the values were "within healthy ranges", which they were not.

2. The intentional out-of-range reading could never display as Invalid Data.**
The older Wheat reading was given `soil_moisture: 105` *and* `sensor_status: "Faulty"`. Priority 1 checks sensor status before any value range, so that reading returns **Sensor Problem** and stops — the Invalid Data branch is never reached. The out-of-range value was unreachable, and the required demonstration case did not exist anywhere in the file. Only **Online** allows an out-of-range number to surface as Invalid Data.
Both faults were found by loading the generated file and evaluating each crop's latest reading with the same `analyseCrop` function the dashboard uses, rather than reading the JSON by eye. Fault 2 in particular is easy to miss because nothing about a Faulty status next to a moisture of 105 looks wrong until the priority rule is applied.

How crop_name uniqueness and exact matching were verified
Uniqueness was tested by attempting to create a second Maize Crop Card and confirming that the API returned HTTP 409.
Changing `crop_name` through PUT was also tested and correctly returned HTTP 400.
Case-sensitive matching was tested using:
getLatestReading('tomato', readings)
which returns `null`, while:
getLatestReading('Tomato', readings)
returns a reading.
This confirms that no case-insensitive matching is being used.
### How the greatest timestamp and required latest cases were verified
`tests/analysis.test.mjs` checks the exact expected latest timestamp for all four crops using the real sensor file.
It also checks that the latest reading is not the final object in the array.
The four required dashboard cases are tested directly against the real data:
Tomato → Dry + High temperature
Lettuce → Healthy
Wheat → Too Wet + Rain
Maize → Sensor Problem

This means changes to the actual sensor file can cause the tests to fail rather than allowing hard-coded test data to hide problems.
the structural validator was also tested against a range of invalid file mutations, including incorrect counts, missing or extra fields, numeric strings, invalid dates, duplicate timestamps, and unknown statuses.
A separate test confirms that an out-of-range numeric value is still accepted structurally.

### Independent implementation decision
One implementation decision was made independently: timestamps are sorted as **strings** rather than converted into JavaScript `Date` objects.
This works because the validator guarantees the exact fixed format:
YYYY-MM-DDTHH:mm:ss
With this format, lexicographical ordering produces the same result as chronological ordering.
Using strings also avoids unnecessary timezone behaviour. A timestamp without a timezone can be interpreted according to the browser's local timezone, which could make the result depend on where the application is being run.
Therefore, string comparison provides a deterministic result. This approach is safe because it relies on the backend validator guaranteeing the timestamp format.

---

## 12. Project limitation
The main limitation is that the application **does not automatically refresh sensor data**.
Sensor readings are only requested when the user presses **Refresh Sensor Data**. If the JSON file changes after the last refresh, the dashboard continues showing the previous readings without clearly warning the user that the information may be outdated.
The lastRefresh time is displayed, but the user has to notice and interpret it themselves.
A production version could improve this by:
Automatically polling the sensor data at regular intervals
Using a push system such as WebSockets
Displaying a visual warning when a reading becomes too old
Showing the age or freshness of each sensor reading
Another consequence is that two users viewing the dashboard at the same time can see different crop conditions. Each browser keeps its own copy of the sensor readings in React state.
