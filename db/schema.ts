import {
  sqliteTable,
  text,
  integer,
  primaryKey,
} from "drizzle-orm/sqlite-core";
export const events = sqliteTable(
  "events",
  {
    owner: text().notNull(),
    seq: integer().notNull(),
    data: text().notNull(),
    stamp: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.seq] })],
);
export const monthly = sqliteTable(
  "monthly",
  {
    owner: text().notNull(),
    period: text().notNull(),
    student: text().notNull(),
    status: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.period, t.student] })],
);
export const access = sqliteTable("access",{
 id:integer().primaryKey(), owner:text().notNull(), accounts:text().notNull(),
 attempts:integer().notNull(),reset:integer().notNull()
});
export const sessions = sqliteTable("sessions",{
 digest:text().primaryKey(), slot:integer().notNull(), revision:text().notNull(), expires:integer().notNull()
});
