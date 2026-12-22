'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { CONTACT_EMAIL, CONTACT_EMAIL_CONFIGURED, CONTACT_ENDPOINT } from '@/lib/site';
import {
  CONTACT_LIMITS,
  CONTACT_TOPICS,
  buildContactMailto,
  buildContactPayload,
  validateContactInput,
} from '@/lib/contact';

type Status = 'idle' | 'sending' | 'success' | 'error';

export function ContactClient() {
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const form = event.currentTarget;
    const data = new FormData(form);
    const result = validateContactInput({
      name: data.get('name') as string | null,
      email: data.get('email') as string | null,
      topic: data.get('topic') as string | null,
      message: data.get('message') as string | null,
      company: data.get('company') as string | null,
    });

    if (!result.ok) {
      setStatus('error');
      setError(result.errors.email ?? result.errors.topic ?? result.errors.message ?? 'Please check the form and try again.');
      return;
    }

    if (result.honeypot) {
      // Silently accept to avoid tipping off bots.
      setStatus('success');
      form.reset();
      return;
    }

    const { data: contact } = result;

    if (!CONTACT_ENDPOINT) {
      if (!CONTACT_EMAIL_CONFIGURED) {
        // No backend and no real inbox: be honest instead of pretending the
        // message was sent or opening a mailto to an empty address.
        setStatus('error');
        setError('This site is not configured to receive messages yet. Please contact us using the email address shown above once it is configured.');
        return;
      }
      // No form backend configured: hand off to the visitor's mail app.
      window.location.href = buildContactMailto(contact, CONTACT_EMAIL);
      setStatus('success');
      return;
    }

    setStatus('sending');
    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(buildContactPayload(contact)),
      });
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      setStatus('success');
      form.reset();
    } catch {
      setStatus('error');
      setError('Your message could not be sent right now. Please email us directly using the address on this page.');
    }
  }

  if (status === 'success') {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
        <p className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          Thank you — your message is ready.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-emerald-900/90 dark:text-emerald-200/90">
          {CONTACT_ENDPOINT
            ? 'We have received your message and will reply to the email address you provided.'
            : 'Your email application should now open with the message pre-filled. Please review it and press Send to deliver it to us.'}
        </p>
        <button
          type="button"
          onClick={() => setStatus('idle')}
          className="btn-secondary mt-4"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
            Your name <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={CONTACT_LIMITS.nameMax}
            className="field"
            placeholder="How should we address you?"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
            Email address <span className="text-rose-500">*</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="field"
            placeholder="you@example.com"
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-topic" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
          What is this about? <span className="text-rose-500">*</span>
        </label>
        <select id="contact-topic" name="topic" className="field" defaultValue="question" required>
          {CONTACT_TOPICS.map((topic) => (
            <option key={topic.value} value={topic.value}>
              {topic.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
          Message <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={6}
          minLength={CONTACT_LIMITS.messageMin}
          maxLength={CONTACT_LIMITS.messageMax}
          className="field h-auto min-h-[140px] resize-y py-2.5 font-normal"
          placeholder="Describe your question, the error you found, or your feedback. For error reports, include the scheme, programme, semester and subject."
        />
      </div>

      {/* Honeypot — hidden from real users, catches naive bots. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-company">Company</label>
        <input id="contact-company" name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {status === 'error' && error ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={status === 'sending'} className="btn-primary">
          {status === 'sending' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {status === 'sending' ? 'Sending…' : 'Send message'}
        </button>
        {CONTACT_EMAIL_CONFIGURED ? (
          <a href={`mailto:${CONTACT_EMAIL}`} className="btn-secondary">
            <Mail className="h-4 w-4" aria-hidden="true" />
            Email instead
          </a>
        ) : null}
      </div>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        We use your message only to reply to you. See our <Link href="/privacy-policy/">Privacy Policy</Link>.
      </p>
    </form>
  );
}
