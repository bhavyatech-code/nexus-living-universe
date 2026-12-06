import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

// ============================================================================
// 1. IDENTITY, AUTHENTICATION & USER CONTEXT
// ============================================================================

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    userAgent: text("user_agent"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
);

export const passwordResetTokens = sqliteTable("password_reset_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: text("expires_at").notNull(),
  usedAt: text("used_at"),
  createdAt: text("created_at").notNull(),
});

export const userProfiles = sqliteTable("user_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  academicStage: text("academic_stage").notNull().default("Computer Engineering Student"),
  institution: text("institution").notNull().default(""),
  fieldOfStudy: text("field_of_study").notNull().default("Artificial Intelligence & Software Systems"),
  location: text("location").notNull().default("India"),
  interestsJson: text("interests_json").notNull().default("[]"),
  careerGoalsJson: text("career_goals_json").notNull().default("[]"),
  activeProjectsSummary: text("active_projects_summary").notNull().default(""),
  availableHoursPerDay: real("available_hours_per_day").notNull().default(4),
  currentCapacityNote: text("current_capacity_note").notNull().default(""),
  characterLevel: integer("character_level").notNull().default(1),
  totalXp: integer("total_xp").notNull().default(0),
  luminaBalance: integer("lumina_balance").notNull().default(120),
  lyraBondLevel: integer("lyra_bond_level").notNull().default(1),
  lyraBondXp: integer("lyra_bond_xp").notNull().default(0),
  lyraMood: text("lyra_mood").notNull().default("curious"),
  lyraCosmetic: text("lyra_cosmetic").notNull().default("astral_default"),
  sanctuaryTheme: text("sanctuary_theme").notNull().default("starlight_dawn"),
  updatedAt: text("updated_at").notNull(),
});

export const userPreferences = sqliteTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  proactiveBriefingsEnabled: integer("proactive_briefings_enabled", { mode: "boolean" })
    .notNull()
    .default(true),
  briefingFrequency: text("briefing_frequency").notNull().default("daily"),
  intelligenceCategoriesJson: text("intelligence_categories_json")
    .notNull()
    .default('["tech_ai","career","entrepreneurship","india","education","finance"]'),
  independentMindMode: text("independent_mind_mode").notNull().default("explore"),
  challengeIntensity: text("challenge_intensity").notNull().default("balanced"),
  reflectionFrequency: text("reflection_frequency").notNull().default("gentle"),
  expenseTrackingEnabled: integer("expense_tracking_enabled", { mode: "boolean" })
    .notNull()
    .default(false),
  notificationsEnabled: integer("notifications_enabled", { mode: "boolean" })
    .notNull()
    .default(true),
  lyraAskBeforeAnswering: integer("lyra_ask_before_answering", { mode: "boolean" })
    .notNull()
    .default(true),
  updatedAt: text("updated_at").notNull(),
});

// ============================================================================
// 2. LIFE MANAGEMENT (GOALS, TASKS, SUBTASKS, HABITS, CALENDAR)
// ============================================================================

export const goals = sqliteTable(
  "goals",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    horizon: text("horizon").notNull().default("short_term"), // short_term | long_term
    category: text("category").notNull().default("engineering"),
    status: text("status").notNull().default("active"), // active | paused | completed | archived
    progressPercent: integer("progress_percent").notNull().default(0),
    targetDate: text("target_date"),
    dependencyGoalId: text("dependency_goal_id"),
    milestonesJson: text("milestones_json").notNull().default("[]"),
    aiActionPlan: text("ai_action_plan").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("goals_user_idx").on(t.userId)]
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: text("goal_id").references(() => goals.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    priority: text("priority").notNull().default("medium"), // low | medium | high | critical
    category: text("category").notNull().default("general"),
    status: text("status").notNull().default("todo"), // todo | in_progress | done | deferred
    dueDate: text("due_date"),
    recurrenceRule: text("recurrence_rule"),
    estimatedMinutes: integer("estimated_minutes").notNull().default(30),
    verificationType: text("verification_type").notNull().default("self_reported"),
    completedAt: text("completed_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("tasks_user_status_idx").on(t.userId, t.status)]
);

export const subtasks = sqliteTable(
  "subtasks",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    completed: integer("completed", { mode: "boolean" }).notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("subtasks_task_idx").on(t.taskId)]
);

export const habits = sqliteTable(
  "habits",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    category: text("category").notNull().default("growth"),
    targetPerWeek: integer("target_per_week").notNull().default(4),
    currentStreak: integer("current_streak").notNull().default(0),
    longestStreak: integer("longest_streak").notNull().default(0),
    lastCompletedDate: text("last_completed_date"),
    isPaused: integer("is_paused", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("habits_user_idx").on(t.userId)]
);

