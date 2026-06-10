import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const projectRoot = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // better-sqlite3 is a native module; keep it external so Next doesn't try to bundle it.
  serverExternalPackages: ["better-sqlite3"],
  // Pin the workspace root (a stray lockfile in $HOME otherwise confuses Next).
  outputFileTracingRoot: projectRoot,
};

export default nextConfig;
