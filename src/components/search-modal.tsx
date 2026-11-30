import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { navigate } from 'astro:transitions/client';
import { Command } from 'cmdk';
import { FiSearch, FiHome, FiFileText, FiTag, FiBook } from 'react-icons/fi';
import { cn } from '@/lib/utils';
import { getLocaleFromPathname, type SupportedLocale } from '@/lib/locale-switcher';
import { escapeHtml, highlightPlain, localizeInternalUrl } from '@/lib/search-results';
import type { Dictionary } from '@/lib/i18n/dictionaries';

interface PagefindResult {
  url: string;
  meta: { title?: string; tags?: string };
  excerpt?: string;
  /** Pagefind 1.5+: excerpt without <mark> tags */
  plain_excerpt?: string;
  /** Pagefind 1.5+: which meta fields matched the query */
  matchedMetaFields?: string[];
}

interface PagefindApi {
  init: () => void;
  options: (opts: { bundlePath: string }) => Promise<void>;
  preload: (query: string) => void;
  debouncedSearch: (
    query: string,
    opts: object,
    debounceMs: number
  ) => Promise<{ results: { data: () => Promise<PagefindResult> }[] } | null>;
}

interface QuickAction {
  id: string;
  title: string;
  url: string;
  icon: ReactNode;
}

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  recentPosts?: { title: string; url: string }[];
  labels: Dictionary['search'];
  errorLabel: Dictionary['errors']['errorTitle'];
  /** `Astro.url.pathname`, passed by the `.astro` host (replaces `usePathname`). */
  currentPath: string;
}

type PagefindStatus = 'idle' | 'ready' | 'error';

const GROUP_CLASS =
  '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-slate-500 [&_[cmdk-group-heading]]:dark:text-slate-400';
const MARK_CLASS =
  '[&_mark]:bg-yellow-200 [&_mark]:font-semibold [&_mark]:text-slate-900 dark:[&_mark]:bg-yellow-600 dark:[&_mark]:text-slate-100';
const STATUS_CLASS = 'py-8 text-center text-sm text-slate-500 dark:text-slate-400';

/**
 * Loads Pagefind while the modal is open (read-only consumer — does not
 * alter the index) and runs a debounced, cancellable search for `search`.
 * Closing the modal resets the query and results.
 */
