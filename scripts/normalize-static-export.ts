import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

// shortcut: Next 16.3 Windows exports use nested segment paths; remove when
// Next emits the same flat filenames as its client router on every platform.
export function normalizeStaticExport(root: string): number {
  let copied = 0;
  function walk(directory: string, routeRoot?: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const source = join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!routeRoot && entry.name === "_next") continue;
        walk(source, routeRoot ?? (entry.name.startsWith("__next.") ? directory : undefined));
      } else if (routeRoot && entry.name.endsWith(".txt")) {
        const destination = join(routeRoot, relative(routeRoot, source).split(sep).join("."));
        if (existsSync(destination)) {
          if (!readFileSync(source).equals(readFileSync(destination))) {
            throw new Error(`Conflicting static segment: ${destination}`);
          }
        } else {
          copyFileSync(source, destination);
          copied++;
        }
      }
    }
  }
  walk(resolve(root));
  return copied;
}

/**
 * The root layout does not know the locale, so every page is exported as
 * Spanish and a script corrects it. Written here, the English pages say so to
 * whoever does not run scripts: crawlers, translators, assistive technology.
 */
export function localizeExportedLanguage(root: string): number {
  const english = [
    join(root, "en.html"),
    ...readdirSync(join(root, "en"), { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".html"))
      .map((name) => join(root, "en", name)),
  ];
  for (const file of english) {
    const html = readFileSync(file, "utf8");
    const localized = html.replace(/(<html[^>]*\blang=")es"/, '$1en"');
    if (localized === html && !/<html[^>]*\blang="en"/.test(html)) throw new Error(`No document language in ${file}`);
    writeFileSync(file, localized);
  }
  return english.length;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve("scripts/normalize-static-export.ts")) {
  console.log(`Normalized ${normalizeStaticExport("out")} static segment files.`);
  console.log(`Marked ${localizeExportedLanguage("out")} pages as English.`);
}
