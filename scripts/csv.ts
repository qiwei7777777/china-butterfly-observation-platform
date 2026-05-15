import fs from "node:fs";
import path from "node:path";

export type CsvRow = Record<string, string>;

export type ImportIssue = {
  row: number;
  message: string;
  raw?: CsvRow;
};

export type ImportReport = {
  file: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  aborted: boolean;
  errors: ImportIssue[];
};

export type ImportOptions = {
  strict: boolean;
  maxErrors: number;
};

export function parseCsv(filePath: string): CsvRow[] {
  const content = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);

  if (lines.length === 0) {
    return [];
  }

  const headers = splitCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, normalizeCell(values[index] ?? "")]));
  });
}

export function ensureHeaders(rows: CsvRow[], requiredHeaders: string[]) {
  const headerSet = new Set(Object.keys(rows[0] ?? {}));
  const missing = requiredHeaders.filter((header) => !headerSet.has(header));
  if (missing.length > 0) {
    throw new Error(`CSV 缺少必填表头: ${missing.join(", ")}`);
  }
}

export function createReport(file: string, totalRows: number): ImportReport {
  return {
    file,
    totalRows,
    successRows: 0,
    failedRows: 0,
    aborted: false,
    errors: []
  };
}

export function addSuccess(report: ImportReport) {
  report.successRows += 1;
}

export function addError(report: ImportReport, row: number, message: string, raw?: CsvRow) {
  report.failedRows += 1;
  report.errors.push({ row, message, raw });
}

export function shouldAbort(report: ImportReport, options: { strict: boolean; maxErrors?: number }) {
  if (options.strict && report.failedRows > 0) {
    report.aborted = true;
    return true;
  }

  if (typeof options.maxErrors === "number" && report.failedRows >= options.maxErrors) {
    report.aborted = true;
    return true;
  }

  return false;
}

export function printReport(report: ImportReport) {
  const summary = {
    file: report.file,
    totalRows: report.totalRows,
    successRows: report.successRows,
    failedRows: report.failedRows,
    aborted: report.aborted
  };

  console.log("导入报告:");
  console.log(JSON.stringify(summary, null, 2));

  if (report.errors.length > 0) {
    console.log("错误行明细:");
    for (const item of report.errors) {
      console.log(`- 行 ${item.row}: ${item.message}`);
    }
  }

  const reportPath = path.resolve(process.cwd(), "import-report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");
  console.log(`详细报告已写入: ${reportPath}`);
}

export function getImportOptions(argv: string[]): ImportOptions {
  const strict = argv.includes("--strict");
  const maxErrorsArg = argv.find((arg) => arg.startsWith("--max-errors="));
  const maxErrorsValue = maxErrorsArg ? Number(maxErrorsArg.split("=")[1]) : Number.NaN;
  const maxErrors = Number.isInteger(maxErrorsValue) && maxErrorsValue > 0 ? maxErrorsValue : 50;
  return { strict, maxErrors };
}

export function normalizeCell(value: string | undefined): string {
  return (value ?? "").trim();
}

export function toOptional(value: string | undefined) {
  const normalized = normalizeCell(value);
  return normalized.length === 0 ? undefined : normalized;
}

export function validateRequiredFields(row: CsvRow, requiredFields: string[]) {
  return requiredFields.filter((field) => normalizeCell(row[field]).length === 0);
}

export function parseIsoDate(value: string) {
  const normalized = normalizeCell(value);
  const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
  const dateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/;

  if (!dateOnlyPattern.test(normalized) && !dateTimePattern.test(normalized)) {
    return null;
  }

  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

export function isValidLatitude(value: number) {
  return value >= -90 && value <= 90;
}

export function isValidLongitude(value: number) {
  return value >= -180 && value <= 180;
}

export function enumValues<T extends Record<string, string>>(enumType: T) {
  return Object.values(enumType);
}

export function isOneOf(value: string, allowed: readonly string[]) {
  return allowed.includes(normalizeCell(value));
}

function splitCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values;
}

