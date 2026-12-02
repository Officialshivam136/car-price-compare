import { bigint, boolean, date, integer, jsonb, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core";

export const dealers = pgTable(
  "dealers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    city: text("city").notNull(),
    /** The make this dealer sells; only requests for it reach them. */
    brand: text("brand").notNull().default("Tata"),
    email: text("email").notNull(),
    isTest: boolean("is_test").notNull().default(false),
    /** Authorised dealer for the brand, as confirmed by the admin. */
    authorised: boolean("authorised").notNull().default(false),
    /** Inactive dealers receive no new requests. */
    active: boolean("active").notNull().default(true),
    /** Secret link on which the dealer maintains their price list. */
    priceToken: text("price_token").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("dealers_name_city_brand").on(t.name, t.city, t.brand)],
);

export const requests = pgTable("requests", {
  id: serial("id").primaryKey(),
  shareToken: text("share_token").notNull().unique(),
  make: text("make").notNull().default(""),
  model: text("model").notNull(),
  variant: text("variant").notNull(),
  fuel: text("fuel").notNull().default(""),
  transmission: text("transmission").notNull().default(""),
  colour: text("colour").notNull(),
  city: text("city").notNull(),
  financeNeeded: boolean("finance_needed").notNull(),
  hasExchange: boolean("has_exchange").notNull(),
  exchangeCar: text("exchange_car"),
  buyerName: text("buyer_name").notNull(),
  buyerPhone: text("buyer_phone").notNull(),
  buyerEmail: text("buyer_email").notNull(),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  /** Sent only to the buyer's email. Dealers hear nothing until it is used. */
  confirmToken: text("confirm_token").unique(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  confirmEmailStatus: text("confirm_email_status", { enum: ["sent", "logged", "failed"] }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const quotes = pgTable(
  "quotes",
  {
    id: serial("id").primaryKey(),
    requestId: integer("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
    dealerId: integer("dealer_id").notNull().references(() => dealers.id),
    token: text("token").notNull().unique(),
    status: text("status", { enum: ["pending", "received"] }).notNull().default("pending"),
    chassisNumber: text("chassis_number"),
    manufacturingDate: date("manufacturing_date"),
    stockLocation: text("stock_location"),
    deliveryDate: date("delivery_date"),
    validityDate: date("validity_date"),
    totalPaise: bigint("total_paise", { mode: "number" }),
    bindingConfirmed: boolean("binding_confirmed").notNull().default(false),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    /** Set by the admin; a stale quote is never ranked. */
    staleAt: timestamp("stale_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("quotes_request_dealer").on(t.requestId, t.dealerId)],
);

export const quoteLines = pgTable("quote_lines", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  label: text("label").notNull(),
  // Signed: discounts are stored as negative amounts.
  amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
});

/** A binding quote is never overwritten: the version a dealer is asked to replace is kept here. */
export const quoteHistory = pgTable("quote_history", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  chassisNumber: text("chassis_number").notNull(),
  validityDate: date("validity_date").notNull(),
  totalPaise: bigint("total_paise", { mode: "number" }).notNull(),
  /** The whole replaced quote, including its lines. */
  snapshot: jsonb("snapshot").notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  replacedAt: timestamp("replaced_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per email per quote, which is what stops a message going out twice. */
export const emailLog = pgTable(
  "email_log",
  {
    id: serial("id").primaryKey(),
    kind: text("kind", { enum: ["dealer_request", "buyer_quote"] }).notNull(),
    quoteId: integer("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    // "logged" means recorded but deliberately not delivered (no provider, or a test address).
    status: text("status", { enum: ["sending", "sent", "logged", "failed"] }).notNull(),
    error: text("error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("email_log_kind_quote").on(t.kind, t.quoteId)],
);

/** Counters kept in the database so limits hold across serverless instances. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

/** A dealer's listed ex-showroom prices: indicative only, never a binding quote. */
export const dealerPrices = pgTable(
  "dealer_prices",
  {
    id: serial("id").primaryKey(),
    dealerId: integer("dealer_id").notNull().references(() => dealers.id, { onDelete: "cascade" }),
    model: text("model").notNull(),
    variant: text("variant").notNull(),
    fuel: text("fuel").notNull(),
    transmission: text("transmission").notNull(),
    exShowroomPaise: bigint("ex_showroom_paise", { mode: "number" }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("dealer_prices_version").on(t.dealerId, t.model, t.variant, t.fuel, t.transmission)],
);
