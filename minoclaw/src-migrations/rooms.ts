// Member accounts and anonymous trial capabilities occupy distinct namespaces.
// Publishing requires the host secret. The latest encrypted sample replaces its predecessor.
export const roomSchema = [
  `CREATE TABLE IF NOT EXISTS minoclaw_rooms (
    user TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, code_hash TEXT UNIQUE NOT NULL,
    host_hash TEXT NOT NULL, expires INTEGER NOT NULL, seq INTEGER NOT NULL DEFAULT 0, packet BLOB
  )`,
  `CREATE TABLE IF NOT EXISTS minoclaw_viewers (
    user TEXT NOT NULL, room TEXT NOT NULL, viewer_hash TEXT NOT NULL, seen INTEGER NOT NULL,
    PRIMARY KEY(user,room)
  )`,
  `CREATE TABLE IF NOT EXISTS minoclaw_room_kicks (
    room TEXT NOT NULL, recipient TEXT NOT NULL, stamp INTEGER NOT NULL, hits INTEGER NOT NULL,
    PRIMARY KEY(room,recipient)
  )`,
  `CREATE INDEX IF NOT EXISTS minoclaw_viewers_by_room ON minoclaw_viewers(room,seen)`,
  `CREATE TABLE IF NOT EXISTS minoclaw_room_attempts (
    user TEXT PRIMARY KEY, start INTEGER NOT NULL, attempts INTEGER NOT NULL
  )`
]
