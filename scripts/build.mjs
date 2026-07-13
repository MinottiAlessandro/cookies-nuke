import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = path.join(projectRoot, "dist");
const targets = ["chromium", "firefox"];

await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });

for (const target of targets) {
  const targetDirectory = path.join(outputRoot, target);
  const manifestSource = path.join(projectRoot, "manifests", `${target}.json`);

  await mkdir(targetDirectory, { recursive: true });
  await cp(path.join(projectRoot, "src"), targetDirectory, { recursive: true });
  await rm(path.join(targetDirectory, "icons", "icon.svg"), { force: true });
  await writeFile(
    path.join(targetDirectory, "manifest.json"),
    await readFile(manifestSource),
  );
}

console.log(`Built ${targets.join(" and ")} extensions in dist/.`);