export const habitLogs = sqliteTable(
  "habit_logs",
  {
    id: text("id").primaryKey(),
    habitId: text("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    loggedDate: text("logged_date").notNull(), // YYYY-MM-DD
    energyLevel: integer("energy_level").notNull().default(3),
    note: text("note").notNull().default(""),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("habit_logs_unique_day").on(t.habitId, t.loggedDate)]
);

export const calendarEvents = sqliteTable(
  "calendar_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    startAt: text("start_at").notNull(),
    endAt: text("end_at").notNull(),
    category: text("category").notNull().default("focus"),
    source: text("source").notNull().default("nexus"),
    linkedEntityType: text("linked_entity_type"),
    linkedEntityId: text("linked_entity_id"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("calendar_user_start_idx").on(t.userId, t.startAt)]
);

// ============================================================================
// 3. ACADEMICS & CAREER
// ============================================================================

export const academicSemesters = sqliteTable("academic_semesters", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  termStart: text("term_start"),
  termEnd: text("term_end"),
  isCurrent: integer("is_current", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const academicSubjects = sqliteTable(
  "academic_subjects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    semesterId: text("semester_id").references(() => academicSemesters.id, {
      onDelete: "set null",
    }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    credits: integer("credits").notNull().default(4),
    syllabusTopicsJson: text("syllabus_topics_json").notNull().default("[]"),
    masteryPercent: integer("mastery_percent").notNull().default(0),
    currentGrade: text("current_grade").notNull().default(""),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("subjects_user_idx").on(t.userId)]
);

export const examinations = sqliteTable(
  "examinations",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").references(() => academicSubjects.id, {
      onDelete: "cascade",
    }),
    title: text("title").notNull(),
    examDate: text("exam_date").notNull(),
    location: text("location").notNull().default(""),
    syllabusScope: text("syllabus_scope").notNull().default(""),
    readinessPercent: integer("readiness_percent").notNull().default(0),
    status: text("status").notNull().default("upcoming"), // upcoming | completed
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("exams_user_date_idx").on(t.userId, t.examDate)]
);

export const studySessions = sqliteTable(
  "study_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").references(() => academicSubjects.id, {
      onDelete: "set null",
    }),
    topic: text("topic").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    mode: text("mode").notNull().default("deep_work"),
    verified: integer("verified", { mode: "boolean" }).notNull().default(false),
    notes: text("notes").notNull().default(""),
    startedAt: text("started_at").notNull(),
    endedAt: text("ended_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("study_sessions_user_idx").on(t.userId)]
);

export const careerProjects = sqliteTable(
  "career_projects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    techStackJson: text("tech_stack_json").notNull().default("[]"),
    status: text("status").notNull().default("building"), // ideation | building | shipped | paused
    repoUrl: text("repo_url").notNull().default(""),
    liveUrl: text("live_url").notNull().default(""),
    milestonesJson: text("milestones_json").notNull().default("[]"),
    nextAction: text("next_action").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("projects_user_idx").on(t.userId)]
);

// ============================================================================
// 4. PERSONAL KNOWLEDGE & FILE STORAGE
// ============================================================================

export const knowledgeNotes = sqliteTable(
  "knowledge_notes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: text("content").notNull(),
    kind: text("kind").notNull().default("note"), // note | idea | bookmark | study_plan | reflection
    tagsJson: text("tags_json").notNull().default("[]"),
    subjectId: text("subject_id").references(() => academicSubjects.id, {
      onDelete: "set null",
    }),
    sourceUrl: text("source_url").notNull().default(""),
    nextReviewAt: text("next_review_at"),
    reviewIntervalDays: integer("review_interval_days").notNull().default(3),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("notes_user_idx").on(t.userId)]
);

export const uploadedDocuments = sqliteTable(
  "uploaded_documents",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storagePath: text("storage_path").notNull(),
    extractedText: text("extracted_text").notNull().default(""),
    aiSummary: text("ai_summary").notNull().default(""),
    linkedLocation: text("linked_location").notNull().default("library"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("uploads_user_idx").on(t.userId)]
);

// ============================================================================
// 5. RPG PROGRESSION & TREASURY ECONOMY
// ============================================================================

export const skills = sqliteTable(
  "skills",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    level: integer("level").notNull().default(1),
    xp: integer("xp").notNull().default(0),
    evidenceSummary: text("evidence_summary").notNull().default(""),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [uniqueIndex("skills_user_slug_idx").on(t.userId, t.slug)]
);

