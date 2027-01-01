import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeminiGroundingContext,
  buildLocalHelpdeskAnswer,
  classifyHelpdeskIntent,
  searchHelpdeskKnowledge,
  summarizeHelpdeskLearningInsights,
  type HelpdeskLearnedQa,
  type HelpdeskQueryLog,
} from '../helpdeskEngine';
import { HELPDESK_SECTIONS } from '../../data/helpdeskKnowledgeBase';

test('HELPDESK_SECTIONS covers all 17 core modules with buttons, workflows, and screenshots', () => {
  assert.equal(HELPDESK_SECTIONS.length, 17);
  for (const section of HELPDESK_SECTIONS) {
    assert.ok(section.buttons.length >= 2, `Section ${section.id} should document its buttons`);
    assert.ok(section.workflows.length >= 1, `Section ${section.id} should include a workflow`);
    assert.ok(section.screenshots.length >= 1, `Section ${section.id} should include at least 1 screenshot`);
  }
});

test('classifyHelpdeskIntent detects feature requests, troubleshooting, button lookups, and navigation', () => {
  assert.equal(classifyHelpdeskIntent('Could you add support for Outlook calendar sync?'), 'feature_request');
  assert.equal(classifyHelpdeskIntent('The PDF export button is not working'), 'troubleshooting');
  assert.equal(classifyHelpdeskIntent('What does the Customer Visibility Toggle button do?'), 'button_lookup');
  assert.equal(classifyHelpdeskIntent('Where do I find Board Presentations?'), 'navigation');
  assert.equal(classifyHelpdeskIntent('How do I split one PO across three boilers?'), 'how_to');
});

test('searchHelpdeskKnowledge enforces RBAC role scoping and ranks relevant sections/buttons', () => {
  const adminRes = searchHelpdeskKnowledge('annual board pack pdf', { role: 'admin', currentView: 'home' });
  assert.equal(adminRes.sections[0]?.section.id, 'board-presentations');

  const engineerRes = searchHelpdeskKnowledge('annual board pack pdf', { role: 'engineer', currentView: 'engineer-workspace' });
  assert.ok(!engineerRes.sections.some((s) => s.section.id === 'board-presentations'));

  const poRes = searchHelpdeskKnowledge('multi-asset cost split purchase order', { role: 'manager' });
  assert.equal(poRes.sections[0]?.section.id, 'job-costing-pos');
  assert.ok(poRes.buttons.some((b) => b.button.id === 'btn-po-multi-split'));
});

test('buildLocalHelpdeskAnswer prioritises approved Super Admin Learned Q&As', () => {
  const learnedQas: HelpdeskLearnedQa[] = [
    {
      id: 'qa-1',
      questionPattern: 'How do we run monthly governor packs for our academy trust?',
      answer: 'Open Board Presentations in the top bar, choose Entire Estate or a specific school, then click Present Live Deck.',
      sectionId: 'board-presentations',
      keywords: ['governor', 'academy trust', 'monthly pack'],
      active: true,
      approvedBy: 'Super Admin',
      createdAt: '2026-12-30T00:00:00Z',
      updatedAt: '2026-12-30T00:00:00Z',
    },
  ];

  const ans = buildLocalHelpdeskAnswer('How do we run monthly governor packs for our academy trust?', {
    role: 'manager',
    learnedQas,
  });

  assert.equal(ans.matchedLearnedQaId, 'qa-1');
  assert.ok(ans.answer.includes('Present Live Deck'));
  assert.equal(ans.suggestedSections[0]?.id, 'board-presentations');
});

test('buildGeminiGroundingContext includes user role, matched buttons, and latest releases', () => {
  const ctx = buildGeminiGroundingContext('How does the 3-way paperwork gate work?', {
    role: 'admin',
    currentView: 'connected-hub',
  });
  assert.ok(ctx.includes('USER CONTEXT: role=admin, currentView=connected-hub'));
  assert.ok(ctx.includes('Paperwork Gate'));
  assert.ok(ctx.includes('RECENT PLATFORM RELEASES'));
});

test('summarizeHelpdeskLearningInsights aggregates helpfulness, feature requests, and hotspots', () => {
  const logs: HelpdeskQueryLog[] = [
    {
      id: 'q1',
      question: 'How do I split a PO?',
      intent: 'how_to',
      currentView: 'job-costing',
      userRole: 'manager',
      answeredBy: 'gemini',
      matchedSectionIds: ['job-costing-pos'],
      matchedButtonIds: ['btn-po-multi-split'],
      feedback: 'helpful',
      createdAt: '2026-12-30T10:00:00Z',
    },
    {
      id: 'q2',
      question: 'Please add Sage 50 CSV export',
      intent: 'feature_request',
      currentView: 'job-costing',
      userRole: 'admin',
      answeredBy: 'gemini',
      matchedSectionIds: ['data-hub-backups'],
      matchedButtonIds: [],
      feedback: 'unhelpful',
      createdAt: '2026-12-30T11:00:00Z',
    },
  ];

  const summary = summarizeHelpdeskLearningInsights(logs);
  assert.equal(summary.totalQueries, 2);
  assert.equal(summary.geminiAnsweredCount, 2);
  assert.equal(summary.helpfulRatePct, 50);
  assert.equal(summary.featureRequests.length, 1);
  assert.equal(summary.needsAttention.length, 1);
  assert.equal(summary.topViews[0]?.view, 'job-costing');
  assert.equal(summary.topViews[0]?.count, 2);
});
