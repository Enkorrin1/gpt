import { rm } from "node:fs/promises";
import { resolve } from "node:path";

const paths = [
  "apps/desktop/out",
  "apps/desktop/dist-installers",
  "packages/shared/dist",
  "apps/desktop/.vite",
  ".logs"
];

for (const target of paths) {
  await rm(resolve(target), { recursive: true, force: true });
  console.log(`removed ${target}`);
}