export const xpTransactions = sqliteTable(
  "xp_transactions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    skillSlug: text("skill_slug").notNull(),
    amount: integer("amount").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id").notNull(),
    verificationType: text("verification_type").notNull(), // verified | self_reported
    idempotencyKey: text("idempotency_key").notNull().unique(),
    reason: text("reason").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("xp_tx_user_idx").on(t.userId)]
);

export const achievements = sqliteTable(
  "achievements",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    rarity: text("rarity").notNull().default("luminescent"),
    unlockedAt: text("unlocked_at").notNull(),
  },
  (t) => [uniqueIndex("achievements_user_code_idx").on(t.userId, t.code)]
);

export const quests = sqliteTable(
  "quests",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    questType: text("quest_type").notNull().default("daily"), // daily | weekly | story | challenge
    category: text("category").notNull().default("growth"),
    targetCount: integer("target_count").notNull().default(1),
    currentCount: integer("current_count").notNull().default(0),
    xpReward: integer("xp_reward").notNull().default(40),
    luminaReward: integer("lumina_reward").notNull().default(20),
    skillSlug: text("skill_slug").notNull().default("consistency"),
    verificationType: text("verification_type").notNull().default("self_reported"),
    status: text("status").notNull().default("active"), // active | completed | expired
    dueAt: text("due_at"),
    linkedEntityType: text("linked_entity_type"),
    linkedEntityId: text("linked_entity_id"),
    createdAt: text("created_at").notNull(),
    completedAt: text("completed_at"),
  },
  (t) => [index("quests_user_status_idx").on(t.userId, t.status)]
);

export const currencyTransactions = sqliteTable(
  "currency_transactions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    reason: text("reason").notNull(),
    sourceType: text("source_type").notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("currency_tx_user_idx").on(t.userId)]
);

export const cosmeticUnlocks = sqliteTable(
  "cosmetic_unlocks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemCode: text("item_code").notNull(),
    itemName: text("item_name").notNull(),
    itemType: text("item_type").notNull(), // lyra_cosmetic | sanctuary_theme
    costLumina: integer("cost_lumina").notNull(),
    equipped: integer("equipped", { mode: "boolean" }).notNull().default(false),
    unlockedAt: text("unlocked_at").notNull(),
  },
  (t) => [uniqueIndex("cosmetic_user_item_idx").on(t.userId, t.itemCode)]
);

export const financialSimulations = sqliteTable(
  "financial_simulations",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    scenarioType: text("scenario_type").notNull().default("index_compounding"),
    virtualCapital: real("virtual_capital").notNull().default(100000),
    holdingsJson: text("holdings_json").notNull().default("[]"),
    decisionsHistoryJson: text("decisions_history_json").notNull().default("[]"),
    notes: text("notes").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("fin_sim_user_idx").on(t.userId)]
);

export const financialGoalsAndExpenses = sqliteTable(
  "financial_goals_expenses",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    entryType: text("entry_type").notNull(), // goal | expense
    title: text("title").notNull(),
    amount: real("amount").notNull(),
    targetAmount: real("target_amount"),
    category: text("category").notNull().default("education"),
    entryDate: text("entry_date").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("fin_entries_user_idx").on(t.userId)]
);

// ============================================================================
// 6. LYRA AI CONVERSATIONS, 5-LAYER MEMORY & AGENT LOGS
// ============================================================================

export const aiConversations = sqliteTable(
  "ai_conversations",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    locationContext: text("location_context").notNull().default("sanctuary"),
    mindMode: text("mind_mode").notNull().default("explore"),
    summary: text("summary").notNull().default(""),
    lastMessageAt: text("last_message_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("conv_user_idx").on(t.userId)]
);

export const aiMessages = sqliteTable(
  "ai_messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant | tool
    content: text("content").notNull(),
    mood: text("mood"),
    toolCallsJson: text("tool_calls_json"),
    attachmentsJson: text("attachments_json"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("msg_conv_idx").on(t.conversationId)]
);

export const memoryRecords = sqliteTable(
  "memory_records",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    layer: text("layer").notNull().default("long_term"), // long_term | goal_pref | event_summary
    category: text("category").notNull().default("general"),
    content: text("content").notNull(),
    normalizedHash: text("normalized_hash").notNull(),
    importance: integer("importance").notNull().default(3), // 1-5
    confidence: real("confidence").notNull().default(0.85),
    sourceConversationId: text("source_conversation_id"),
    embeddingJson: text("embedding_json"),
    isUserEdited: integer("is_user_edited", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [uniqueIndex("memory_user_hash_idx").on(t.userId, t.normalizedHash)]
);

export const agentExecutionLogs = sqliteTable(
  "agent_execution_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conversationId: text("conversation_id"),
    agentName: text("agent_name").notNull(),
    toolName: text("tool_name"),
    inputJson: text("input_json").notNull().default("{}"),
    outputJson: text("output_json").notNull().default("{}"),
    permissionStatus: text("permission_status").notNull().default("allowed"),
    latencyMs: integer("latency_ms").notNull().default(0),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("agent_logs_user_idx").on(t.userId)]
);

// ============================================================================
// 7. PERSONAL CONTEXT EVENT PIPELINE, NOTIFICATIONS & AUDIT LOGS
// ============================================================================

export const systemEvents = sqliteTable(
  "system_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    source: text("source").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    payloadJson: text("payload_json").notNull().default("{}"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    processingStatus: text("processing_status").notNull().default("processed"),
    processedAt: text("processed_at"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("events_user_created_idx").on(t.userId, t.createdAt)]
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: text("category").notNull().default("system"),
    priority: text("priority").notNull().default("normal"),
    actionUrl: text("action_url"),
    isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("notifications_user_idx").on(t.userId)]
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id"),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    metadataJson: text("metadata_json").notNull().default("{}"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("audit_user_idx").on(t.userId)]
);

