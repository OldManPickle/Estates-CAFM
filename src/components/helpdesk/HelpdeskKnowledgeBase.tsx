import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarRange,
  ChevronRight,
  Compass,
  Database,
  Layers,
  Lightbulb,
  Lock,
  MessageSquareText,
  Search,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  HelpdeskActionId,
  HelpdeskCategoryId,
  KnowledgeBaseArticle,
  KnowledgeBaseCategory,
} from '../../types/helpdesk';
import {
  HELPDESK_ACTIONS,
  KNOWLEDGE_BASE_ARTICLES,
  KNOWLEDGE_BASE_CATEGORIES,
  getArticleById,
  getCategoryById,
  searchKnowledgeBase,
} from '../../data/helpdeskKnowledgeBase';

export const HelpdeskCategoryIcon: React.FC<{
  iconKey: KnowledgeBaseCategory['iconKey'];
  className?: string;
}> = ({ iconKey, className = 'w-4 h-4' }) => {
  switch (iconKey) {
    case 'compass':
      return <Compass className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'calendar':
      return <CalendarRange className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'lock':
      return <Lock className={className} />;
  }
};

interface HelpdeskKnowledgeBaseProps {
  selectedCategory: HelpdeskCategoryId | 'all';
  onSelectCategory: (cat: HelpdeskCategoryId | 'all') => void;
  selectedArticleId: string | null;
  onSelectArticle: (articleId: string | null) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onExecuteAction: (actionId: HelpdeskActionId) => void;
  onAskAboutArticle: (article: KnowledgeBaseArticle) => void;
  compact?: boolean;
  hideCategoryStrip?: boolean;
}

export const HelpdeskKnowledgeBase: React.FC<HelpdeskKnowledgeBaseProps> = ({
  selectedCategory,
  onSelectCategory,
  selectedArticleId,
  onSelectArticle,
  searchQuery,
  onSearchChange,
  onExecuteAction,
  onAskAboutArticle,
  compact = false,
  hideCategoryStrip = false,
}) => {
  const activeArticle = selectedArticleId ? getArticleById(selectedArticleId) : undefined;

  // Article Reader View
  if (activeArticle) {
    const categoryMeta = getCategoryById(activeArticle.categoryId);
    const primaryAction = activeArticle.targetAction
      ? HELPDESK_ACTIONS[activeArticle.targetAction]
      : undefined;
    const secondaryAction = activeArticle.secondaryAction
      ? HELPDESK_ACTIONS[activeArticle.secondaryAction]
      : undefined;

    return (
      <div
        className={`h-full min-h-0 overflow-y-auto bg-white dark:bg-slate-900 ${
          compact ? 'px-3.5 py-3.5' : 'px-6 py-5'
        }`}
      >
        <div className={`${compact ? '' : 'max-w-3xl mx-auto'} space-y-5`}>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectArticle(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Knowledge Base</span>
            </button>
            {categoryMeta && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {categoryMeta.title}
              </span>
            )}
          </div>

          <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <h3 className="text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
              {activeArticle.title}
            </h3>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeArticle.summary}
            </p>
          </div>

          {/* Step-by-step instructions */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              How to use it
            </h4>
            <ol className="space-y-2.5">
              {activeArticle.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50"
                >
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-[11px] font-bold font-mono tabular-nums shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 leading-relaxed">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Operational tips */}
          {activeArticle.tips && activeArticle.tips.length > 0 && (
            <div className="rounded-lg border border-amber-200/90 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Helpful tips</span>
              </div>
              <ul className="space-y-1.5 text-xs text-amber-950/90 dark:text-amber-100/90 leading-relaxed">
                {activeArticle.tips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-amber-600 dark:text-amber-400">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            {primaryAction && (
              <button
                type="button"
                onClick={() => onExecuteAction(primaryAction.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-semibold transition-colors duration-150 cursor-pointer"
              >
                <span>{primaryAction.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
            {secondaryAction && (
              <button
                type="button"
                onClick={() => onExecuteAction(secondaryAction.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors duration-150 cursor-pointer"
              >
                <span>{secondaryAction.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onAskAboutArticle(activeArticle)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium transition-colors duration-150 cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Ask AI about this topic</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Knowledge Base Directory View
  const filteredArticles = searchKnowledgeBase(searchQuery, selectedCategory);
  const activeCategoryMeta =
    selectedCategory !== 'all' ? getCategoryById(selectedCategory) : undefined;

  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-slate-900">
      {/* Search & optional Category Filter Bar */}
      <div
        className={`border-b border-slate-200 dark:border-slate-800 space-y-2.5 ${
          compact ? 'p-3.5' : 'px-6 py-4'
        }`}
      >
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search SFG20, BSRIA, PPM sign-off, QR codes, Smart Merge…"
            aria-label="Search Knowledge Base articles"
            className="w-full pl-8 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {!hideCategoryStrip && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              All ({KNOWLEDGE_BASE_ARTICLES.length})
            </button>
            {KNOWLEDGE_BASE_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <HelpdeskCategoryIcon iconKey={cat.iconKey} className="w-3 h-3 shrink-0" />
                  <span>{cat.shortTitle}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Article List */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto ${
          compact ? 'p-3.5' : 'px-6 py-5'
        } space-y-4`}
      >
        <div className={`${compact ? '' : 'max-w-4xl mx-auto'} space-y-4`}>
          {activeCategoryMeta && (
            <div className="flex items-start justify-between gap-3 pb-1">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeCategoryMeta.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeCategoryMeta.description}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                {filteredArticles.length}{' '}
                {filteredArticles.length === 1 ? 'guide' : 'guides'}
              </span>
            </div>
          )}

          {filteredArticles.length === 0 ? (
            <div className="text-center py-10 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                No Knowledge Base guides match &ldquo;{searchQuery}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try clearing your filter or ask the AI Helpdesk directly in natural language.
              </p>
            </div>
          ) : (
            <div
              className={`grid gap-2.5 ${
                compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {filteredArticles.map((article) => {
                const cat = getCategoryById(article.categoryId);
                return (
                  <button
                    key={article.id}
                    type="button"
                    onClick={() => onSelectArticle(article.id)}
                    className="group text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors duration-150 cursor-pointer flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate font-medium">
                          {cat?.title || article.categoryId}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          {article.steps.length} steps
                        </span>
                      </div>
                      <h4 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition-colors leading-snug">
                        {article.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {article.summary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300 pt-1">
                      <span>Read step-by-step guide</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
