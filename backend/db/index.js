// Database connection, schema and one-time seeding.
// Queries are prepared here and exposed as a repository, so routes never
// build SQL and every query stays parameterised in one place.

const fs = require('fs');
const Database = require('better-sqlite3');
const { DB_FILE, SCHEMA_FILE, SEED_CARDS } = require('../config');

const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
db.exec(fs.readFileSync(SCHEMA_FILE, 'utf8'));

// Prepared once, reused for every request.
const sql = {
  all: db.prepare('SELECT * FROM crops ORDER BY id'),
  byId: db.prepare('SELECT * FROM crops WHERE id = ?'),
  byName: db.prepare('SELECT * FROM crops WHERE crop_name = ?'),
  count: db.prepare('SELECT COUNT(*) AS count FROM crops'),
  insert: db.prepare(`
    INSERT INTO crops (crop_name, location, target_min, target_max, normal_water, notes)
    VALUES (@crop_name, @location, @target_min, @target_max, @normal_water, @notes)
  `),
  update: db.prepare(`
    UPDATE crops
       SET location = @location,
           target_min = @target_min,
           target_max = @target_max,
           normal_water = @normal_water,
           notes = @notes
     WHERE id = @id
  `),
  remove: db.prepare('DELETE FROM crops WHERE id = ?')
};

const cropStore = {
  findAll: () => sql.all.all(),
  findById: (id) => sql.byId.get(id),
  findByName: (name) => sql.byName.get(name),
  count: () => sql.count.get().count,

  create(card) {
    const info = sql.insert.run(card);
    return sql.byId.get(info.lastInsertRowid);
  },

  update(id, card) {
    sql.update.run({ ...card, id });
    return sql.byId.get(id);
  },

  remove: (id) => sql.remove.run(id).changes > 0
};

// Only seeds an empty table, so restarts never duplicate rows.
function seedIfEmpty() {
  if (cropStore.count() > 0) return false;

  const insertAll = db.transaction((rows) => rows.forEach((row) => sql.insert.run(row)));
  insertAll(SEED_CARDS);
  return true;
}

module.exports = { db, cropStore, seedIfEmpty };
