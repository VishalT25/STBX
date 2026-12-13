import { useEffect } from 'react';
import { FAQ_ITEMS, SITE } from '../config/site';

export const BASE_URL = 'https://stbx.vercel.app';

interface SeoOptions {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article';
  jsonLd?: Record<string, unknown>[];
  enabled?: boolean;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function useSeo({
  title,
  description,
  path,
  type = 'website',
  jsonLd = [],
  enabled = true,
}: SeoOptions) {
  useEffect(() => {
    if (!enabled) return;
    const canonicalUrl = `${BASE_URL}${path === '/' ? '/' : path}`;
    document.title = title;

    setCanonical(canonicalUrl);
    setMetaTag('name', 'description', description);

    setMetaTag('property', 'og:type', type);
    setMetaTag('property', 'og:title', title);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:url', canonicalUrl);

    setMetaTag('name', 'twitter:title', title);
    setMetaTag('name', 'twitter:description', description);

    // Replace existing dynamic JSON-LD scripts
    document.querySelectorAll('script[data-stbx-jsonld="true"]').forEach((n) => n.remove());

    for (const schema of jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-stbx-jsonld', 'true');
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    }
  }, [title, description, path, type, jsonLd, enabled]);
}

export function getHomeJsonLd(): Record<string, unknown>[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: SITE.name,
      operatingSystem: 'iOS, iPadOS, macOS, Windows, Linux',
      applicationCategory: 'MultimediaApplication',
      softwareVersion: SITE.version,
      url: BASE_URL,
      downloadUrl: SITE.githubReleasesUrl,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      author: {
        '@type': 'Person',
        name: 'Vishal',
        url: 'https://x.com/vishalt_dev',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE.name,
      url: BASE_URL,
      sameAs: [SITE.githubRepoUrl, 'https://x.com/vishalt_dev'],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE.name,
      url: BASE_URL,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ];
}

export function getDocJsonLd(params: {
  headline: string;
  description: string;
  path: string;
  dateModified: string;
}): Record<string, unknown>[] {
  const url = `${BASE_URL}${params.path}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: params.headline,
      description: params.description,
      datePublished: params.dateModified,
      dateModified: params.dateModified,
      mainEntityOfPage: url,
      author: {
        '@type': 'Person',
        name: 'Vishal',
        url: 'https://x.com/vishalt_dev',
      },
      publisher: {
        '@type': 'Organization',
        name: SITE.name,
        url: BASE_URL,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${BASE_URL}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Documentation',
          item: `${BASE_URL}/docs`,
        },
        ...(params.path !== '/docs'
          ? [
              {
                '@type': 'ListItem',
                position: 3,
                name: params.headline,
                item: url,
              },
            ]
          : []),
      ],
    },
  ];
}
