import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/server/db/types";

try {
  process.loadEnvFile(".env.local");
} catch {
  // 未配置 .env.local 时，继续读取进程环境变量。
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY，无法执行数据库冒烟测试。");
  process.exit(1);
}

// 脚本直接创建客户端，避免 server-only 在独立 Node 脚本中触发框架保护。
const client = createClient<Database>(url, key, {
  auth: { persistSession: false },
});

const tables = [
  "visitors",
  "projects",
  "versions",
  "runs",
  "run_events",
  "usage_counters",
] as const;

async function assertTables(): Promise<void> {
  for (const table of tables) {
    const { error } = await client.from(table).select("*").limit(1);

    if (error) {
      throw new Error(
        `表 ${table} 不可访问：${error.message}。请确认已在 Supabase SQL Editor 执行 supabase/migrations/0001_init.sql。`
      );
    }
  }

  console.log("✓ 六张表均可访问");
}

async function main(): Promise<void> {
  await assertTables();

  const tokenHash = `smoke-${randomBytes(16).toString("hex")}`;
  const { data: visitor, error: visitorError } = await client
    .from("visitors")
    .insert({ token_hash: tokenHash })
    .select("*")
    .single();

  if (visitorError || !visitor) {
    throw new Error(`创建测试访客失败：${visitorError?.message ?? "未知错误"}`);
  }

  try {
    const { data: project, error: projectError } = await client
      .from("projects")
      .insert({ visitor_id: visitor.id, name: "Mica 数据库冒烟测试" })
      .select("*")
      .single();

    if (projectError || !project) {
      throw new Error(`创建测试项目失败：${projectError?.message ?? "未知错误"}`);
    }

    const files = {
      "index.html": "<!doctype html><html><body>smoke</body></html>",
      "styles.css": "",
      "app.js": "",
    };

    const { data: firstVersion, error: firstError } = await client.rpc(
      "create_project_version",
      {
        p_project_id: project.id,
        p_title: "冒烟版本 1",
        p_summary: "数据库冒烟测试创建的版本。",
        p_parent_version_id: null,
        p_files: files,
        p_source_run_id: null,
      }
    );

    if (firstError || !firstVersion) {
      throw new Error(`create_project_version 首次调用失败：${firstError?.message ?? "未知错误"}`);
    }

    const { data: secondVersion, error: secondError } = await client.rpc(
      "create_project_version",
      {
        p_project_id: project.id,
        p_title: "冒烟版本 2",
        p_summary: "数据库冒烟测试创建的第二个版本。",
        p_parent_version_id: firstVersion.id,
        p_files: files,
        p_source_run_id: null,
      }
    );

    if (secondError || !secondVersion) {
      throw new Error(`create_project_version 第二次调用失败：${secondError?.message ?? "未知错误"}`);
    }

    if (firstVersion.number !== 1 || secondVersion.number !== 2) {
      throw new Error(
        `版本号递增异常：期望 1、2，实际 ${firstVersion.number}、${secondVersion.number}`
      );
    }

    console.log("✓ create_project_version 连续创建版本号为 1、2");

    const { data: firstRemaining, error: firstQuotaError } = await client.rpc(
      "consume_quota",
      { p_visitor_id: visitor.id, p_limit: 1 }
    );

    if (firstQuotaError || firstRemaining !== 0) {
      throw new Error(
        `consume_quota 首次调用异常：期望 0，实际 ${String(firstRemaining)}，错误 ${firstQuotaError?.message ?? "无"}`
      );
    }

    const { data: secondRemaining, error: secondQuotaError } = await client.rpc(
      "consume_quota",
      { p_visitor_id: visitor.id, p_limit: 1 }
    );

    if (secondQuotaError || secondRemaining !== -1) {
      throw new Error(
        `consume_quota 超限调用异常：期望 -1，实际 ${String(secondRemaining)}，错误 ${secondQuotaError?.message ?? "无"}`
      );
    }

    console.log("✓ consume_quota 在额度用尽时返回 -1");
  } finally {
    const { error: cleanupError } = await client
      .from("visitors")
      .delete()
      .eq("id", visitor.id);

    if (cleanupError) {
      console.error(`清理测试数据失败：${cleanupError.message}`);
    } else {
      console.log("✓ 测试数据已清理");
    }
  }
}

main()
  .then(() => {
    console.log("数据库冒烟测试通过");
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "数据库冒烟测试失败");
    process.exitCode = 1;
  });



