import type { Metadata } from 'next';
import { Mail, MessageSquare, Bug, Lightbulb } from 'lucide-react';
import { PageShell } from '@/components/PageShell';
import { ContactClient } from '@/components/ContactClient';
import { CONTACT_EMAIL, CONTACT_EMAIL_CONFIGURED } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Contact MSBTE Marks Calculator for website questions, error reports and feedback. Send a message or email us directly.',
  alternates: { canonical: '/contact/' },
};

const REASONS = [
  {
    icon: MessageSquare,
    title: 'Website questions',
    body: 'Questions about how the calculator works, which schemes are supported, or how to read your result.',
  },
  {
    icon: Bug,
    title: 'Report an error',
    body: 'Found a wrong maximum mark, subject code or pass rule? Include the scheme, programme, semester and subject.',
  },
  {
    icon: Lightbulb,
    title: 'Feedback & suggestions',
    body: 'Ideas to make the tool more useful for diploma students are always welcome.',
  },
];

export default function ContactPage() {
  return (
    <PageShell
      eyebrow="Get in touch"
      title="Contact Us"
      description="Questions, error reports and feedback about MSBTE Marks Calculator are welcome. We read every message."
      breadcrumbs={[{ label: 'Contact Us' }]}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {REASONS.map((reason) => (
          <div
            key={reason.title}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
              <reason.icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">{reason.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{reason.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Mail className="h-4 w-4 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
          Email us directly
        </p>
        {CONTACT_EMAIL_CONFIGURED ? (
          <>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Email address not configured — set <code>NEXT_PUBLIC_CONTACT_EMAIL</code> to enable direct email.
          </p>
        )}
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-white">Send a message</h2>
        <ContactClient />
      </div>
    </PageShell>
  );
}
