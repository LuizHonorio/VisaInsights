export function employerKey(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ")
    .replace(
      /[ ,]+(I\.?N\.?C|L\.?L\.?C|L\.?L\.?P|L\.?P|L\.?T\.?D|CORP|CO|INCORPORATED|CORPORATION|LIMITED|P\.?C|P\.?L\.?L\.?C)[.,\x60 ]*$/,
      (_, suffix: string) => " " + suffix.replaceAll(".", ""),
    );
}
