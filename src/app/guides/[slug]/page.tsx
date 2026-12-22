import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Info } from 'lucide-react';
import { PageShell } from '@/components/PageShell';
import { AdSlot } from '@/components/ads/AdSlot';
import { ADSENSE_SLOT, getSiteUrl } from '@/lib/site';
import { GUIDES, getGuide, type GuideSection } from '@/content/guides';

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  return {
    title: guide.metaTitle,
    description: guide.description,
    alternates: { canonical: `/guides/${guide.slug}/` },
    openGraph: {
      title: guide.metaTitle,
      description: guide.description,
      type: 'article',
    },
  };
}

function Section({ section }: { section: GuideSection }) {
  return (
    <section>
      {section.heading ? <h2>{section.heading}</h2> : null}
      {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {section.callout ? (
        <p className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 font-semibold text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
          <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{section.callout}</span>
        </p>
      ) : null}
      {section.bullets ? (
        <ul>
          {section.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
      {section.table ? (
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {section.table.head.map((cell) => (
                  <th key={cell} scope="col">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.table.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();

  const related = GUIDES.filter((item) => item.slug !== guide.slug).slice(0, 3);
  const siteUrl = getSiteUrl();
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    inLanguage: 'en',
    mainEntityOfPage: `${siteUrl}/guides/${guide.slug}/`,
    author: { '@type': 'Organization', name: 'MSBTE Marks Calculator', url: `${siteUrl}/` },
    publisher: { '@type': 'Organization', name: 'MSBTE Marks Calculator', url: `${siteUrl}/` },
  };

  return (
    <PageShell
      eyebrow="MSBTE Guide"
      title={guide.title}
      description={guide.excerpt}
      breadcrumbs={[{ label: 'Guides', href: '/guides/' }, { label: guide.title }]}
      updated={guide.updated}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }} />
      {guide.sections.map((section, index) => (
        <Section key={index} section={section} />
      ))}

      <div className="not-prose mt-8 flex flex-wrap gap-2.5 border-t border-slate-200 pt-5 dark:border-slate-800">
        <Link href="/guides/" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All guides
        </Link>
        <Link href="/#programmes" className="btn-primary">
          Open the calculator
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <section className="mt-8">
        <h2>Related guides</h2>
        <ul>
          {related.map((item) => (
            <li key={item.slug}>
              <Link href={`/guides/${item.slug}/`}>{item.title}</Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="not-prose">
        <AdSlot slot={ADSENSE_SLOT} label="Advertisement" />
      </div>
    </PageShell>
  );
}
