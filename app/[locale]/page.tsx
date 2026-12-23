import { getDictionary, locales } from '@/lib/dictionary'
import type { Locale } from '@/types/dictionary'
import type { ImagesData } from '@/types/photo'
import imagesDataJson from '@/lib/images-data.json'
import { getClientImagesData } from '@/lib/images/client-data'
import { homeShareCard } from '@/lib/share-cards'
import { Footer } from '@/components/footer'
import { Hero } from '@/components/hero'
import { HeroEarlyReveal } from '@/components/hero/hero-early-reveal'
import { HomeActs } from '@/components/home/home-acts'
import { HomeDepth } from '@/components/home/home-depth'
import { HomeMotion } from '@/components/home/home-motion'
import { HomeReturnRestore } from '@/components/home/home-return-restore'
import { Navigation } from '@/components/navigation'

const imagesData = imagesDataJson as ImagesData
const clientImagesData = getClientImagesData(imagesData)

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const dict = await getDictionary(locale);

  return {
    title: { absolute: dict.seo.title },
    description: dict.seo.description,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        'es-ES': '/es',
        'en-US': '/en',
        'x-default': '/en',
      },
    },
    openGraph: {
      locale: locale === 'es' ? 'es_ES' : 'en_US',
      url: `/${locale}`,
      title: dict.seo.title,
      description: dict.seo.description,
      images: [homeShareCard(locale)],
    },
    twitter: { card: 'summary_large_image', title: dict.seo.title, description: dict.seo.description, images: [homeShareCard(locale)] },
  }
}

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const dictionary = await getDictionary(locale);
  // Server composition: only the hero, the navigation, the contact form and the
  // photograph links hydrate. Acts II to VI are static markup (see HomeActs).
  return (
    <>
      <div className="relative">
        <Navigation dictionary={dictionary.nav} currentLocale={locale} />
        <main id="main-content" tabIndex={-1} className="relative min-h-screen">
          <Hero dictionary={dictionary.hero} imagesData={clientImagesData} entryReady locale={locale} />
          <HomeActs dictionary={dictionary} locale={locale} imagesData={imagesData} />
        </main>
        <Footer currentLocale={locale} dictionary={dictionary.nav} />
      </div>
      <HomeReturnRestore locale={locale} />
      <HomeMotion />
      <HomeDepth />
      <HeroEarlyReveal />
    </>
  )
}
