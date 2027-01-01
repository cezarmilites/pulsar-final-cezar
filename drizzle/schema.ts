import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  /** Current Manus team role, separate from this site's role. */
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Pulsa 2.0 — backup em nuvem do estado completo do app (blob JSON por dispositivo).
 * A fonte primária continua sendo o localStorage; esta tabela guarda a cópia
 * sincronizada para recuperar os dados em outro aparelho.
 */
export const pulsaStates = mysqlTable("pulsa_states", {
  id: int("id").autoincrement().primaryKey(),
  /** Identificador do dispositivo gerado no cliente (localStorage `pulsa2-device`). */
  deviceId: varchar("deviceId", { length: 64 }).notNull().unique(),
  /** Estado completo serializado (PulsaState de shared/pulsa.ts), até ~2 MB. */
  data: text("data").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PulsaStateRow = typeof pulsaStates.$inferSelect;
export type InsertPulsaState = typeof pulsaStates.$inferInsert;