// ============================================================================
// 8. WORLD INTELLIGENCE ENGINE & OPPORTUNITIES (PARTS 19-26)
// ============================================================================

export const intelligenceSources = sqliteTable("intelligence_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  url: text("url").notNull().unique(),
  dataType: text("data_type").notNull(), // arxiv_atom | hn_algolia | github_api | openalex_api | rss
  updateFrequencyMinutes: integer("update_frequency_minutes").notNull().default(180),
  reliabilityLevel: text("reliability_level").notNull().default("high"),
  lastSuccessfulSyncAt: text("last_successful_sync_at"),
  lastAttemptAt: text("last_attempt_at"),
  lastError: text("last_error"),
  availabilityStatus: text("availability_status").notNull().default("pending"), // active | degraded | unavailable | pending
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const intelligenceItems = sqliteTable(
  "intelligence_items",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => intelligenceSources.id, { onDelete: "cascade" }),
    externalId: text("external_id").notNull(),
    contentHash: text("content_hash").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    factsJson: text("facts_json").notNull().default("[]"),
    aiInterpretation: text("ai_interpretation").notNull().default(""),
    category: text("category").notNull(),
    url: text("url").notNull(),
    authorOrOrg: text("author_or_org").notNull().default(""),
    publishedAt: text("published_at").notNull(),
    lastVerifiedAt: text("last_verified_at").notNull(),
    tagsJson: text("tags_json").notNull().default("[]"),
    importanceLevel: text("importance_level").notNull().default("medium"),
    isExpired: integer("is_expired", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("intel_category_pub_idx").on(t.category, t.publishedAt)]
);

export const userIntelligenceFeed = sqliteTable(
  "user_intelligence_feed",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => intelligenceItems.id, { onDelete: "cascade" }),
    relevanceScore: real("relevance_score").notNull().default(0),
    relevanceReasonsJson: text("relevance_reasons_json").notNull().default("[]"),
    recommendedAction: text("recommended_action").notNull().default(""),
    isBookmarked: integer("is_bookmarked", { mode: "boolean" }).notNull().default(false),
    userAnnotation: text("user_annotation").notNull().default(""),
    isDismissed: integer("is_dismissed", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("user_intel_unique_idx").on(t.userId, t.itemId)]
);

export const opportunities = sqliteTable(
  "opportunities",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    intelligenceItemId: text("intelligence_item_id").references(
      () => intelligenceItems.id,
      { onDelete: "set null" }
    ),
    name: text("name").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(), // hackathon | internship | fellowship | scholarship | research | competition | conference | startup_program
    officialSource: text("official_source").notNull(),
    applicationUrl: text("application_url").notNull(),
    eligibility: text("eligibility").notNull().default("Verify on official page"),
    location: text("location").notNull().default("Remote / India"),
    opensAt: text("opens_at"),
    deadlineAt: text("deadline_at"),
    requirementsJson: text("requirements_json").notNull().default("[]"),
    skillsRequiredJson: text("skills_required_json").notNull().default("[]"),
    estimatedPrepHours: integer("estimated_prep_hours").notNull().default(12),
    benefits: text("benefits").notNull().default(""),
    status: text("status").notNull().default("discovered"),
    participationPlanJson: text("participation_plan_json").notNull().default("{}"),
    lastVerifiedAt: text("last_verified_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("opportunities_user_status_idx").on(t.userId, t.status)]
);

export const mentorBriefings = sqliteTable(
  "mentor_briefings",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cadence: text("cadence").notNull(), // daily | weekly | monthly
    briefingDate: text("briefing_date").notNull(),
    contentJson: text("content_json").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("briefings_user_cadence_idx").on(t.userId, t.cadence)]
);

