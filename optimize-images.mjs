import sharp from "sharp";
for (const name of ["home", "about"]) {
  await sharp("src/" + name + ".png")
    .webp({ quality: 88 })
    .toFile("src/" + name + ".webp");
}
