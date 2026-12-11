import { spawn } from "node:child_process";

const isWin = process.platform === "win32";

const serverProc = spawn("node", ["server/index.js"], {
  stdio: "inherit",
  shell: isWin,
});

const viteProc = spawn("npm", ["run", "dev"], {
  stdio: "inherit",
  shell: isWin,
});

function shutdown() {
  serverProc.kill();
  viteProc.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
