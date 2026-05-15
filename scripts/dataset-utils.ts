import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type BuildIssueLevel = "warning" | "error";

export type BuildIssue = {
  stage: string;
  message: string;
  level: BuildIssueLevel;
  detail?: string;
};

export type BuildContext = {
  strict: boolean;
  startedAt: string;
  issues: BuildIssue[];
};

export function createBuildContext(strict: boolean): BuildContext {
  return {
    strict,
    startedAt: new Date().toISOString(),
    issues: []
  };
}

export function parseBuildOptions(argv: string[]) {
  return {
    strict: argv.includes("--strict")
  };
}

export function addIssue(context: BuildContext, issue: BuildIssue) {
  context.issues.push(issue);
  const prefix = issue.level === "error" ? "[错误]" : "[警告]";
  console.log(`${prefix} [${issue.stage}] ${issue.message}`);
  if (issue.detail) {
    console.log(`  详情: ${issue.detail}`);
  }

  if (context.strict && issue.level === "error") {
    throw new Error(`[${issue.stage}] ${issue.message}`);
  }
}

export function ensureDataDirs() {
  const dirs = ["data/raw", "data/intermediate", "data/generated", "data/reports"];
  for (const dir of dirs) {
    fs.mkdirSync(path.resolve(process.cwd(), dir), { recursive: true });
  }
}

export function writeJson(filePath: string, value: unknown) {
  const absolutePath = path.resolve(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, JSON.stringify(value, null, 2), "utf8");
  return absolutePath;
}

export function readJson<T>(filePath: string): T {
  const absolutePath = path.resolve(process.cwd(), filePath);
  const content = fs.readFileSync(absolutePath, "utf8");
  return JSON.parse(content) as T;
}

export function writeCsv(filePath: string, headers: string[], rows: Record<string, unknown>[]) {
  const absolutePath = path.resolve(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });

  const lines = [headers.join(",")];
  for (const row of rows) {
    const values = headers.map((header) => escapeCsv(row[header]));
    lines.push(values.join(","));
  }

  fs.writeFileSync(absolutePath, `${lines.join("\n")}\n`, "utf8");
  return absolutePath;
}

export function timestampTag() {
  const now = new Date();
  const pad = (value: number) => `${value}`.padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

export function isDirectRun(importMetaUrl: string) {
  if (!process.argv[1]) {
    return false;
  }

  return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(importMetaUrl));
}

function escapeCsv(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  const text = `${value}`;
  if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
    return `"${text.replace(/\"/g, '""')}"`;
  }

  return text;
}
