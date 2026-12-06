import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { resetTestDb } from "@/db";
import { agentExecutionLogs, beliefRevisions, users } from "@/db/schema";
import { provisionNewUserUniverse } from "@/server/auth/provision";
import { executeValidatedAiTool } from "@/server/ai/tools";
import { routeToSpecializedAgent } from "@/server/ai/orchestrator";
import {
  computePersonalRelevance,
  parseArxivAtom,
  parseHnAlgolia,
} from "@/server/intelligence/ingest";
import { newId, nowIso } from "@/server/shared/utils";

describe("AI Tool Validation, Agent Routing, World Intelligence & Inner Compass", () => {
  let userId: string;

  beforeEach(async () => {
    const { db } = resetTestDb(":memory:");
    userId = newId("usr");
    const now = nowIso();
    await db.insert(users).values({
      id: userId,
      email: "ai@nexus.test",
      passwordHash: "a:b",
      displayName: "Ananya",
      createdAt: now,
      updatedAt: now,
    });
    await provisionNewUserUniverse({ userId, displayName: "Ananya" });
  });

  it("routes requests to the proper specialized agent", () => {
    expect(routeToSpecializedAgent("Check my exam syllabus readiness", "academy")).toBe(
      "LearningAgent"
    );
    expect(routeToSpecializedAgent("Challenge my belief about startup internships", "compass")).toBe(
      "InnerCompassAgent"
    );
    expect(routeToSpecializedAgent("Explain index fund risk", "treasury")).toBe(
      "FinancialSimAgent"
    );
  });

  it("validates AI tool inputs and blocks mutations when permission is disabled", async () => {
    const denied = await executeValidatedAiTool(
      "create_task",
      { title: "Unauthorized task", priority: "high", category: "ai" },
      { userId, agentName: "PlannerAgent", allowMutations: false }
    );
    expect(denied.ok).toBe(false);

    const invalid = await executeValidatedAiTool(
      "create_task",
      { title: "x", priority: "invalid_priority" },
      { userId, agentName: "PlannerAgent", allowMutations: true }
    );
    expect(invalid.ok).toBe(false);

    const { db } = resetTestDb(":memory:");
    void db;
  });

  it("logs permitted tool calls in agent_execution_logs", async () => {
    const { db } = resetTestDb(":memory:");
    const uid = newId("usr");
    const now = nowIso();
    await db.insert(users).values({
      id: uid,
      email: "log@nexus.test",
      passwordHash: "a:b",
      displayName: "LogUser",
      createdAt: now,
      updatedAt: now,
    });
    await provisionNewUserUniverse({ userId: uid, displayName: "LogUser" });

    const res = await executeValidatedAiTool(
      "generate_quest",
      {
        title: "Read Attention Paper",
        description: "Summarize key equations in Library",
        questType: "daily",
        skillSlug: "artificial_intelligence",
        xpReward: 50,
      },
      { userId: uid, agentName: "WorldAgent", allowMutations: true }
    );
    expect(res.ok).toBe(true);

    const logs = await db
      .select()
      .from(agentExecutionLogs)
      .where(eq(agentExecutionLogs.userId, uid));
    expect(logs).toHaveLength(1);
    expect(logs[0].permissionStatus).toBe("allowed");
  });

  it("parses real arXiv Atom & HN Algolia payloads and warns on near-exam capacity", () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <id>http://arxiv.org/abs/2611.00001</id>
          <published>2026-11-28T00:00:00Z</published>
          <title>Efficient Sparse Reasoning Models</title>
          <summary>We propose a memory-bounded reasoning architecture.</summary>
          <author><name>A. Researcher</name></author>
        </entry>
      </feed>`;
    const papers = parseArxivAtom(sampleXml, "tech_ai");
    expect(papers).toHaveLength(1);
    expect(papers[0].title).toBe("Efficient Sparse Reasoning Models");

    const hn = parseHnAlgolia(
      {
        hits: [
          {
            objectID: "42001",
            title: "India AI Hackathon 2026 launches for student builders",
            url: "https://example.org/hackathon",
            points: 180,
            num_comments: 42,
            author: "builder",
            created_at: "2026-11-29T00:00:00Z",
          },
        ],
      },
      "entrepreneurship"
    );
    expect(hn).toHaveLength(1);
    expect(hn[0].importanceLevel).toBe("high");

    const rel = computePersonalRelevance({
      item: {
        title: hn[0].title,
        summary: "Open AI hackathon in India",
        category: "career",
        tagsJson: '["ai","hackathon"]',
      },
      interests: ["Artificial Intelligence"],
      projectsSummary: "AI Agent",
      goalTitles: ["Build AI portfolio"],
      subjectNames: ["Machine Learning"],
      location: "India",
      hasNearExam: true,
      preferredCategories: ["tech_ai", "career"],
    });
    expect(rel.score).toBeGreaterThanOrEqual(0.6);
    expect(rel.recommendedAction).toContain("upcoming exam");
    void beliefRevisions;
  });
});
