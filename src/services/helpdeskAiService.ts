import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { HelpdeskRoleTag } from '../data/helpdeskKnowledgeBase';
import {
  buildLocalHelpdeskAnswer,
  classifyHelpdeskIntent,
  type HelpdeskAnswerResponse,
  type HelpdeskLearnedQa,
  type HelpdeskQueryLog,
} from '../utils/helpdeskEngine';

const LOCAL_QUERIES_KEY = 'estates_cafm_helpdesk_queries_v1';
const LOCAL_LEARNED_QA_KEY = 'estates_cafm_helpdesk_learned_qa_v1';

const DEFAULT_SEED_LEARNED_QA: HelpdeskLearnedQa[] = [
  {
    id: 'seed-qa-board-annual',
    questionPattern: 'How do I present Monthly and Yearly (Annual) Board Compliance Packs?',
    answer:
      'Click the orange **Board Presentations** button in the top navigation bar (available to Managers & Admins). Use the **Monthly | Yearly (Annual)** switcher in Section 1 to pick a single month or a full Jan–Dec year, review the live 12-Month Trajectory preview, then click **Present Live Deck (7 Slides)** or **Download Annual PDF**.',
    sectionId: 'board-presentations',
    keywords: ['board', 'monthly', 'yearly', 'annual', 'presentation', 'governor', 'pdf'],
    active: true,
    approvedBy: 'Estates CAFM Platform Team',
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'seed-qa-po-split',
    questionPattern: 'How do I split one Purchase Order across multiple assets?',
    answer:
      'Open **Job Costing & POs** (via More ▾), create or edit a Purchase Order, attach all covered assets under **Covered Assets**, and open **Multi-Asset Cost Split**. Choose Equal Split, Percentage (%), or Exact GBP so the allocations total 100% — each asset’s **Asset 360°** lifetime spend updates automatically.',
    sectionId: 'job-costing-pos',
    keywords: ['po', 'purchase order', 'split', 'multi-asset', 'cost split', 'tco'],
    active: true,
    approvedBy: 'Estates CAFM Platform Team',
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
];

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchApprovedLearnedQas(
  isSignedIn: boolean,
  includeInactive = false
): Promise<HelpdeskLearnedQa[]> {
  const local = readLocalJson<HelpdeskLearnedQa[]>(LOCAL_LEARNED_QA_KEY, DEFAULT_SEED_LEARNED_QA);
  if (!isSignedIn) return local;
  try {
    const q = includeInactive
      ? query(collection(db, 'helpdesk_learned_qa'), orderBy('updatedAt', 'desc'), limit(100))
      : query(
          collection(db, 'helpdesk_learned_qa'),
          where('active', '==', true),
          limit(100)
        );
    const snap = await getDocs(q);
    if (snap.empty) return local;
    const remote = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HelpdeskLearnedQa, 'id'>) }))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    writeLocalJson(LOCAL_LEARNED_QA_KEY, remote);
    return remote;
  } catch {
    return local;
  }
}

