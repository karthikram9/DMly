import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
  vector,
} from "drizzle-orm/pg-core";

export type PolicyType = "shipping" | "refund" | "promo" | "guardrail";
export type KnowledgeSourceType = "faq" | "brand" | "catalog";
export type ConversationStatus = "ai_active" | "human_paused" | "resolved";
export type MessageSender = "customer" | "ai" | "human";
export type EscalationStatus = "open" | "resolved";

export type ProductVariant =
  | string
  | {
      label: string;
      priceCents?: number;
    };

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  brandDescription: text("brand_description"),
  location: text("location"),
  toneOfVoice: text("tone_of_voice").default("friendly").notNull(),
  primaryCtaUrl: text("primary_cta_url"),
  escalationContact: text("escalation_contact"),
  aiEnabled: boolean("ai_enabled").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const instagramAccounts = pgTable(
  "instagram_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    igUserId: text("ig_user_id").notNull().unique(),
    username: text("username").notNull(),
    encryptedAccessToken: text("encrypted_access_token").notNull(),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("instagram_accounts_business_id_idx").on(table.businessId)]
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").default("INR").notNull(),
    variants: jsonb("variants").$type<ProductVariant[]>(),
    ingredientsOrSpecs: text("ingredients_or_specs"),
    checkoutUrl: text("checkout_url"),
    inStock: boolean("in_stock").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("products_business_id_idx").on(table.businessId)]
);

export const policies = pgTable(
  "policies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    type: text("type").$type<PolicyType>().notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("policies_business_id_idx").on(table.businessId)]
);

export const knowledgeChunks = pgTable(
  "knowledge_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    sourceType: text("source_type").$type<KnowledgeSourceType>().notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: 768 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("knowledge_chunks_business_id_idx").on(table.businessId),
    index("knowledge_chunks_embedding_hnsw_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops")
    ),
  ]
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    igThreadId: text("ig_thread_id").notNull(),
    customerIgId: text("customer_ig_id").notNull(),
    customerUsername: text("customer_username"),
    status: text("status")
      .$type<ConversationStatus>()
      .default("ai_active")
      .notNull(),
    lastCustomerMessageAt: timestamp("last_customer_message_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("conversations_business_id_idx").on(table.businessId)]
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    sender: text("sender").$type<MessageSender>().notNull(),
    content: text("content").notNull(),
    externalMessageId: text("external_message_id").unique(),
    confidenceScore: real("confidence_score"),
    trace: jsonb("trace").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("messages_business_id_idx").on(table.businessId),
    index("messages_conversation_id_idx").on(table.conversationId),
  ]
);

export const escalations = pgTable(
  "escalations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    status: text("status").$type<EscalationStatus>().default("open").notNull(),
    resolvedByUserId: uuid("resolved_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    savedToFaq: boolean("saved_to_faq").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [index("escalations_business_id_idx").on(table.businessId)]
);

// Drizzle Relations
export const usersRelations = relations(users, ({ many }) => ({
  businesses: many(businesses),
  resolvedEscalations: many(escalations),
}));

export const businessesRelations = relations(businesses, ({ one, many }) => ({
  owner: one(users, {
    fields: [businesses.ownerId],
    references: [users.id],
  }),
  instagramAccounts: many(instagramAccounts),
  products: many(products),
  policies: many(policies),
  knowledgeChunks: many(knowledgeChunks),
  conversations: many(conversations),
  messages: many(messages),
  escalations: many(escalations),
}));

export const instagramAccountsRelations = relations(
  instagramAccounts,
  ({ one }) => ({
    business: one(businesses, {
      fields: [instagramAccounts.businessId],
      references: [businesses.id],
    }),
  })
);

export const productsRelations = relations(products, ({ one }) => ({
  business: one(businesses, {
    fields: [products.businessId],
    references: [businesses.id],
  }),
}));

export const policiesRelations = relations(policies, ({ one }) => ({
  business: one(businesses, {
    fields: [policies.businessId],
    references: [businesses.id],
  }),
}));

export const knowledgeChunksRelations = relations(
  knowledgeChunks,
  ({ one }) => ({
    business: one(businesses, {
      fields: [knowledgeChunks.businessId],
      references: [businesses.id],
    }),
  })
);

export const conversationsRelations = relations(
  conversations,
  ({ one, many }) => ({
    business: one(businesses, {
      fields: [conversations.businessId],
      references: [businesses.id],
    }),
    messages: many(messages),
    escalations: many(escalations),
  })
);

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  business: one(businesses, {
    fields: [messages.businessId],
    references: [businesses.id],
  }),
}));

export const escalationsRelations = relations(escalations, ({ one }) => ({
  business: one(businesses, {
    fields: [escalations.businessId],
    references: [businesses.id],
  }),
  conversation: one(conversations, {
    fields: [escalations.conversationId],
    references: [conversations.id],
  }),
  resolvedByUser: one(users, {
    fields: [escalations.resolvedByUserId],
    references: [users.id],
  }),
}));

// Inferred TypeScript Types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Business = typeof businesses.$inferSelect;
export type NewBusiness = typeof businesses.$inferInsert;

export type InstagramAccount = typeof instagramAccounts.$inferSelect;
export type NewInstagramAccount = typeof instagramAccounts.$inferInsert;

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;

export type Policy = typeof policies.$inferSelect;
export type NewPolicy = typeof policies.$inferInsert;

export type KnowledgeChunk = typeof knowledgeChunks.$inferSelect;
export type NewKnowledgeChunk = typeof knowledgeChunks.$inferInsert;

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

export type Escalation = typeof escalations.$inferSelect;
export type NewEscalation = typeof escalations.$inferInsert;
