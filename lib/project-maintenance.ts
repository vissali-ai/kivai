import "server-only";

import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type ProjectFolderMetric = {
  path: string;
  sizeBytes: number;
  fileCount: number;
  available: boolean;
};

export type ProjectMaintenanceCheck = {
  label: string;
  status: "ok" | "warning" | "info";
  detail: string;
};

export type ProjectMaintenanceSnapshot = {
  environment: "local" | "vercel";
  scannedAt: string;
  totalSizeBytes: number;
  totalFileCount: number;
  folders: ProjectFolderMetric[];
  largestFiles: { path: string; sizeBytes: number }[];
  truncated: boolean;
  dependencies: {
    declared: number;
    installedCore: number;
    checkedCore: number;
  };
  checks: ProjectMaintenanceCheck[];
  deployment: {
    environment: string;
    commitSha: string;
    url: string;
    region: string;
  } | null;
};

const MONITORED_PATHS = [".next", ".next/dev", ".next/cache", "node_modules", "backend/.venv", ".git"];
const LARGE_FILE_BYTES = 100 * 1024 * 1024;
const MAX_ENTRIES = 300_000;
const MAX_SCAN_MILLISECONDS = 25_000;
const CORE_PACKAGES = ["next", "react", "react-dom", "typescript"];

function normalizedRelative(root: string, absolutePath: string) {
  return path.relative(root, absolutePath).split(path.sep).join("/");
}

export function scanProjectMaintenance(): ProjectMaintenanceSnapshot {
  const root = process.cwd();
  const startedAt = Date.now();
  const packageJsonPath = path.join(root, "package.json");
  let packageManifest: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } = {};
  try {
    packageManifest = JSON.parse(readFileSync(packageJsonPath, "utf8"));
  } catch {
    packageManifest = {};
  }
  const declaredDependencies = Object.keys(packageManifest.dependencies ?? {}).length
    + Object.keys(packageManifest.devDependencies ?? {}).length;
  const installedCore = CORE_PACKAGES.filter((name) => existsSync(path.join(root, "node_modules", name))).length;
  const checks: ProjectMaintenanceCheck[] = [
    {
      label: "package.json",
      status: existsSync(packageJsonPath) ? "ok" : "warning",
      detail: existsSync(packageJsonPath) ? `${declaredDependencies} dependências declaradas` : "Manifesto do projeto não encontrado",
    },
    {
      label: "package-lock.json",
      status: existsSync(path.join(root, "package-lock.json")) ? "ok" : "warning",
      detail: existsSync(path.join(root, "package-lock.json")) ? "Lockfile disponível para instalações reproduzíveis" : "Lockfile não encontrado",
    },
    {
      label: "Configuração Next.js",
      status: existsSync(path.join(/*turbopackIgnore: true*/ root, "next.config.ts")) || existsSync(path.join(/*turbopackIgnore: true*/ root, "next.config.js")) ? "ok" : "warning",
      detail: "Arquivo de configuração do Next.js",
    },
    {
      label: "Configuração TypeScript",
      status: existsSync(path.join(root, "tsconfig.json")) ? "ok" : "warning",
      detail: "tsconfig.json",
    },
    {
      label: "Dependências principais",
      status: installedCore === CORE_PACKAGES.length ? "ok" : existsSync(path.join(root, "node_modules")) ? "warning" : "info",
      detail: `${installedCore} de ${CORE_PACKAGES.length} pacotes principais encontrados em node_modules`,
    },
    {
      label: "Artefatos de build",
      status: existsSync(path.join(root, ".next")) ? "ok" : "info",
      detail: existsSync(path.join(root, ".next")) ? "Diretório .next disponível neste ambiente" : "Diretório .next ausente neste ambiente",
    },
  ];

  const metrics = new Map(MONITORED_PATHS.map((item) => [item, {
    path: item,
    sizeBytes: 0,
    fileCount: 0,
    available: existsSync(path.join(/*turbopackIgnore: true*/ root, item)),
  }]));
  const stack = [root];
  const largestFiles: { path: string; sizeBytes: number }[] = [];
  let totalSizeBytes = 0;
  let totalFileCount = 0;
  let inspectedEntries = 0;
  let truncated = false;

  while (stack.length) {
    if (inspectedEntries >= MAX_ENTRIES || Date.now() - startedAt >= MAX_SCAN_MILLISECONDS) {
      truncated = true;
      break;
    }
    const directory = stack.pop()!;
    let entries;
    try {
      entries = readdirSync(/*turbopackIgnore: true*/ directory, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      inspectedEntries += 1;
      const absolutePath = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        stack.push(absolutePath);
        continue;
      }
      if (!entry.isFile()) continue;
      let sizeBytes = 0;
      try {
        sizeBytes = lstatSync(/*turbopackIgnore: true*/ absolutePath).size;
      } catch {
        continue;
      }
      const relativePath = normalizedRelative(root, absolutePath);
      totalSizeBytes += sizeBytes;
      totalFileCount += 1;
      for (const monitoredPath of MONITORED_PATHS) {
        if (relativePath === monitoredPath || relativePath.startsWith(`${monitoredPath}/`)) {
          const metric = metrics.get(monitoredPath)!;
          metric.sizeBytes += sizeBytes;
          metric.fileCount += 1;
        }
      }
      if (sizeBytes >= LARGE_FILE_BYTES) largestFiles.push({ path: relativePath, sizeBytes });
    }
  }

  return {
    environment: process.env.VERCEL === "1" ? "vercel" : "local",
    scannedAt: new Date().toISOString(),
    totalSizeBytes,
    totalFileCount,
    folders: [...metrics.values()],
    largestFiles: largestFiles.sort((left, right) => right.sizeBytes - left.sizeBytes).slice(0, 20),
    truncated,
    dependencies: {
      declared: declaredDependencies,
      installedCore,
      checkedCore: CORE_PACKAGES.length,
    },
    checks,
    deployment: process.env.VERCEL === "1" ? {
      environment: process.env.VERCEL_ENV ?? "produção",
      commitSha: process.env.VERCEL_GIT_COMMIT_SHA ?? "indisponível",
      url: process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "indisponível",
      region: process.env.VERCEL_REGION ?? "indisponível",
    } : null,
  };
}
