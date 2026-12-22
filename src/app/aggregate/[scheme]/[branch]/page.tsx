import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AggregateClient } from '@/components/AggregateClient';
import { aggregatePath, getSchemeInfo, getSemesterEntries, inventory } from '@/lib/data-loader';
import type { SchemeId } from '@/types/curriculum';

interface AggregatePageProps {
  params: Promise<{ scheme: string; branch: string }>;
}

const SCHEME_IDS: SchemeId[] = ['k-scheme', 'f-scheme', 'i-scheme', 'j-scheme'];

export const dynamicParams = false;

export function generateStaticParams() {
  const seen = new Set<string>();
  const params: Array<{ scheme: string; branch: string }> = [];
  for (const dataset of inventory.meta.datasets) {
    const key = `${dataset.schemeId}:${dataset.branchId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    params.push({ scheme: dataset.schemeId, branch: dataset.branchId });
  }
  return params;
}

function resolveParams(params: { scheme: string; branch: string }) {
  const schemeId = params.scheme as SchemeId;
  if (!SCHEME_IDS.includes(schemeId)) return null;
  const entries = getSemesterEntries(schemeId, params.branch);
  if (entries.length === 0) return null;
  return { schemeId, branchId: params.branch, entries };
}

export async function generateMetadata({ params }: AggregatePageProps): Promise<Metadata> {
  const resolved = resolveParams(await params);
  if (!resolved) return { title: 'Aggregate not available' };
  const { schemeId, branchId, entries } = resolved;
  const scheme = getSchemeInfo(schemeId);
  const branch = entries[0].branch;
  const title = `${branch} — All-Semester Aggregate`;
  const description = `Combined marks aggregate for ${scheme?.name ?? 'MSBTE'} ${branch} across ${entries.length} verified semester(s). Uses marks saved on your device, weighted by official maximum marks.`;
  const path = aggregatePath(schemeId, branchId);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} · MSBTE Marks Calculator`,
      description,
      url: path,
      type: 'website',
    },
  };
}

export default async function AggregatePage({ params }: AggregatePageProps) {
  const resolved = resolveParams(await params);
  if (!resolved) notFound();
  return <AggregateClient schemeId={resolved.schemeId} branchId={resolved.branchId} />;
}
