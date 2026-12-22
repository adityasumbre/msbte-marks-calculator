/**
 * Pure helpers behind the contact form: input validation, honeypot detection,
 * payload shaping and the mailto fallback URL. Kept framework-free so the same
 * rules can be unit-tested and reused by any future endpoint adapter.
 */

export const CONTACT_TOPICS = [
  { value: 'question', label: 'Website or calculator question' },
  { value: 'error', label: 'Report an error in the calculator' },
  { value: 'feedback', label: 'Feedback or suggestion' },
  { value: 'privacy', label: 'Privacy or legal enquiry' },
  { value: 'other', label: 'Something else' },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]['value'];

export const CONTACT_LIMITS = {
  nameMax: 120,
  emailMax: 254,
  messageMin: 10,
  messageMax: 5000,
} as const;

export interface ContactFormValues {
  name?: string | null;
  email?: string | null;
  topic?: string | null;
  message?: string | null;
  /** Hidden honeypot field — real users leave it empty. */
  company?: string | null;
}

export interface NormalizedContact {
  name: string;
  email: string;
  topic: ContactTopic;
  message: string;
}

export type ContactField = 'email' | 'message' | 'topic' | 'name';

export type ContactValidationResult =
  | { ok: true; honeypot: boolean; data: NormalizedContact }
  | { ok: false; errors: Partial<Record<ContactField, string>> };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= CONTACT_LIMITS.emailMax && EMAIL_PATTERN.test(trimmed);
}

export function normalizeTopic(value: string | null | undefined): ContactTopic {
  const match = CONTACT_TOPICS.find((topic) => topic.value === value);
  return match ? match.value : 'question';
}

export function topicLabel(topic: ContactTopic): string {
  return CONTACT_TOPICS.find((item) => item.value === topic)?.label ?? 'Website enquiry';
}

export function validateContactInput(values: ContactFormValues): ContactValidationResult {
  const name = (values.name ?? '').trim().slice(0, CONTACT_LIMITS.nameMax);
  const email = (values.email ?? '').trim();
  const rawTopic = (values.topic ?? '').trim();
  const message = (values.message ?? '').trim();
  const honeypot = (values.company ?? '').trim().length > 0;

  const errors: Partial<Record<ContactField, string>> = {};

  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address so we can reply.';
  }
  if (rawTopic && !CONTACT_TOPICS.some((topic) => topic.value === rawTopic)) {
    errors.topic = 'Please choose a valid topic.';
  }
  if (message.length < CONTACT_LIMITS.messageMin) {
    errors.message = 'Please describe your message in at least 10 characters.';
  } else if (message.length > CONTACT_LIMITS.messageMax) {
    errors.message = `Please keep your message under ${CONTACT_LIMITS.messageMax} characters.`;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    honeypot,
    data: { name, email, topic: normalizeTopic(rawTopic), message },
  };
}

/** JSON body sent to a configured form endpoint. */
export function buildContactPayload(data: NormalizedContact): Record<string, string> {
  return {
    name: data.name,
    email: data.email,
    topic: data.topic,
    message: data.message,
    source: 'msbte-marks-calculator',
  };
}

/** mailto: URL used when no form endpoint is configured. */
export function buildContactMailto(data: NormalizedContact, contactEmail: string): string {
  const subject = `[MSBTE Marks Calculator] ${topicLabel(data.topic)}`;
  const body = `${data.message}\n\n— ${data.name || 'A visitor'}\n${data.email}`;
  return `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