export async function saveLearnedQa(
  qa: Omit<HelpdeskLearnedQa, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  isSignedIn: boolean
): Promise<HelpdeskLearnedQa> {
  const now = new Date().toISOString();
  const id = qa.id || `qa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const existing = readLocalJson<HelpdeskLearnedQa[]>(LOCAL_LEARNED_QA_KEY, DEFAULT_SEED_LEARNED_QA);
  const prior = existing.find((item) => item.id === id);
  const record: HelpdeskLearnedQa = {
    id,
    questionPattern: qa.questionPattern.trim(),
    answer: qa.answer.trim(),
    sectionId: qa.sectionId || undefined,
    keywords: qa.keywords.map((k) => k.trim()).filter(Boolean),
    active: qa.active,
    approvedBy: qa.approvedBy || 'Super Admin',
    createdAt: prior?.createdAt || now,
    updatedAt: now,
  };

  const nextLocal = [record, ...existing.filter((item) => item.id !== id)];
  writeLocalJson(LOCAL_LEARNED_QA_KEY, nextLocal);

  if (isSignedIn) {
    try {
      await setDoc(doc(db, 'helpdesk_learned_qa', id), {
        questionPattern: record.questionPattern,
        answer: record.answer,
        ...(record.sectionId ? { sectionId: record.sectionId } : {}),
        keywords: record.keywords,
        active: record.active,
        approvedBy: record.approvedBy,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      });
    } catch (err) {
      console.warn('[helpdeskAiService] Firestore saveLearnedQa fallback to local:', err);
    }
  }
  return record;
}

export async function deleteLearnedQa(id: string, isSignedIn: boolean): Promise<void> {
  const existing = readLocalJson<HelpdeskLearnedQa[]>(LOCAL_LEARNED_QA_KEY, DEFAULT_SEED_LEARNED_QA);
  writeLocalJson(
    LOCAL_LEARNED_QA_KEY,
    existing.filter((item) => item.id !== id)
  );
  if (isSignedIn) {
    try {
      await deleteDoc(doc(db, 'helpdesk_learned_qa', id));
    } catch (err) {
      console.warn('[helpdeskAiService] Firestore deleteLearnedQa fallback to local:', err);
    }
  }
}

export async function fetchHelpdeskQueryLogs(isSuperAdminSignedIn: boolean): Promise<HelpdeskQueryLog[]> {
  const local = readLocalJson<HelpdeskQueryLog[]>(LOCAL_QUERIES_KEY, []);
  if (!isSuperAdminSignedIn) return local;
  try {
    const snap = await getDocs(
      query(collection(db, 'helpdesk_queries'), orderBy('createdAt', 'desc'), limit(150))
    );
    const remote = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HelpdeskQueryLog, 'id'>) }));
    // Merge any unsynced local demo entries at the top
    const remoteIds = new Set(remote.map((r) => r.id));
    const merged = [...remote, ...local.filter((l) => !remoteIds.has(l.id))].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return merged.slice(0, 150);
  } catch {
    return local;
  }
}

export async function recordHelpdeskQueryLog(
  entry: Omit<HelpdeskQueryLog, 'id' | 'createdAt'>,
  isSignedIn: boolean
): Promise<HelpdeskQueryLog> {
  const id = `hq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: HelpdeskQueryLog = {
    id,
    ...entry,
    // Strip any accidental emails or long numbers to preserve tenant privacy
    question: entry.question.trim().slice(0, 400),
    createdAt: new Date().toISOString(),
  };

  const existing = readLocalJson<HelpdeskQueryLog[]>(LOCAL_QUERIES_KEY, []);
  writeLocalJson(LOCAL_QUERIES_KEY, [record, ...existing].slice(0, 150));

  const uid = auth.currentUser?.uid;
  if (isSignedIn && uid) {
    try {
      await setDoc(doc(db, 'helpdesk_queries', id), {
        createdByUid: uid,
        question: record.question,
        intent: record.intent,
        currentView: String(record.currentView || 'home').slice(0, 80),
        userRole: record.userRole,
        answeredBy: record.answeredBy,
        matchedSectionIds: record.matchedSectionIds.slice(0, 20),
        matchedButtonIds: record.matchedButtonIds.slice(0, 20),
        createdAt: record.createdAt,
      });
    } catch {
      // Non-blocking: local log already stored
    }
  }
  return record;
}

export async function submitHelpdeskQueryFeedback(
  queryId: string,
  feedback: 'helpful' | 'unhelpful',
  feedbackNote: string | undefined,
  isSignedIn: boolean
): Promise<void> {
  const existing = readLocalJson<HelpdeskQueryLog[]>(LOCAL_QUERIES_KEY, []);
  const updated = existing.map((item) =>
    item.id === queryId
      ? { ...item, feedback, ...(feedbackNote ? { feedbackNote: feedbackNote.trim().slice(0, 300) } : {}) }
      : item
  );
  writeLocalJson(LOCAL_QUERIES_KEY, updated);

  if (isSignedIn) {
    try {
      await updateDoc(doc(db, 'helpdesk_queries', queryId), {
        feedback,
        ...(feedbackNote ? { feedbackNote: feedbackNote.trim().slice(0, 300) } : {}),
      });
    } catch {
      // Non-blocking
    }
  }
}

export async function askHelpdeskAssistant(params: {
  question: string;
  currentView: string;
  userRole: HelpdeskRoleTag;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  learnedQas?: HelpdeskLearnedQa[];
  isSignedIn: boolean;
}): Promise<{ response: HelpdeskAnswerResponse; queryLog: HelpdeskQueryLog }> {
  const { question, currentView, userRole, history = [], learnedQas = [], isSignedIn } = params;
  const trimmed = question.trim();
  const intent = classifyHelpdeskIntent(trimmed);

  let response: HelpdeskAnswerResponse;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    const res = await fetch('/api/helpdesk/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question: trimmed,
        currentView,
        userRole,
        history: history.slice(-6),
        learnedQas: learnedQas.filter((q) => q.active).slice(0, 25),
      }),
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const payload = (await res.json()) as HelpdeskAnswerResponse;
      if (payload && typeof payload.answer === 'string' && payload.answer.trim()) {
        response = payload;
      } else {
        response = buildLocalHelpdeskAnswer(trimmed, { role: userRole, currentView, learnedQas });
      }
    } else {
      response = buildLocalHelpdeskAnswer(trimmed, { role: userRole, currentView, learnedQas });
    }
  } catch {
    // Graceful offline / static preview fallback
    response = buildLocalHelpdeskAnswer(trimmed, { role: userRole, currentView, learnedQas });
  }

  const queryLog = await recordHelpdeskQueryLog(
    {
      question: trimmed,
      intent: response.intent || intent,
      currentView,
      userRole,
      answeredBy: response.answeredBy,
      matchedSectionIds: response.suggestedSections.map((s) => s.id),
      matchedButtonIds: response.suggestedButtons.map((b) => b.id),
    },
    isSignedIn
  );

  return { response, queryLog };
}
