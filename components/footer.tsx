"use client";

import { Container } from "@/components/ui/layout";
import { AnimatedDivider } from "@/components/motion/animated-divider";
import { Reveal } from "@/components/motion/reveal";
import type { Locale, NavDictionary } from "@/types/dictionary";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useLocationSnapshot } from "@/hooks/use-location-snapshot";
import { buildLocaleHref } from "@/lib/i18n/locale-routing";
import { changeLocale } from "@/lib/i18n/change-locale.client";
import { contactEmail, developerUrl, instagramUrl } from "@/lib/site-config";
import { archivePageHref } from "@/lib/routes";

export function Footer({
  currentLocale,
  dictionary,
}: {
  currentLocale: Locale;
  dictionary: NavDictionary;
}) {
  const year = new Date().getFullYear();
  const copyright =
    currentLocale === "es"
      ? "Fotografías de Alex Vicente, protegidas por derechos de autor."
      : "Photographs by Alex Vicente, protected by copyright.";
  const navigationLabel =
    currentLocale === "es" ? "Navegación secundaria" : "Secondary navigation";
  const locationSnapshot = useLocationSnapshot();
  const localeHref = (locale: Locale) =>
    buildLocaleHref(
      locationSnapshot.pathname,
      locationSnapshot.search,
      locationSnapshot.hash,
      locale,
      `/${currentLocale}`,
    );

  return (
    <footer className="bg-[var(--color-background-secondary)] pt-16 sm:pt-20">
      <Container>
        <Reveal className="grid gap-12 pb-12 md:grid-cols-12 md:gap-8 md:pb-16">
          <div className="md:col-span-6">
            <Link href={`/${currentLocale}`} className="inline-flex flex-col" data-press-feedback>
              <span className="rv-footer-wordmark">
                raw.vives
              </span>
              <span className="mt-4 text-sm text-[var(--color-text-secondary)]">
                {currentLocale === "es" ? "Archivo visual de Alex Vicente" : "Visual Archive by Alex Vicente"}
              </span>
            </Link>
          </div>

          <nav
            id="site-navigation"
            aria-label={navigationLabel}
            className="grid grid-cols-2 gap-x-6 gap-y-2 md:col-span-3"
          >
            <Link className="rv-editorial-link" href={archivePageHref(currentLocale)} data-press-feedback>
              {dictionary.gallery}
            </Link>
            <Link className="rv-editorial-link" href={`/${currentLocale}#about`} data-press-feedback>
              {dictionary.about}
            </Link>
            <Link className="rv-editorial-link" href={`/${currentLocale}/series`} data-press-feedback>
              {dictionary.series}
            </Link>
            <Link className="rv-editorial-link" href={`/${currentLocale}#contact`} data-press-feedback>
              {dictionary.contact}
            </Link>
            <Link className="rv-editorial-link" href={`/${currentLocale}/licencias`} data-press-feedback>
              {dictionary.licensing}
            </Link>
            <Link
              className="rv-editorial-link"
              href={`/${currentLocale}/politica-uso`}
              data-press-feedback
            >
              {dictionary.policies}
            </Link>
            <Link
              className="rv-editorial-link"
              href={`/${currentLocale}/privacidad`}
              data-press-feedback
            >
              {dictionary.privacy}
            </Link>
          </nav>

          <div className="flex flex-col items-start md:col-span-3 md:items-end">
            <a
              className="rv-editorial-link"
              href={instagramUrl}
              target="_blank"
              rel="noreferrer"
              data-press-feedback
            >
              Instagram <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </a>
            <a
              className="rv-editorial-link"
              href={developerUrl}
              target="_blank"
              rel="noreferrer"
              data-press-feedback
            >
              aleviclop.dev <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </a>
            <a className="rv-editorial-link" href={`mailto:${contactEmail}`} data-press-feedback>
              {currentLocale === "es" ? "Correo" : "Email"}
            </a>
          </div>
        </Reveal>

        <AnimatedDivider />
        <div className="flex flex-col gap-4 py-6 text-xs leading-relaxed text-[var(--color-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Alex Vicente</p>
          <p>{copyright}</p>
          <div className="flex items-center font-mono">
            <Link
              href={localeHref("es")}
              onClick={() => changeLocale(currentLocale, "es")}
              hrefLang="es"
              lang="es"
              aria-current={currentLocale === "es" ? "page" : undefined}
              className={`inline-flex size-11 items-center justify-center ${currentLocale === "es" ? "text-accent" : "hover:text-foreground"}`}
              data-press-feedback
            >
              ES
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={localeHref("en")}
              onClick={() => changeLocale(currentLocale, "en")}
              hrefLang="en"
              lang="en"
              aria-current={currentLocale === "en" ? "page" : undefined}
              className={`inline-flex size-11 items-center justify-center ${currentLocale === "en" ? "text-accent" : "hover:text-foreground"}`}
              data-press-feedback
            >
              EN
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
