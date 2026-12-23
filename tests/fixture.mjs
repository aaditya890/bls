import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";

// The public HTML, metadata and sitemap use build-time settings. Keep test builds
// separate from the preview build so they never change the website's indexability.
export async function startFixture(port, env) {
  mkdirSync(".next", { recursive: true });
  const cwd = mkdtempSync(".next/test-site-");
  const cleanup = () => rmSync(cwd, { recursive: true, force: true });
  const next = (args) =>
    spawn(process.execPath, ["node_modules/next/dist/bin/next", ...args], {
      cwd,
      env: { ...env, NEXT_TELEMETRY_DISABLED: "1" },
      stdio: "inherit",
    });
  try {
    for (const name of [
      "app",
      "lib",
      "components",
      "config",
      "package.json",
      "tsconfig.json",
      "postcss.config.mjs",
      "next.config.mjs",
    ]) {
      cpSync(name, join(cwd, name), { recursive: true });
    }
    for (const name of ["node_modules", "public"])
      symlinkSync(resolve(name), join(cwd, name), "dir");
    const [code] = await once(next(["build", "--webpack"]), "exit");
    if (code !== 0) throw new Error("Test site build failed");
    const server = next(["start", "-H", "127.0.0.1", "-p", String(port)]);
    server.once("exit", cleanup);
    return server;
  } catch (error) {
    cleanup();
    throw error;
  }
}
