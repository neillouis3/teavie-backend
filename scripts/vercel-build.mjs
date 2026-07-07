import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const CINEPRO_DIR = path.join(process.cwd(), "cinepro");
const CINEPRO_REPO = "https://github.com/cinepro-org/core.git";

function run(cmd, opts = {}) {
  execSync(cmd, { stdio: "inherit", ...opts });
}

if (!fs.existsSync(CINEPRO_DIR)) {
  console.log("Cloning CinePro Core…");
  run(`git clone --depth 1 ${CINEPRO_REPO} ${CINEPRO_DIR}`);
} else {
  console.log("CinePro directory exists — skipping clone");
}

console.log("Installing CinePro dependencies…");
run("npm ci", { cwd: CINEPRO_DIR });

console.log("Building CinePro…");
run("npm run build", { cwd: CINEPRO_DIR });

// Use one @omss/framework copy so provider class checks pass during discovery.
const nestedOmss = path.join(CINEPRO_DIR, "node_modules/@omss");
if (fs.existsSync(nestedOmss)) {
  console.log("Removing nested @omss to dedupe framework…");
  fs.rmSync(nestedOmss, { recursive: true, force: true });
}

console.log("Vercel build complete.");
