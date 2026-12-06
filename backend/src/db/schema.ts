import { index, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const links = pgTable(
  "links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    targetUrl: text("target_url").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("links_user_id_idx").on(table.userId)],
);

export const clickEvents = pgTable(
  "click_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Set by the redirect, so a retried job cannot record the same click twice.
    eventId: uuid("event_id").notNull().unique(),
    urlId: uuid("url_id")
      .notNull()
      .references(() => links.id, { onDelete: "cascade" }),
    visitorHash: varchar("visitor_hash").notNull(),
    country: varchar("country"),
    deviceType: varchar("device_type").notNull(),
    browser: varchar("browser").notNull(),
    operatingSystem: varchar("operating_system").notNull(),
    referrer: text("referrer"),
    clickedAt: timestamp("clicked_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("click_events_url_id_idx").on(table.urlId)],
);
