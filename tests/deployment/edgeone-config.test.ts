import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("EdgeOne 部署配置", () => {
  it("将 Node.js Cloud Functions 最大执行时长设为 120 秒", () => {
    const configPath = path.join(process.cwd(), "edgeone.json");
    const config = JSON.parse(readFileSync(configPath, "utf8")) as {
      cloudFunctions?: {
        nodejs?: {
          maxDuration?: number;
        };
      };
    };

    expect(config.cloudFunctions?.nodejs?.maxDuration).toBe(120);
  });
});
