import { useState, useEffect, useCallback, useRef } from 'react';
import {
  HelpdeskAskHistoryItem,
  HelpdeskCategoryId,
  HelpdeskMessage,
  HelpdeskSession,
  KnowledgeBaseArticle,
} from '../types/helpdesk';
import {
  askHelpdeskAI,
  deleteHelpdeskSession,
  generateHelpdeskId,
  loadHelpdeskMessages,
  loadHelpdeskSessions,
  persistHelpdeskTurn,
  persistMessageConfirmationState,
} from '../services/helpdeskService';

export type HelpdeskDrawerTab = 'chat' | 'kb' | 'history';
export type HelpdeskFullMode = 'chat' | 'kb';

interface UseHelpdeskOptions {
  ownerUid: string | null;
  isDemoMode: boolean;
  activeView: string;
}

export function useHelpdesk({ ownerUid, isDemoMode, activeView }: UseHelpdeskOptions) {
  const [sessions, setSessions] = useState<HelpdeskSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<HelpdeskMessage[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<{
    text: string;
    confirmationAction?: 'confirm' | 'refine' | null;
    categoryOverride?: HelpdeskCategoryId | null;
  } | null>(null);

  // Navigation & UI state shared between floating drawer and full Helpdesk tab
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<HelpdeskDrawerTab>('chat');
  const [fullViewMode, setFullViewMode] = useState<HelpdeskFullMode>('chat');
  const [selectedCategory, setSelectedCategory] = useState<HelpdeskCategoryId | 'all'>('all');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [kbSearchQuery, setKbSearchQuery] = useState('');
  const [draftInput, setDraftInput] = useState('');

  // Keep latest state in refs for async callbacks
  const sessionsRef = useRef<HelpdeskSession[]>(sessions);
  sessionsRef.current = sessions;
  const messagesRef = useRef<HelpdeskMessage[]>(messages);
  messagesRef.current = messages;
  const activeSessionIdRef = useRef<string | null>(activeSessionId);
  activeSessionIdRef.current = activeSessionId;

  // Load saved conversations whenever account or demo mode changes
  useEffect(() => {
    let cancelled = false;
    setIsLoadingSessions(true);
    setActiveSessionId(null);
    setMessages([]);
    setError(null);
    setLastFailedPrompt(null);

    loadHelpdeskSessions(ownerUid, isDemoMode)
      .then((loaded) => {
        if (!cancelled) {
          setSessions(loaded);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingSessions(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [ownerUid, isDemoMode]);

  const selectSession = useCallback(
    async (sessionId: string) => {
      setActiveSessionId(sessionId);
      setDrawerTab('chat');
      setFullViewMode('chat');
      setError(null);
      setLastFailedPrompt(null);
      setIsLoadingMessages(true);

      try {
        const loaded = await loadHelpdeskMessages(ownerUid, sessionId, isDemoMode);
        if (activeSessionIdRef.current === sessionId) {
          setMessages(loaded);
        }
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [ownerUid, isDemoMode]
  );

  const startNewConversation = useCallback((initialCategory?: HelpdeskCategoryId | 'all') => {
    setActiveSessionId(null);
    setMessages([]);
    setError(null);
    setLastFailedPrompt(null);
    setDrawerTab('chat');
    setFullViewMode('chat');
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, []);

  const sendMessage = useCallback(
    async (
      rawText: string,
      options?: {
        confirmationAction?: 'confirm' | 'refine' | null;
        categoryOverride?: HelpdeskCategoryId | null;
      }
    ) => {
      const text = rawText.trim();
      if (!text || isSending) return;

      const currentMessages = messagesRef.current;
      const currentSessionId = activeSessionIdRef.current;
      const isNewSession = !currentSessionId;
      const sessionId = currentSessionId || generateHelpdeskId('sess');
      const ownerKey = ownerUid || 'demo';
      const nowIso = new Date().toISOString();

      const historyPayload: HelpdeskAskHistoryItem[] = currentMessages.slice(-12).map((m) => ({
        role: m.role,
        text: m.text,
        confirmationQuestion: m.confirmationQuestion,
        mode: m.mode,
      }));

      const userMsg: HelpdeskMessage = {
        id: generateHelpdeskId('msg'),
        sessionId,
        ownerUid: ownerKey,
        role: 'user',
        text,
        createdAt: nowIso,
      };

      const optimisticMessages = [...currentMessages, userMsg];
      setMessages(optimisticMessages);
      setError(null);
      setLastFailedPrompt(null);
      setIsSending(true);
      setDrawerTab('chat');
      setFullViewMode('chat');

      const categoryHint =
        options?.categoryOverride ?? (selectedCategory !== 'all' ? selectedCategory : null);

      try {
        const aiResponse = await askHelpdeskAI({
          message: text,
          history: historyPayload,
          activeView,
          selectedCategory: categoryHint,
          confirmationAction: options?.confirmationAction ?? null,
        });

        const assistantIso = new Date().toISOString();
        const hasConfirmPrompt =
          Boolean(aiResponse.confirmationQuestion && aiResponse.confirmationQuestion.trim()) &&
          aiResponse.mode === 'confirm';

        const assistantMsg: HelpdeskMessage = {
          id: generateHelpdeskId('msg'),
          sessionId,
          ownerUid: ownerKey,
          role: 'assistant',
          text: aiResponse.reply,
          mode: aiResponse.mode,
          detectedCategory: aiResponse.detectedCategory,
          confirmationQuestion: aiResponse.confirmationQuestion || undefined,
          confirmationState: hasConfirmPrompt ? 'pending' : undefined,
          quickReplies: aiResponse.quickReplies,
          suggestedActions: aiResponse.suggestedActions,
          relatedArticleIds: aiResponse.relatedArticleIds,
          createdAt: assistantIso,
        };

        const finalMessages = [...optimisticMessages, assistantMsg];
        setMessages(finalMessages);
        setActiveSessionId(sessionId);

        const existingSession = sessionsRef.current.find((s) => s.id === sessionId);
        const derivedTitle =
          existingSession?.title ||
          (text.length > 68 ? `${text.slice(0, 65).trim()}…` : text);

        const updatedSession: HelpdeskSession = {
          id: sessionId,
          ownerUid: ownerKey,
          title: derivedTitle,
          categoryId: aiResponse.detectedCategory,
          messageCount: finalMessages.length,
          createdAt: existingSession?.createdAt || nowIso,
          updatedAt: assistantIso,
        };

        const nextSessions = [
          updatedSession,
          ...sessionsRef.current.filter((s) => s.id !== sessionId),
        ].slice(0, 25);

        setSessions(nextSessions);

        await persistHelpdeskTurn({
          ownerUid,
          isDemoMode,
          session: updatedSession,
          isNewSession,
          newMessages: [userMsg, assistantMsg],
          allSessionMessages: finalMessages,
          allSessions: nextSessions,
        });
      } catch (err) {
        // Roll back the optimistic user turn so Retry never duplicates bubbles
        setMessages(currentMessages);
        const errMessage =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to reach the AI Helpdesk right now. Please try again.';
        setError(errMessage);
        setLastFailedPrompt({
          text,
          confirmationAction: options?.confirmationAction ?? null,
          categoryOverride: options?.categoryOverride ?? null,
        });
      } finally {
        setIsSending(false);
      }
    },
    [activeView, isDemoMode, isSending, ownerUid, selectedCategory]
  );

  const confirmIntent = useCallback(
    async (messageId: string) => {
      if (isSending) return;
      const targetMsg = messagesRef.current.find((m) => m.id === messageId);
      if (!targetMsg) return;

      const updated = messagesRef.current.map((m) =>
        m.id === messageId ? { ...m, confirmationState: 'confirmed' as const } : m
      );
      setMessages(updated);
      messagesRef.current = updated;

      if (activeSessionIdRef.current) {
        void persistMessageConfirmationState({
          ownerUid,
          isDemoMode,
          sessionId: activeSessionIdRef.current,
          messageId,
          state: 'confirmed',
          updatedMessages: updated,
        });
      }

      await sendMessage("Yes, that's right — please give me the step-by-step instructions.", {
        confirmationAction: 'confirm',
        categoryOverride: targetMsg.detectedCategory ?? null,
      });
    },
    [isDemoMode, isSending, ownerUid, sendMessage]
  );

  const refineIntent = useCallback(
    async (messageId: string) => {
      if (isSending) return;
      const targetMsg = messagesRef.current.find((m) => m.id === messageId);
      if (!targetMsg) return;

      const updated = messagesRef.current.map((m) =>
        m.id === messageId ? { ...m, confirmationState: 'refined' as const } : m
      );
      setMessages(updated);
      messagesRef.current = updated;

      if (activeSessionIdRef.current) {
        void persistMessageConfirmationState({
          ownerUid,
          isDemoMode,
          sessionId: activeSessionIdRef.current,
          messageId,
          state: 'refined',
          updatedMessages: updated,
        });
      }

      await sendMessage(
        "No, that's not quite what I meant. Can you help me narrow down the right section?",
        {
          confirmationAction: 'refine',
          categoryOverride: targetMsg.detectedCategory ?? null,
        }
      );
    },
    [isDemoMode, isSending, ownerUid, sendMessage]
  );

  const retryLastMessage = useCallback(() => {
    if (!lastFailedPrompt || isSending) return;
    const { text, confirmationAction, categoryOverride } = lastFailedPrompt;
    void sendMessage(text, { confirmationAction, categoryOverride });
  }, [isSending, lastFailedPrompt, sendMessage]);

  const askAboutArticle = useCallback(
    (article: KnowledgeBaseArticle) => {
      setSelectedCategory(article.categoryId);
      setSelectedArticleId(null);
      setDrawerTab('chat');
      setFullViewMode('chat');
      void sendMessage(
        `Please walk me through "${article.title}" and tell me which buttons to use.`,
        { categoryOverride: article.categoryId }
      );
    },
    [sendMessage]
  );

  const openArticle = useCallback((articleId: string) => {
    setSelectedArticleId(articleId);
    setDrawerTab('kb');
    setFullViewMode('kb');
  }, []);

  const removeSession = useCallback(
    async (sessionId: string) => {
      const remaining = sessionsRef.current.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionIdRef.current === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
      await deleteHelpdeskSession(ownerUid, sessionId, remaining, isDemoMode);
    },
    [ownerUid, isDemoMode]
  );

  const openDrawer = useCallback((tab: HelpdeskDrawerTab = 'chat') => {
    setDrawerTab(tab);
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  return {
    sessions,
    activeSessionId,
    messages,
    isLoadingSessions,
    isLoadingMessages,
    isSending,
    error,
    canRetry: Boolean(lastFailedPrompt),
    isDrawerOpen,
    drawerTab,
    fullViewMode,
    selectedCategory,
    selectedArticleId,
    kbSearchQuery,
    draftInput,
    setIsDrawerOpen,
    setDrawerTab,
    setFullViewMode,
    setSelectedCategory,
    setSelectedArticleId,
    setKbSearchQuery,
    setDraftInput,
    openDrawer,
    closeDrawer,
    selectSession,
    startNewConversation,
    sendMessage,
    confirmIntent,
    refineIntent,
    retryLastMessage,
    askAboutArticle,
    openArticle,
    removeSession,
  };
}

export type HelpdeskController = ReturnType<typeof useHelpdesk>;
