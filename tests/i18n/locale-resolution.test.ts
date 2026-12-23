import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildLocaleHref,
  getRootLocaleRedirect,
  parseLocaleCookie,
  resolveAcceptLanguage,
  resolveVisitorLocale,
} from "@/lib/i18n/locale-routing";
import { onRequest as onMiddlewareRequest } from "@/functions/_middleware";
import { onRequest } from "@/functions/index";

const spanishHeaders = ["es", "es-ES", "es-MX", "es-AR"];
const englishFallbackHeaders = ["en-US", "fr-FR", "de-DE", "ca-ES", "zz-ZZ"];

test("Accept-Language resolves only Spanish primary codes to es", () => {
  for (const value of spanishHeaders) assert.equal(resolveAcceptLanguage(value), "es");
  for (const value of englishFallbackHeaders) assert.equal(resolveAcceptLanguage(value), "en");
  assert.equal(resolveAcceptLanguage(null), "en");
});

test("a valid manual cookie has priority and invalid values use the browser", () => {
  assert.equal(parseLocaleCookie("raw-vives-locale=es"), "es");
  assert.equal(parseLocaleCookie("raw-vives-locale=en"), "en");
  assert.equal(parseLocaleCookie("raw-vives-locale=fr"), null);
  assert.equal(resolveVisitorLocale(new Headers({ cookie: "raw-vives-locale=es", "accept-language": "en-US" })), "es");
  assert.equal(resolveVisitorLocale(new Headers({ cookie: "raw-vives-locale=en", "accept-language": "es-ES" })), "en");
  assert.equal(resolveVisitorLocale(new Headers({ cookie: "raw-vives-locale=invalid", "accept-language": "es-MX" })), "es");
});

test("root redirect is temporary, preserves query and never loops localized routes", async () => {
  const root = new Request("https://rawvives.aleviclop.dev/?ref=portfolio", { headers: { "accept-language": "es-MX" } });
  assert.equal(getRootLocaleRedirect(root)?.toString(), "https://rawvives.aleviclop.dev/es?ref=portfolio");
  assert.equal(getRootLocaleRedirect(new Request("https://rawvives.aleviclop.dev/es")), null);
  assert.equal(getRootLocaleRedirect(new Request("https://rawvives.aleviclop.dev/en")), null);

  const response = await onRequest({
    request: root,
    next: () => Promise.resolve(new Response("asset")),
  });
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), "https://rawvives.aleviclop.dev/es?ref=portfolio");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.match(response.headers.get("vary") ?? "", /Accept-Language/);
  assert.match(response.headers.get("vary") ?? "", /Cookie/);
});

test("non-root paths are delegated unchanged to static assets", async () => {
  let delegated = "";
  const request = new Request("https://rawvives.aleviclop.dev/en?ref=x");
  const response = await onRequest({
    request,
    next() {
      delegated = request.url;
      return Promise.resolve(new Response("asset", { status: 200 }));
    },
  });
  assert.equal(response.status, 200);
  assert.equal(delegated, "https://rawvives.aleviclop.dev/en?ref=x");
});

test("the legacy gallery hostname redirects permanently to the canonical domain", async () => {
  const response = await onMiddlewareRequest({
    request: new Request("http://gallery.aleviclop.dev/es/photo/21?ref=legacy"),
    next: () => Promise.resolve(new Response("asset")),
  });

  assert.equal(response.status, 308);
  assert.equal(response.headers.get("location"), "https://rawvives.aleviclop.dev/es/photo/21?ref=legacy");
});

test("manual locale links preserve route, query, hash and series context", () => {
  assert.equal(buildLocaleHref("/es/photo/46", "?series=oporto-del-rio-a-la-noche", "#detail", "en"), "/en/photo/46?series=oporto-del-rio-a-la-noche#detail");
  assert.equal(buildLocaleHref("/en", "?category=wildlife", "#gallery", "es"), "/es?category=wildlife#gallery");
  assert.equal(buildLocaleHref("/es/series/piedra-atlantica", "", "", "en"), "/en/series/piedra-atlantica");
});

test("a fragment the router cannot decode is not carried to the other locale", () => {
  for (const hash of ["#%", "#%FF", "#%E0%A4%A", "#%C3%28", "#selected-work%"]) {
    assert.equal(buildLocaleHref("/es", "?category=wildlife", hash, "en"), "/en?category=wildlife", hash);
  }
  for (const hash of ["", "#", "#selected-work", "#selected%2Dwork", "#a%20b", "#%C3%B1"]) {
    assert.equal(buildLocaleHref("/es", "", hash, "en"), `/en${hash}`, hash);
  }
});

test("manual selector persists the constrained functional cookie", () => {
  const cookie = readFileSync("lib/i18n/locale-cookie.client.ts", "utf8");
  const navigation = readFileSync("components/navigation.tsx", "utf8");
  const footer = readFileSync("components/footer.tsx", "utf8");
  assert.match(cookie, /document\.cookie/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /Max-Age=\$\{LOCALE_COOKIE_MAX_AGE\}/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Secure/);
  assert.match(navigation, /changeLocale\(currentLocale, alternateLocale\)/);
  assert.match(footer, /changeLocale\(currentLocale, "es"\)/);
  assert.match(footer, /changeLocale\(currentLocale, "en"\)/);
  assert.match(readFileSync("lib/i18n/change-locale.client.ts", "utf8"), /saveLocalePreference\(to\)/);
});

test("the obsolete language-choice screen is absent", () => {
  const rootPage = readFileSync("app/page.tsx", "utf8");
  assert.doesNotMatch(rootPage, /Entrar en español|View in English/);
  assert.match(rootPage, /rootLocaleFallbackScript/);
  assert.match(rootPage, /index: false/);
});
