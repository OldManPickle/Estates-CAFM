import {
  HELPDESK_SECTIONS,
  HELPDESK_SECTION_MAP,
  HELPDESK_VIEW_TO_SECTION,
  type HelpdeskButtonDoc,
  type HelpdeskRoleTag,
  type HelpdeskSectionDoc,
} from '../data/helpdeskKnowledgeBase';
import { GENERATED_RELEASE_CHANGELOG } from '../data/generatedReleaseChangelog';
import type { AppViewId } from './rbac';

export type HelpdeskQueryIntent =
  | 'how_to'
  | 'button_lookup'
  | 'troubleshooting'
  | 'feature_request'
  | 'navigation';

export interface HelpdeskLearnedQa {
  id: string;
  questionPattern: string;
  answer: string;
  sectionId?: string;
  keywords: string[];
  active: boolean;
  approvedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HelpdeskQueryLog {
  id: string;
  question: string;
  intent: HelpdeskQueryIntent;
  currentView: string;
  userRole: HelpdeskRoleTag;
  answeredBy: 'gemini' | 'local_knowledge';
  matchedSectionIds: string[];
  matchedButtonIds: string[];
  feedback?: 'helpful' | 'unhelpful';
  feedbackNote?: string;
  createdAt: string;
}

export interface HelpdeskSuggestedSection {
  id: string;
  number: string;
  title: string;
  shortTitle: string;
  viewId?: AppViewId;
  screenshotSrc?: string;
}

export interface HelpdeskSuggestedButton {
  id: string;
  label: string;
  sectionId: string;
  sectionTitle: string;
  location: string;
  action: string;
  connectsTo: string[];
  targetView?: AppViewId;
}

export interface HelpdeskAnswerResponse {
  answer: string;
  answeredBy: 'gemini' | 'local_knowledge';
  model?: string;
  intent: HelpdeskQueryIntent;
  suggestedSections: HelpdeskSuggestedSection[];
  suggestedButtons: HelpdeskSuggestedButton[];
  followUpQuestions: string[];
  matchedLearnedQaId?: string;
}

export interface HelpdeskSearchOptions {
  role?: HelpdeskRoleTag;
  currentView?: AppViewId | string;
  learnedQas?: HelpdeskLearnedQa[];
  limit?: number;
}

export interface HelpdeskSearchResult {
  sections: Array<{ section: HelpdeskSectionDoc; score: number }>;
  buttons: Array<{ button: HelpdeskButtonDoc; section: HelpdeskSectionDoc; score: number }>;
  learnedMatches: Array<{ qa: HelpdeskLearnedQa; score: number }>;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'your',
  'what',
  'where',
  'when',
  'does',
  'how',
  'can',
  'you',
  'are',
  'there',
  'have',
  'will',
  'about',
  'please',
  'help',
  'want',
  'need',
  'use',
  'using',
]);

