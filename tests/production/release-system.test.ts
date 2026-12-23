import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import manifest from "../../app/manifest";
import { siteUrl } from "../../lib/site-config";

const read = (path: string) => readFileSync(path, "utf8");

test("production release configuration is explicit and privacy-safe", () => {
  const packageJson = JSON.parse(read("package.json"));
  const envExample = read(".env.example");
  const headers = read("public/_headers");
  const contact = read("components/contact.tsx");
  const ci = read(".github/workflows/ci.yml");
  const pagesFunction = read("functions/index.ts");
  const wrangler = JSON.parse(read("wrangler.json"));
  const webManifest = manifest();

  assert.equal(siteUrl, "https://rawvives.aleviclop.dev");
  assert.equal(packageJson.packageManager, "pnpm@11.20.0");
  assert.equal(read(".nvmrc").trim(), "24.18.0");
  assert.match(envExample, /NEXT_PUBLIC_BASE_URL=/);
  assert.doesNotMatch(envExample, /WEB3FORMS/);
  assert.doesNotMatch(headers, /web3forms/);
  assert.doesNotMatch(envExample, /d72eeacd/);
  assert.doesNotMatch(contact, /d72eeacd/);
  assert.match(headers, /Permissions-Policy:/);
  assert.match(headers, /Cross-Origin-Opener-Policy: same-origin/);
  assert.match(headers, /photos\/optimized\/\*[\s\S]*stale-while-revalidate/);
  assert.doesNotMatch(headers, /photos\/optimized\/\*[\s\S]{0,100}immutable/);
  assert.equal(webManifest.name, "raw.vives — Visual Archive");
  assert.equal(webManifest.icons?.length, 3);
  for (const icon of webManifest.icons ?? []) {
    const file = readFileSync(`public${icon.src}`);
    assert.equal(`${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`, icon.sizes);
  }
  assert.match(ci, /pnpm install --frozen-lockfile/);
  assert.match(packageJson.scripts["deploy:pages"], /wrangler pages deploy/);
  assert.equal(wrangler.pages_build_output_dir, "./out");
  assert.equal(wrangler.main, undefined);
  assert.match(pagesFunction, /getRootLocaleRedirect/);
  assert.match(pagesFunction, /context\.next\(\)/);
});