function usePagefindSearch(isOpen: boolean, locale: SupportedLocale) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<PagefindResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<PagefindStatus>('idle');
  const pagefindRef = useRef<PagefindApi | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    (async () => {
      try {
        const pagefindUrl = `${window.location.origin}/_pagefind/pagefind.js`;
        // Runtime-selected module specifier (absolute URL from the current
        // origin); the bundle is built by the pagefind CLI, not by Vite.
        const pagefind: PagefindApi = await import(/* @vite-ignore */ pagefindUrl);
        // bundlePath must match public/_pagefind copy from build script
        await pagefind.options({ bundlePath: '/_pagefind/' });
        if (cancelled) return;
        await pagefind.init();
        if (cancelled) return;
        pagefindRef.current = pagefind;
        setStatus('ready');
      } catch (error) {
        console.error('Failed to load Pagefind:', error);
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      pagefindRef.current = null;
      setStatus('idle');
      setSearch('');
      setResults([]);
    };
  }, [isOpen]);

  useEffect(() => {
    const query = search.trim();
    if (!query || status !== 'ready' || !pagefindRef.current) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const timer = setTimeout(async () => {
      const pagefind = pagefindRef.current;
      if (!pagefind) return;

      try {
        pagefind.preload(query);
        const searchResult = await pagefind.debouncedSearch(query, {}, 300);
        if (searchResult === null || cancelled) return; // Superseded by newer search

        const items = await Promise.all(searchResult.results.slice(0, 10).map((r) => r.data()));
        if (cancelled) return;
        setResults(items.map((item) => ({ ...item, url: localizeInternalUrl(item.url, locale) })));
        setLoading(false);
      } catch (error) {
        console.error('Pagefind search failed:', error);
        if (!cancelled) {
          setResults([]);
          setLoading(false);
          setStatus('error');
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, status, locale]);

  return { search, setSearch, results, loading, status };
}

function QuickActionGroup({
  heading,
  actions,
  onSelect,
}: {
  heading: string;
  actions: QuickAction[];
  onSelect: (url: string) => void;
}) {
  return (
    <Command.Group heading={heading} className={GROUP_CLASS}>
      {actions.map((action) => (
        <Command.Item
          key={action.id}
          value={`${action.title} ${action.url}`}
          onSelect={() => onSelect(action.url)}
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-700 outline-none transition-colors',
            'data-[selected=true]:bg-slate-100 data-[selected=true]:text-slate-900',
            'dark:text-slate-300 dark:data-[selected=true]:bg-slate-800 dark:data-[selected=true]:text-slate-100 dark:hover:text-accent-textDark'
          )}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
            {action.icon}
          </span>
          <span className="truncate">{action.title}</span>
        </Command.Item>
      ))}
    </Command.Group>
  );
}

function SearchResultItem({
  result,
  query,
  labels,
  onSelect,
}: {
  result: PagefindResult;
  query: string;
  labels: Dictionary['search'];
  onSelect: (url: string) => void;
}) {
  const title = result.meta?.title ?? result.url;
  const matchedMeta = result.matchedMetaFields ?? [];
  // Only the first matched meta field is shown as a badge.
  const badge = matchedMeta
    .map((field) => (field === 'title' ? labels.titleMatches : field === 'tags' ? labels.tagsMatches : undefined))
    .find(Boolean);
  const titleHtml = matchedMeta.includes('title') ? highlightPlain(title, query) : escapeHtml(title);
  const excerptHtml =
    result.excerpt || (result.plain_excerpt ? highlightPlain(result.plain_excerpt, query) : null);

  return (
    <Command.Item
      value={`${title} ${result.url}`}
      onSelect={() => onSelect(result.url)}
      className={cn(
        'flex cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2.5 outline-none transition-colors',
        'data-[selected=true]:bg-slate-100 dark:data-[selected=true]:bg-slate-800 dark:hover:text-accent-textDark'
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className={`truncate text-sm font-medium text-slate-900 dark:text-slate-100 ${MARK_CLASS}`}
          dangerouslySetInnerHTML={{ __html: titleHtml }}
        />
        {badge && (
          <span className="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent-textLight dark:bg-slate-700 dark:text-slate-300">
            {badge}
          </span>
        )}
      </span>
      {excerptHtml && (
        <span
          className={`line-clamp-2 text-xs text-slate-500 dark:text-slate-400 ${MARK_CLASS}`}
          dangerouslySetInnerHTML={{ __html: excerptHtml }}
        />
      )}
    </Command.Item>
  );
}

export function SearchModal({
  isOpen,
  onClose,
  recentPosts = [],
  labels,
  errorLabel,
  currentPath,
}: SearchModalProps) {
  const locale = getLocaleFromPathname(currentPath);
  const { search, setSearch, results, loading, status } = usePagefindSearch(isOpen, locale);
  const query = search.trim();
  const settled = !loading && status === 'ready' && query !== '';

  const handleSelect = useCallback(
    (url: string) => {
      onClose();
      void navigate(url);
    },
    [onClose]
  );

  const navActions: QuickAction[] = [
    { id: 'home', title: labels.home, url: localizeInternalUrl('/', locale), icon: <FiHome className="size-4" /> },
    { id: 'blog', title: labels.blog, url: localizeInternalUrl('/blog', locale), icon: <FiFileText className="size-4" /> },
    { id: 'tags', title: labels.tags, url: localizeInternalUrl('/tags', locale), icon: <FiTag className="size-4" /> },
  ];

  const recentPostActions: QuickAction[] = recentPosts.map((p) => ({
    id: `post-${p.url}`,
    title: p.title,
    url: localizeInternalUrl(p.url, locale),
    icon: <FiBook className="size-4" />,
  }));

  return (
    <Command.Dialog
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      label={labels.dialogLabel}
      shouldFilter={false}
      className="fixed left-1/2 top-[20%] z-[9999] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-2xl border border-white/40 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/10 dark:bg-slate-900/95"
    >
      <div className="flex items-center border-b border-slate-200 px-4 dark:border-slate-700">
        <FiSearch className="size-5 shrink-0 text-slate-400" />
        <Command.Input
          value={search}
          onValueChange={setSearch}
          placeholder={labels.inputPlaceholder}
          className="flex h-14 w-full bg-transparent px-3 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
        />
      </div>

      <Command.List className="scroll-panel max-h-[min(60vh,400px)] p-2">
        {query && (status === 'idle' || loading) && (
          <Command.Loading className="flex items-center justify-center py-8 text-sm text-slate-500 dark:text-slate-400">
            {labels.searching}
          </Command.Loading>
        )}

        {query && status === 'error' && (
          <div className={STATUS_CLASS} role="status">
            {errorLabel}
          </div>
        )}

        {!loading && !query && (
          <>
            <QuickActionGroup heading={labels.navigation} actions={navActions} onSelect={handleSelect} />
            {recentPostActions.length > 0 && (
              <QuickActionGroup heading={labels.recentPosts} actions={recentPostActions} onSelect={handleSelect} />
            )}
          </>
        )}

        {settled && results.length > 0 && (
          <Command.Group heading={labels.searchResults} className={GROUP_CLASS}>
            {results.map((result, i) => (
              <SearchResultItem
                key={`${result.url}-${i}`}
                result={result}
                query={search}
                labels={labels}
                onSelect={handleSelect}
              />
            ))}
          </Command.Group>
        )}

        {settled && results.length === 0 && (
          <Command.Empty className={STATUS_CLASS}>{labels.noResults}</Command.Empty>
        )}
      </Command.List>

      <div className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
        <span>{labels.close}</span>
        <span className="ml-4">{labels.open}</span>
      </div>
    </Command.Dialog>
  );
}
