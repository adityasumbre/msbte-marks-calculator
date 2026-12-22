import { describe, expect, it } from 'vitest';
import {
  CONTACT_LIMITS,
  buildContactMailto,
  buildContactPayload,
  isValidEmail,
  normalizeTopic,
  topicLabel,
  validateContactInput,
} from '@/lib/contact';
import {
  ACTIVE_SCHEME_IDS,
  findProgrammeScheme,
  getCoverageStats,
  getDatasetEntry,
  getDatasetsByScheme,
  getProgrammesForScheme,
  getSemesterEntries,
  inventory,
} from '@/lib/data-loader';
import { GUIDES, getGuide } from '@/content/guides';

describe('contact helpers', () => {
  it('accepts a valid submission and trims fields', () => {
    const result = validateContactInput({
      name: '  Aarti  ',
      email: '  aarti@example.com ',
      topic: 'error',
      message: '  The pass rule for this subject looks wrong.  ',
      company: '',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.honeypot).toBe(false);
    expect(result.data).toEqual({
      name: 'Aarti',
      email: 'aarti@example.com',
      topic: 'error',
      message: 'The pass rule for this subject looks wrong.',
    });
  });

  it('rejects an invalid email and a too-short message', () => {
    const result = validateContactInput({ email: 'not-an-email', message: 'short' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.email).toBeTruthy();
    expect(result.errors.message).toBeTruthy();
  });

  it('rejects an over-long message and an unknown topic', () => {
    const result = validateContactInput({
      email: 'student@example.com',
      topic: 'not-a-topic',
      message: 'x'.repeat(CONTACT_LIMITS.messageMax + 1),
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.topic).toBeTruthy();
    expect(result.errors.message).toBeTruthy();
  });

  it('flags the honeypot but still passes validation', () => {
    const result = validateContactInput({
      email: 'student@example.com',
      message: 'A perfectly normal looking message.',
      company: 'Spam Inc',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.honeypot).toBe(true);
  });

  it('falls back to the question topic and caps the name length', () => {
    const result = validateContactInput({
      name: 'n'.repeat(CONTACT_LIMITS.nameMax + 50),
      email: 'student@example.com',
      topic: '',
      message: 'Hello there, I have a question.',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.topic).toBe('question');
    expect(result.data.name).toHaveLength(CONTACT_LIMITS.nameMax);
    expect(normalizeTopic(undefined)).toBe('question');
  });

  it('builds a mailto link with encoded subject and body', () => {
    const url = buildContactMailto(
      { name: 'Rahul', email: 'rahul@example.com', topic: 'feedback', message: 'Nice tool & thanks' },
      'owner@example.com',
    );
    expect(url.startsWith('mailto:owner@example.com?')).toBe(true);
    expect(url).toContain(encodeURIComponent('[MSBTE Marks Calculator] Feedback or suggestion'));
    expect(url).toContain(encodeURIComponent('Nice tool & thanks'));
    expect(topicLabel('feedback')).toBe('Feedback or suggestion');
  });

  it('shapes the endpoint payload', () => {
    const payload = buildContactPayload({
      name: '',
      email: 'student@example.com',
      topic: 'question',
      message: 'How do I read my result?',
    });
    expect(payload).toEqual({
      name: '',
      email: 'student@example.com',
      topic: 'question',
      message: 'How do I read my result?',
      source: 'msbte-marks-calculator',
    });
  });

  it('validates email edge cases', () => {
    expect(isValidEmail('a@b.co')).toBe(true);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('a b@c.com')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
});

describe('data loader indexes', () => {
  it('resolves every indexed dataset and keeps its semester list sorted', () => {
    expect(inventory.meta.datasets.length).toBeGreaterThan(0);
    for (const entry of inventory.meta.datasets) {
      expect(getDatasetEntry(entry.schemeId, entry.branchId, entry.semester)).toBe(entry);
    }
    const first = inventory.meta.datasets[0];
    const entries = getSemesterEntries(first.schemeId, first.branchId);
    expect(entries.length).toBeGreaterThan(0);
    const semesters = entries.map((e) => e.semester);
    expect(semesters).toEqual([...semesters].sort((a, b) => a - b));
  });

  it('returns nothing for unknown scheme, branch or semester', () => {
    expect(getDatasetEntry('i-scheme', 'unknown-branch', 1)).toBeUndefined();
    expect(getSemesterEntries('k-scheme', 'unknown-branch')).toEqual([]);
    expect(findProgrammeScheme('k-scheme', 'unknown-branch')).toBeUndefined();
  });

  it('resolves programme-scheme pairs identically to a linear scan', () => {
    for (const programme of inventory.programmes) {
      for (const scheme of programme.schemes) {
        const resolved = findProgrammeScheme(scheme.id, programme.id);
        expect(resolved?.programme.id).toBe(programme.id);
        expect(resolved?.scheme).toBe(scheme);
      }
    }
  });

  it('groups datasets and programmes by scheme consistently', () => {
    const byScheme = getDatasetsByScheme();
    const total = Object.values(byScheme).reduce((sum, list) => sum + list.length, 0);
    expect(total).toBe(inventory.meta.datasets.length);

    for (const schemeId of ACTIVE_SCHEME_IDS) {
      const programmes = getProgrammesForScheme(schemeId);
      expect(programmes.length).toBe(inventory.meta.schemeCounts[schemeId].programmes);
    }
  });

  it('derives coverage stats from the inventory', () => {
    const coverage = getCoverageStats();
    expect(coverage.semesterDatasets).toBe(inventory.meta.stats.verifiedDatasets);
    expect(coverage.subjectsIncludingElectives).toBe(
      inventory.meta.stats.verifiedSubjectsIncludingElectiveOptions,
    );
    expect(coverage.snapshot).toBe(inventory.meta.stats.retrievedAt);
    expect(coverage.activeSchemes).toBe(ACTIVE_SCHEME_IDS.length);
    expect(getCoverageStats()).toBe(coverage);
  });
});

describe('guide registry', () => {
  it('has unique, URL-safe slugs and non-empty sections', () => {
    const slugs = GUIDES.map((guide) => guide.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const guide of GUIDES) {
      expect(guide.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(guide.sections.length).toBeGreaterThan(2);
      expect(guide.description.length).toBeGreaterThan(50);
      expect(getGuide(guide.slug)).toBe(guide);
    }
    expect(getGuide('does-not-exist')).toBeUndefined();
  });
});
