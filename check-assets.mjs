import { readFileSync, statSync } from "node:fs";
const dir = new URL("./public/fy26-v2/", import.meta.url);
const index = JSON.parse(readFileSync(new URL("index.json", dir), "utf8"));
const files = [
  "directory.json",
  "records.json",
  ...index.options.year.map((y) => y + ".json"),
  ...Object.keys(index.fields)
    .filter((k) => k !== "wage")
    .map((k) => k + ".bin"),
  ...index.chunks.flatMap(([offset]) => [
    offset + ".bin",
    "ids" + offset + ".bin",
  ]),
];
for (const file of files) {
  const size = statSync(new URL(file, dir)).size;
  if (!size || size >= 25 * 1024 ** 2)
    throw Error("Invalid web asset: " + file);
}
console.log("Checked " + files.length + " data assets");
