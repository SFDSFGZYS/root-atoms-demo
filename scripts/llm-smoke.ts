import { AppError } from "../src/lib/contracts/errors";
import { runLead } from "../src/server/agent/lead";

process.loadEnvFile(".env.local");

async function main(): Promise<void> {
  const startedAt = Date.now();

  try {
    const result = await runLead({
      projectName: "Mica 冒烟测试",
      userMessage: "做一个可以新增、筛选和统计的记账系统。",
      baseVersion: null,
      baseFiles: null,
    });

    console.log("lead_ok=true");
    console.log(`duration_ms=${Date.now() - startedAt}`);
    console.log(`acceptance_criteria=${result.acceptanceCriteria.length}`);
    console.log(`version_title=${result.versionTitle}`);
  } catch (error) {
    console.log("lead_ok=false");
    console.log(
      `error_code=${error instanceof AppError ? error.code : "UNKNOWN"}`
    );
    console.log(
      `error_message=${error instanceof Error ? error.message : "未知错误"}`
    );
    process.exitCode = 1;
  }
}

void main();
