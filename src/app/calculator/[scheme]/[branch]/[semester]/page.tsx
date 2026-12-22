import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalculatorClient } from '@/components/calculator/CalculatorClient';
import { getDatasetEntry, getSchemeInfo, inventory } from '@/lib/data-loader';
import type { SchemeId } from '@/types/curriculum';

interface CalculatorPageProps {
  params: Promise<{ scheme: string; branch: string; semester: string }>;
}

const SCHEME_IDS: SchemeId[] = ['k-scheme', 'f-scheme', 'i-scheme', 'j-scheme'];

export const dynamicParams = false;

export function generateStaticParams() {
  return inventory.meta.datasets.map((dataset) => ({
    scheme: dataset.schemeId,
    branch: dataset.branchId,
    semester: `semester-${dataset.semester}`,
  }));
}

function resolveParams(params: { scheme: string; branch: string; semester: string }) {
  const schemeId = params.scheme as SchemeId;
  if (!SCHEME_IDS.includes(schemeId)) return null;
  const match = /^semester-(\d+)$/.exec(params.semester);
  if (!match) return null;
  const semester = Number(match[1]);
  const entry = getDatasetEntry(schemeId, params.branch, semester);
  if (!entry) return null;
  return { schemeId, branchId: params.branch, semester, entry };
}

export async function generateMetadata({ params }: CalculatorPageProps): Promise<Metadata> {
  const resolved = resolveParams(await params);
  if (!resolved) return { title: 'Semester not available' };
  const { schemeId, semester, entry } = resolved;
  const scheme = getSchemeInfo(schemeId);
  const title = `${entry.branch} Semester ${semester} Marks Calculator`;
  const description = `Calculate ${scheme?.name ?? 'MSBTE'} ${entry.branch} (${entry.branchCode}) Semester ${semester} marks from the verified official MSBTE scheme table — ${entry.compulsory} compulsory subject(s), ${entry.totalMaximumMarks} maximum marks. Official subject pass rules, “What Do I Need?” target mode, PDF/image export and WhatsApp share.`;
  const path = `/calculator/${schemeId}/${entry.branchId}/semester-${semester}/`;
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

export default async function CalculatorPage({ params }: CalculatorPageProps) {
  const resolved = resolveParams(await params);
  if (!resolved) notFound();
  return (
    <CalculatorClient
      schemeId={resolved.schemeId}
      branchId={resolved.branchId}
      semester={resolved.semester}
    />
  );
}
