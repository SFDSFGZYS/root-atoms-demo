import { readFileSync } from "node:fs";
import path from "node:path";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/0001_init.sql"
);

describe("0001_init.sql", () => {
  let sql = "";

  beforeAll(() => {
    sql = readFileSync(migrationPath, "utf8");
  });

  it("启用 pgcrypto 并创建六张表", () => {
    expect(sql).toMatch(/create extension if not exists "pgcrypto"/i);

    for (const table of [
      "visitors",
      "projects",
      "versions",
      "runs",
      "run_events",
      "usage_counters",
    ]) {
      expect(sql).toMatch(
        new RegExp(`create table public\\.${table}\\s*\\(`, "i")
      );
    }
  });

  it("为所有表启用行级安全", () => {
    for (const table of [
      "visitors",
      "projects",
      "versions",
      "runs",
      "run_events",
      "usage_counters",
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `alter table public\\.${table} enable row level security`,
          "i"
        )
      );
    }
  });

  it("创建项目、版本和运行索引", () => {
    expect(sql).toMatch(/projects_visitor_updated_idx/i);
    expect(sql).toMatch(/versions_project_created_idx/i);
    expect(sql).toMatch(/runs_project_created_idx/i);
    expect(sql).toMatch(/unique \(project_id, number\)/i);
    expect(sql).toMatch(/unique \(run_id, sequence\)/i);
    expect(sql).toMatch(/primary key \(visitor_id, period_date\)/i);
  });

  it("约束运行状态和阶段", () => {
    expect(sql).toMatch(
      /status in \('running', 'completed', 'failed', 'interrupted'\)/i
    );
    expect(sql).toMatch(
      /current_stage in \('lead', 'architect', 'engineer', 'reviewer', 'validate', 'save'\)/i
    );
  });

  it("create_project_version 原子递增版本号", () => {
    expect(sql).toMatch(
      /create or replace function public\.create_project_version/i
    );
    expect(sql).toMatch(/security definer/i);
    expect(sql).toMatch(/for update/i);
    expect(sql).toMatch(/coalesce\(max\(number\), 0\) \+ 1/i);
    expect(sql).toMatch(/insert into public\.versions/i);
    expect(sql).toMatch(/update public\.projects/i);
  });

  it("consume_quota 原子扣减并在超限时回滚", () => {
    expect(sql).toMatch(/create or replace function public\.consume_quota/i);
    expect(sql).toMatch(/on conflict \(visitor_id, period_date\)/i);
    expect(sql).toMatch(/count = public\.usage_counters\.count \+ 1/i);
    expect(sql).toMatch(/if v_count > p_limit then/i);
    expect(sql).toMatch(/count - 1/i);
    expect(sql).toMatch(/return -1/i);
  });
});

describe("getSupabaseAdmin", () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    vi.resetModules();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterAll(() => {
    if (originalUrl === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = originalUrl;
    }

    if (originalKey === undefined) {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    } else {
      process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    }
  });

  it("缺少环境变量时抛出明确错误", async () => {
    const { getSupabaseAdmin } = await import("@/server/db/client");

    expect(() => getSupabaseAdmin()).toThrow(
      "缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY"
    );
  });

  it("配置完整时复用同一个客户端", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const { getSupabaseAdmin } = await import("@/server/db/client");
    const first = getSupabaseAdmin();

    expect(first).toBeDefined();
    expect(getSupabaseAdmin()).toBe(first);
  });
});

