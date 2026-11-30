import { useEffect, useState } from 'react';
import { FaMastodon } from 'react-icons/fa';
import { FiArrowRight } from 'react-icons/fi';
import {
  stripHtml,
  truncateText,
  formatRelativeTime,
  parseMastodonUrl,
  fetchAccountId,
  fetchStatuses,
  type MastodonStatus
} from '@/lib/mastodon';
import { siteConfig } from '@/lib/config';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
/**
 * Mastodon feed card.
 * Data is fetched client-side on mount: unless the host resolved the account
 * id at build time (`accountId` prop), the component looks it up from the
 * configured profile URL, then pulls the latest statuses
 * directly from the Mastodon instance via the public API. Best-effort — on
 * lookup or network failure it renders an empty feed.
 */
function FeedSkeleton() {
  return (
    <div className="space-y-3">
      {[...Array(3)].map((_, i) => (
        <div key={i}>
          <div
            className="mastodon-skeleton-shimmer h-3 w-3/4 rounded"
            style={{ animationDelay: `${i * 120}ms` }}
          />
          <div
            className="mastodon-skeleton-shimmer mt-2 h-3 w-full rounded"
            style={{ animationDelay: `${i * 120}ms` }}
          />
          <div
            className="mastodon-skeleton-shimmer mt-2 h-2 w-1/3 rounded"
            style={{ animationDelay: `${i * 120}ms` }}
          />
        </div>
      ))}
    </div>
  );
}

type MediaAttachmentData = MastodonStatus['media_attachments'][number];

/** One remote attachment (Mastodon CDN URLs on arbitrary hosts, so plain
 *  `<img>`/`<video>`); unsupported types render nothing. */
function MediaAttachment({
  att,
  reducedMotion,
  audioLabel,
}: {
  att: MediaAttachmentData;
  reducedMotion: boolean;
  audioLabel: string;
}) {
  const src = att.preview_url ?? att.url;
  if (!src) return null;

  if (att.type === 'image') {
    return (
      <img
        src={src}
        alt={att.description ?? ''}
        loading="lazy"
        className="aspect-video w-full rounded-md object-cover"
      />
    );
  }
  // gifv attachments are silent loops: autoplay them only when the visitor
  // has not asked for reduced motion, and always offer controls so a loop can
  // be paused (WCAG 2.2.2). Videos load only their metadata until played.
  if ((att.type === 'gifv' || att.type === 'video') && att.url) {
    const gifv = att.type === 'gifv';
    return (
      <div className="overflow-hidden rounded-md">
        <video
          src={att.url}
          poster={att.preview_url ?? undefined}
          autoPlay={gifv && !reducedMotion}
          controls
          loop={gifv}
          muted={gifv}
          playsInline
          preload={gifv ? undefined : 'metadata'}
          className="aspect-video w-full object-cover"
        />
      </div>
    );
  }
  if (att.type === 'audio' && att.preview_url) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-md bg-slate-200 dark:bg-slate-700">
        <img
          src={att.preview_url}
          alt={att.description ?? audioLabel}
          loading="lazy"
          className="h-full w-full object-cover opacity-80"
        />
      </div>
    );
  }
  return null;
}

/** Mastodon's API returns the status language (ISO 639) when known. */
type StatusWithLanguage = MastodonStatus & { language?: string | null };

/** Client-fetched status list. */
function StatusListContent({ statuses, locale, labels }: { statuses: MastodonStatus[] | null; locale: Locale; labels: Dictionary['mastodon'] }) {
  const reducedMotion = useReducedMotion(true);

  if (!statuses || statuses.length === 0) {
    return (
      <p className="type-small text-slate-500 dark:text-slate-400">
        {labels.noStatus}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {statuses.map((status) => {
        // Handle boosts (reblogs)
        const displayStatus: StatusWithLanguage = status.reblog || status;
        const content = stripHtml(displayStatus.content);
        const truncated = truncateText(content, 180);
        const relativeTime = formatRelativeTime(status.created_at, locale);
        const hasMedia = displayStatus.media_attachments.length > 0;
        const hasText = Boolean(status.reblog || truncated);
        const time = (
          <time className="type-small block text-slate-500 dark:text-slate-400" dateTime={status.created_at}>
            {relativeTime}
          </time>
        );

        return (
          <article key={status.id} className="group/post space-y-1.5">
            {hasText && (
            <a
              href={status.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block space-y-1.5 transition-opacity hover:opacity-70"
            >
              {/* Boost indicator */}
              {status.reblog && (
                <div className="type-small flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <FiArrowRight className="h-2.5 w-2.5 rotate-90" />
                  <span>{labels.boosted}</span>
                </div>
              )}

              {/* Content */}
              <p
                lang={displayStatus.language ?? undefined}
                className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200"
              >
                {truncated}
              </p>
            </a>
            )}

            {/* Media sits outside the link: video controls are interactive
                content and must not be nested in <a>. */}
            {hasMedia && (
              <div
                className={`mt-1.5 grid gap-1 ${
                  displayStatus.media_attachments.length === 1
                    ? 'grid-cols-1'
                    : 'grid-cols-2'
                }`}
              >
                {displayStatus.media_attachments.map((att) => (
                  <MediaAttachment key={att.id} att={att} reducedMotion={reducedMotion} audioLabel={labels.audio} />
                ))}
              </div>
            )}

            {/* Exactly one link per status: the text, or for a media-only
                status the timestamp, so it never renders an empty link. */}
            {hasText ? (
              time
            ) : (
              <a
                href={status.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-fit transition-opacity hover:opacity-70"
              >
                {time}
              </a>
            )}
          </article>
        );
      })}
    </div>
  );
}
export function MastodonFeed({
  locale,
  labels,
  accountId: prefetchedAccountId,
}: {
  locale: Locale;
  labels: Dictionary['mastodon'];
  /** Resolved at build time when possible; skips the runtime account lookup. */
  accountId?: string | null;
}) {
  const [statuses, setStatuses] = useState<MastodonStatus[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const mastodonUrl = siteConfig.social.mastodon;
    if (!mastodonUrl) return;
    let cancelled = false;
    ;(async () => {
      try {
        const parsed = parseMastodonUrl(mastodonUrl);
        if (!parsed) throw new Error('unparseable mastodon url');
        const accountId = prefetchedAccountId || (await fetchAccountId(parsed.instance, parsed.username));
        if (!accountId) throw new Error('account lookup failed');
        const list = await fetchStatuses(parsed.instance, accountId, 5);
        if (!cancelled) {
          setStatuses(list);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setStatuses([]);
          setLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [prefetchedAccountId]);

  const mastodonUrl = siteConfig.social.mastodon;
  if (!mastodonUrl) return null;

  return (
    <section className="motion-card group rounded-xl border bg-white px-4 py-3 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-900/90">
      {/* Header */}
      <div className="type-small mb-3 flex items-center gap-2 font-semibold uppercase tracking-[0.35em] text-slate-500 dark:text-slate-400">
        <FaMastodon className="h-4 w-4 text-purple-500 dark:text-purple-400" />
        {labels.title}
      </div>

      {loading ? (
        <FeedSkeleton />
      ) : (
        <StatusListContent statuses={statuses} locale={locale} labels={labels} />
      )}

      <a
        href={mastodonUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="type-small mt-3 flex items-center justify-end gap-1.5 text-slate-500 transition-colors hover:text-accent-textLight dark:text-slate-400 dark:hover:text-accent-textDark"
      >
        {labels.more}
        <FiArrowRight className="h-3 w-3" />
      </a>
    </section>
  );
}
