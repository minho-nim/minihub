// D1 database shared with the hub. Every query is scoped to the session.
export const studioSchema=`CREATE TABLE IF NOT EXISTS minoclaw_studio (
 user TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL,
 design TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(user,id))`;