export function tokenizeHelpdeskQuery(input: string): string[] {
  return (input || '')
    .toLowerCase()
    .replace(/[^a-z0-9£/%-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function classifyHelpdeskIntent(question: string): HelpdeskQueryIntent {
  const q = (question || '').toLowerCase().trim();
  if (
    /\b(feature request|could you add|can we add|would be nice|wish we had|missing feature|roadmap|please add|add support for|ability to)\b/.test(
      q
    )
  ) {
    return 'feature_request';
  }
  if (
    /\b(error|broken|not working|doesn't work|does not work|failed|stuck|can't see|cannot see|missing|disappeared|bug|won't load|wont load)\b/.test(
      q
    )
  ) {
    return 'troubleshooting';
  }
  if (/\b(button|icon|toggle|pill|switch|badge|what does .* do|click)\b/.test(q)) {
    return 'button_lookup';
  }
  if (/\b(where is|where do i find|how do i get to|go to|open the|locate|find the)\b/.test(q)) {
    return 'navigation';
  }
  return 'how_to';
}

export function isRoleAllowed(
  allowedRoles: HelpdeskRoleTag[],
  role?: HelpdeskRoleTag
): boolean {
  if (!role || role === 'super_admin') return true;
  if (role === 'admin') return allowedRoles.includes('admin') || allowedRoles.includes('manager');
  return allowedRoles.includes(role);
}

function scoreTextMatch(haystack: string, tokens: string[], normalizedQuery: string): number {
  if (!haystack) return 0;
  const lower = haystack.toLowerCase();
  let score = 0;
  if (normalizedQuery.length >= 4 && lower.includes(normalizedQuery)) {
    score += 18;
  }
  for (const token of tokens) {
    if (lower.includes(token)) {
      score += token.length >= 5 ? 5 : 3;
    }
  }
  return score;
}

export function searchHelpdeskKnowledge(
  query: string,
  opts: HelpdeskSearchOptions = {}
): HelpdeskSearchResult {
  const { role, currentView, learnedQas = [], limit = 5 } = opts;
  const normalizedQuery = (query || '').toLowerCase().trim();
  const tokens = tokenizeHelpdeskQuery(query);
  const currentSectionId = currentView
    ? HELPDESK_VIEW_TO_SECTION[currentView as AppViewId]
    : undefined;

  // 1. Score Approved Learned Q&As
  const learnedMatches = learnedQas
    .filter((qa) => qa.active)
    .map((qa) => {
      const combined = `${qa.questionPattern} ${qa.keywords.join(' ')} ${qa.answer}`;
      const score =
        scoreTextMatch(qa.questionPattern, tokens, normalizedQuery) * 1.8 +
        scoreTextMatch(qa.keywords.join(' '), tokens, normalizedQuery) * 1.5 +
        scoreTextMatch(combined, tokens, normalizedQuery) * 0.4;
      return { qa, score };
    })
    .filter((item) => item.score >= 8)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  // 2. Score Sections
  const sections = HELPDESK_SECTIONS.filter((section) => isRoleAllowed(section.roles, role))
    .map((section) => {
      const titleScore = scoreTextMatch(
        `${section.title} ${section.shortTitle}`,
        tokens,
        normalizedQuery
      ) * 2.2;
      const keywordScore = scoreTextMatch(section.keywords.join(' '), tokens, normalizedQuery) * 1.8;
      const summaryScore = scoreTextMatch(
        `${section.summary} ${section.purpose}`,
        tokens,
        normalizedQuery
      );
      const workflowScore = scoreTextMatch(
        section.workflows.map((w) => `${w.title} ${w.outcome} ${w.steps.join(' ')}`).join(' '),
        tokens,
        normalizedQuery
      ) * 0.8;
      const buttonScore = scoreTextMatch(
        section.buttons.map((b) => `${b.label} ${b.action} ${b.connectsTo.join(' ')}`).join(' '),
        tokens,
        normalizedQuery
      ) * 0.7;
      const contextBoost = currentSectionId && section.id === currentSectionId ? 3 : 0;
      const score = titleScore + keywordScore + summaryScore + workflowScore + buttonScore + contextBoost;
      return { section, score };
    })
    .filter((item) => item.score > 3 || tokens.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  // 3. Score Individual Buttons
  const buttons: Array<{ button: HelpdeskButtonDoc; section: HelpdeskSectionDoc; score: number }> =
    [];
  for (const section of HELPDESK_SECTIONS) {
    if (!isRoleAllowed(section.roles, role)) continue;
    for (const button of section.buttons) {
      if (!isRoleAllowed(button.roles, role)) continue;
      const labelScore = scoreTextMatch(button.label, tokens, normalizedQuery) * 2.5;
      const actionScore = scoreTextMatch(
        `${button.location} ${button.action} ${button.connectsTo.join(' ')}`,
        tokens,
        normalizedQuery
      );
      const sectionBonus = scoreTextMatch(section.keywords.join(' '), tokens, normalizedQuery) * 0.4;
      const contextBoost = currentSectionId && section.id === currentSectionId ? 2 : 0;
      const score = labelScore + actionScore + sectionBonus + contextBoost;
      if (score >= 5) {
        buttons.push({ button, section, score });
      }
    }
  }
  buttons.sort((a, b) => b.score - a.score);

  return {
    sections,
    buttons: buttons.slice(0, limit),
    learnedMatches,
  };
}

/**
 * Builds a concise, grounded prompt packet for server-side Gemini calls.
 * Automatically merges:
 * - Approved Super Admin Learned Q&As
 * - Top matching Helpdesk sections, buttons, connections & workflows
 * - Latest software releases from GENERATED_RELEASE_CHANGELOG
 */
export function buildGeminiGroundingContext(
  question: string,
  opts: HelpdeskSearchOptions = {}
): string {
  const { role = 'admin', currentView = 'home', learnedQas = [] } = opts;
  const search = searchHelpdeskKnowledge(question, {
    role,
    currentView,
    learnedQas,
    limit: 4,
  });

  const parts: string[] = [];
  parts.push(`USER CONTEXT: role=${role}, currentView=${currentView}`);

  if (search.learnedMatches.length > 0) {
    parts.push('--- APPROVED TEAM KNOWLEDGE (HIGHEST PRIORITY) ---');
    for (const { qa } of search.learnedMatches) {
      parts.push(`Q: ${qa.questionPattern}\nA: ${qa.answer}`);
    }
  }

  const sectionsToInclude =
    search.sections.length > 0
      ? search.sections.map((s) => s.section)
      : HELPDESK_SECTIONS.slice(0, 3);

  parts.push('--- ESTATES CAFM HELPDESK KNOWLEDGE BASE ---');
  for (const s of sectionsToInclude) {
    parts.push(
      `## [${s.number}] ${s.title} (sectionId=${s.id}, viewId=${s.viewId || 'n/a'}, roles=${s.roles.join(',')})`
    );
    parts.push(`Summary: ${s.summary}`);
    parts.push('Buttons & Actions:');
    for (const b of s.buttons.filter((btn) => isRoleAllowed(btn.roles, role))) {
      parts.push(
        `- "${b.label}" [${b.location}]: ${b.action} -> Connects to: ${b.connectsTo.join(', ')}`
      );
    }
    if (s.workflows.length > 0) {
      parts.push('Workflows:');
      for (const w of s.workflows) {
        parts.push(`- ${w.title} (${w.outcome}): ${w.steps.join(' -> ')}`);
      }
    }
    if (s.tips.length > 0) {
      parts.push(`Guardrails/Tips: ${s.tips.join(' | ')}`);
    }
  }

  if (search.buttons.length > 0) {
    parts.push('--- TOP MATCHING BUTTONS ---');
    for (const { button, section } of search.buttons.slice(0, 5)) {
      parts.push(
        `- "${button.label}" in ${section.shortTitle} (${button.location}): ${button.action} [Connects to: ${button.connectsTo.join(', ')}]`
      );
    }
  }

  const latestReleases = GENERATED_RELEASE_CHANGELOG.slice(0, 6);
  if (latestReleases.length > 0) {
    parts.push('--- RECENT PLATFORM RELEASES (AUTO-SYNCED) ---');
    for (const rel of latestReleases) {
      parts.push(`- ${rel.version} (${rel.date}): ${rel.title} — ${rel.summary}`);
    }
  }

  return parts.join('\n');
}

export function buildLocalHelpdeskAnswer(
  question: string,
  opts: HelpdeskSearchOptions = {}
): HelpdeskAnswerResponse {
  const { role = 'admin', currentView = 'home', learnedQas = [] } = opts;
  const intent = classifyHelpdeskIntent(question);
  const search = searchHelpdeskKnowledge(question, {
    role,
    currentView,
    learnedQas,
    limit: 4,
  });

  const suggestedSections: HelpdeskSuggestedSection[] = search.sections.slice(0, 3).map(({ section }) => ({
    id: section.id,
    number: section.number,
    title: section.title,
    shortTitle: section.shortTitle,
    viewId: section.viewId,
    screenshotSrc: section.screenshots[0]?.src,
  }));

  const suggestedButtons: HelpdeskSuggestedButton[] = search.buttons.slice(0, 4).map(({ button, section }) => ({
    id: button.id,
    label: button.label,
    sectionId: section.id,
    sectionTitle: section.shortTitle,
    location: button.location,
    action: button.action,
    connectsTo: button.connectsTo,
    targetView: button.targetView || section.viewId,
  }));

  // Strong approved learned Q&A match takes precedence
  if (search.learnedMatches.length > 0 && search.learnedMatches[0].score >= 16) {
    const bestQa = search.learnedMatches[0].qa;
    const linkedSec = bestQa.sectionId ? HELPDESK_SECTION_MAP[bestQa.sectionId] : undefined;
    if (linkedSec && !suggestedSections.some((s) => s.id === linkedSec.id)) {
      suggestedSections.unshift({
        id: linkedSec.id,
        number: linkedSec.number,
        title: linkedSec.title,
        shortTitle: linkedSec.shortTitle,
        viewId: linkedSec.viewId,
        screenshotSrc: linkedSec.screenshots[0]?.src,
      });
    }
    return {
      answer: bestQa.answer,
      answeredBy: 'local_knowledge',
      intent,
      suggestedSections: suggestedSections.slice(0, 3),
      suggestedButtons,
      followUpQuestions: buildFollowUpQuestions(suggestedSections[0]?.id, role),
      matchedLearnedQaId: bestQa.id,
    };
  }

  if (search.sections.length === 0 && search.buttons.length === 0) {
    const fallbackNote =
      intent === 'feature_request'
        ? 'I have logged your feature suggestion so the Estates CAFM platform team can review what users are asking for.'
        : 'I could not find an exact button match for that phrase in your role’s modules, so here is how you can explore the full Helpdesk.';
    return {
      answer: `${fallbackNote}\n\nTry searching with a module name such as **Asset 360°**, **PPM Schedule**, **Reactive & Callouts**, **Job Costing & POs**, **Board Presentations**, **Certificate Vault**, or **Contractors & Magic Links**, or open the full Helpdesk visual directory to browse every button with screenshots.`,
      answeredBy: 'local_knowledge',
      intent,
      suggestedSections: HELPDESK_SECTIONS.filter((s) => isRoleAllowed(s.roles, role))
        .slice(0, 3)
        .map((section) => ({
          id: section.id,
          number: section.number,
          title: section.title,
          shortTitle: section.shortTitle,
          viewId: section.viewId,
          screenshotSrc: section.screenshots[0]?.src,
        })),
      suggestedButtons: [],
      followUpQuestions: buildFollowUpQuestions(undefined, role),
    };
  }

  const topSection = search.sections[0]?.section;
  const lines: string[] = [];

  if (intent === 'feature_request') {
    lines.push(
      `Thanks — your suggestion has been recorded for the Estates CAFM product team. Here is the closest existing capability already available in **${topSection?.shortTitle || 'Estates CAFM'}**:`
    );
  } else if (topSection) {
    lines.push(`**${topSection.title}** — ${topSection.summary}`);
  }

  if (suggestedButtons.length > 0) {
    lines.push('\n**Key buttons & where they connect:**');
    for (const btn of suggestedButtons.slice(0, 3)) {
      lines.push(
        `• **${btn.label}** (*${btn.location}*): ${btn.action} Connects to: ${btn.connectsTo.join(', ')}.`
      );
    }
  }

  if (topSection && topSection.workflows.length > 0) {
    const wf = topSection.workflows[0];
    lines.push(`\n**Recommended workflow — ${wf.title}:**`);
    wf.steps.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step}`);
    });
  }

  return {
    answer: lines.join('\n'),
    answeredBy: 'local_knowledge',
    intent,
    suggestedSections,
    suggestedButtons,
    followUpQuestions: buildFollowUpQuestions(topSection?.id, role),
  };
}

function buildFollowUpQuestions(sectionId: string | undefined, role: HelpdeskRoleTag): string[] {
  if (role === 'engineer') {
    return [
      'How does the offline Pending Sync queue work in plant rooms?',
      'How do I complete a PPM checklist and flag a failed asset?',
      'How do I claim an Open Pool job on mobile?',
    ];
  }
  if (role === 'standard_user') {
    return [
      'How do I report a fault using a QR sticker?',
      'Where do I track the status of my open requests?',
      'How do I confirm if a completed repair fixed the issue?',
    ];
  }
  switch (sectionId) {
    case 'board-presentations':
      return [
        'How do I switch between Monthly and Yearly (Annual) Board Packs?',
        'What keyboard shortcuts work during a live 16:9 board presentation?',
        'How do I download the Annual 16:9 PDF deck?',
      ];
    case 'job-costing-pos':
      return [
        'How do I split one Purchase Order across multiple assets?',
        'How does the Customer Visibility Toggle hide internal margins?',
        'How do I convert a contractor quote into a Purchase Order?',
      ];
    case 'connected-hub':
      return [
        'How does the 3-Way Paperwork Gate check RAMS, CERT, PO, and INV?',
        'How do Hover-Peek Cards work across modules?',
        'How do I trace all assets linked to one PO?',
      ];
    default:
      return [
        'How do I switch Board Presentations to Yearly (Annual) mode?',
        'How do I invite a contractor via zero-login Magic Link?',
        'How do I restore one of our 3 rolling cloud backups?',
      ];
  }
}

export interface HelpdeskLearningInsightsSummary {
  totalQueries: number;
  geminiAnsweredCount: number;
  helpfulCount: number;
  unhelpfulCount: number;
  helpfulRatePct: number;
  intentBreakdown: Record<HelpdeskQueryIntent, number>;
  topViews: Array<{ view: string; count: number }>;
  featureRequests: HelpdeskQueryLog[];
  needsAttention: HelpdeskQueryLog[];
}

export function summarizeHelpdeskLearningInsights(
  logs: HelpdeskQueryLog[]
): HelpdeskLearningInsightsSummary {
  const intentBreakdown: Record<HelpdeskQueryIntent, number> = {
    how_to: 0,
    button_lookup: 0,
    troubleshooting: 0,
    feature_request: 0,
    navigation: 0,
  };
  const viewCounts = new Map<string, number>();
  let geminiAnsweredCount = 0;
  let helpfulCount = 0;
  let unhelpfulCount = 0;

  for (const log of logs) {
    if (log.intent in intentBreakdown) {
      intentBreakdown[log.intent] += 1;
    }
    if (log.answeredBy === 'gemini') geminiAnsweredCount += 1;
    if (log.feedback === 'helpful') helpfulCount += 1;
    if (log.feedback === 'unhelpful') unhelpfulCount += 1;
    const viewKey = log.currentView || 'home';
    viewCounts.set(viewKey, (viewCounts.get(viewKey) || 0) + 1);
  }

  const ratedTotal = helpfulCount + unhelpfulCount;
  const helpfulRatePct = ratedTotal > 0 ? Math.round((helpfulCount / ratedTotal) * 100) : 100;

  const topViews = Array.from(viewCounts.entries())
    .map(([view, count]) => ({ view, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const featureRequests = logs.filter((l) => l.intent === 'feature_request').slice(0, 20);
  const needsAttention = logs
    .filter((l) => l.feedback === 'unhelpful' || l.matchedSectionIds.length === 0)
    .slice(0, 20);

  return {
    totalQueries: logs.length,
    geminiAnsweredCount,
    helpfulCount,
    unhelpfulCount,
    helpfulRatePct,
    intentBreakdown,
    topViews,
    featureRequests,
    needsAttention,
  };
}