export const networkingContacts = sqliteTable(
  "networking_contacts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    roleOrCommunity: text("role_or_community").notNull(),
    platform: text("platform").notNull().default("GitHub"),
    profileUrl: text("profile_url").notNull().default(""),
    sharedInterest: text("shared_interest").notNull().default(""),
    outreachDraft: text("outreach_draft").notNull().default(""),
    status: text("status").notNull().default("identified"), // identified | drafted | reached_out | collaborating
    lastFollowUpAt: text("last_follow_up_at"),
    notes: text("notes").notNull().default(""),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("networking_user_idx").on(t.userId)]
);

// ============================================================================
// 9. THE INNER COMPASS (PART 27)
// ============================================================================

export const journalEntries = sqliteTable(
  "journal_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category").notNull().default("Values & Direction"),
    promptText: text("prompt_text").notNull().default(""),
    title: text("title").notNull(),
    content: text("content").notNull(),
    moodTag: text("mood_tag").notNull().default("reflective"),
    excludeFromAiAnalysis: integer("exclude_from_ai_analysis", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("journal_user_idx").on(t.userId)]
);

export const customReflectionPrompts = sqliteTable(
  "custom_reflection_prompts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    question: text("question").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isArchived: integer("is_archived", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("prompts_user_idx").on(t.userId)]
);

export const beliefRecords = sqliteTable(
  "belief_records",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    statement: text("statement").notNull(),
    origin: text("origin").notNull().default(""),
    confidence: integer("confidence").notNull().default(70),
    supportingEvidence: text("supporting_evidence").notNull().default(""),
    challengingEvidence: text("challenging_evidence").notNull().default(""),
    changeMindCriteria: text("change_mind_criteria").notNull().default(""),
    currentStatus: text("current_status").notNull().default("active"), // active | revised | released
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("beliefs_user_idx").on(t.userId)]
);

export const beliefRevisions = sqliteTable(
  "belief_revisions",
  {
    id: text("id").primaryKey(),
    beliefId: text("belief_id")
      .notNull()
      .references(() => beliefRecords.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    previousStatement: text("previous_statement").notNull(),
    previousConfidence: integer("previous_confidence").notNull(),
    revisionNote: text("revision_note").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("belief_rev_idx").on(t.beliefId)]
);

export const decisionRecords = sqliteTable(
  "decision_records",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    actualProblem: text("actual_problem").notNull(),
    choicesJson: text("choices_json").notNull().default("[]"),
    prioritiesConstraints: text("priorities_constraints").notNull().default(""),
    benefitsRisks: text("benefits_risks").notNull().default(""),
    shortVsLongTerm: text("short_vs_long_term").notNull().default(""),
    blindSpots: text("blind_spots").notNull().default(""),
    missingInfo: text("missing_info").notNull().default(""),
    preferredChoice: text("preferred_choice").notNull().default(""),
    finalDecision: text("final_decision").notNull().default(""),
    expectedOutcome: text("expected_outcome").notNull().default(""),
    actualOutcome: text("actual_outcome").notNull().default(""),
    revisitAt: text("revisit_at"),
    status: text("status").notNull().default("deliberating"), // deliberating | decided | reviewed
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("decisions_user_idx").on(t.userId)]
);

export const personalityObservations = sqliteTable(
  "personality_observations",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dimension: text("dimension").notNull(),
    sourceKind: text("source_kind").notNull(), // user_stated | repeated_observation | lyra_hypothesis
    statement: text("statement").notNull(),
    evidenceSummary: text("evidence_summary").notNull().default(""),
    userStatus: text("user_status").notNull().default("accepted"), // accepted | edited | rejected
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("observations_user_idx").on(t.userId)]
);

export const thinkingExercises = sqliteTable(
  "thinking_exercises",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseType: text("exercise_type").notNull(), // first_principles | socratic | dilemma | debate | scenario
    mindMode: text("mind_mode").notNull().default("challenge"),
    prompt: text("prompt").notNull(),
    userReasoning: text("user_reasoning").notNull().default(""),
    lyraCritique: text("lyra_critique").notNull().default(""),
    revisedReasoning: text("revised_reasoning").notNull().default(""),
    takeaway: text("takeaway").notNull().default(""),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("exercises_user_idx").on(t.userId)]
);
