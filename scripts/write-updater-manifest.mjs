import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const bundleDirectory = "src-tauri/target/release/bundle/nsis";
const config = JSON.parse(await readFile("src-tauri/tauri.conf.json", "utf8"));
const files = await readdir(bundleDirectory);
const updateBundle = files.find((file) =>
  file.includes(`_${config.version}_`) && file.toLowerCase().endsWith("-setup.exe"),
);

if (!updateBundle) {
  throw new Error(`No signed NSIS update bundle found in ${bundleDirectory}`);
}

const signature = await readFile(join(bundleDirectory, `${updateBundle}.sig`), "utf8");
// GitHub release uploads normalize spaces in asset names to periods.
const githubAssetName = updateBundle.replaceAll(" ", ".");
const encodedAsset = githubAssetName.split(/[\\/]/).map(encodeURIComponent).join("/");
const tag = `v${config.version}`;

const manifest = {
  version: config.version,
  notes: "Added four gifts with coin values and icons. Includes in-app updates from GitHub releases.",
  pub_date: new Date().toISOString(),
  platforms: {
    "windows-x86_64": {
      signature: signature.trim(),
      url: `https://github.com/Mouhibbhs/teamwar-desktop/releases/download/${tag}/${encodedAsset}`,
    },
  },
};

await writeFile("latest.json", `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`Wrote latest.json for ${tag} using ${updateBundle}`);
