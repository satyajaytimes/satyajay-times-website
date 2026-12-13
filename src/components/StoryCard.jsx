import { useId } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Clock3 } from 'lucide-react';
import { formatRelativeTime, getArticleTimestamp } from '../lib/time';

const FALLBACK_IMAGE = '/news-images/faridabad.svg';

/**
 * One story teaser. The variant only changes styling:
 * hero (lead story), stack (beside the lead), grid (default; a row on phones).
 */
export function StoryCard({ article, variant = 'grid', headingLevel = 3, showSummary = false, priority = false }) {
  if (!article?.id) return null;
  const Heading = `h${headingLevel}`;
  const time = formatRelativeTime(getArticleTimestamp(article));
  return (
    <article className={`story story--${variant}`}>
      <Link to={`/article/${article.id}`} className="story-link">
        <div className="story-media">
          <img
            src={article.image_url || FALLBACK_IMAGE}
            alt={article.title || ''}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
          />
        </div>
        <div className="story-body">
          {article.category ? <span className="story-tag">{article.category}</span> : null}
          <Heading className="story-title">{article.title}</Heading>
          {showSummary && article.caption ? <p className="story-summary">{article.caption}</p> : null}
          {time ? <span className="story-meta"><Clock3 size={13} aria-hidden="true" />{time}</span> : null}
        </div>
      </Link>
    </article>
  );
}

export function StorySection({ title, to, articles, className = '' }) {
  const headingId = useId();
  if (!articles?.length) return null;
  return (
    <section className={`story-section ${className}`} aria-labelledby={headingId}>
      <div className="section-head">
        <h2 id={headingId} className="section-title">{title}</h2>
        {to ? <Link to={to} className="section-more">सभी खबरें <ChevronRight size={16} aria-hidden="true" /></Link> : null}
      </div>
      <div className="story-grid">
        {articles.map((article) => <StoryCard key={article.id} article={article} />)}
      </div>
    </section>
  );
}

/** Numbered headline list used for "ताज़ा खबरें". */
export function LatestList({ articles, title = 'ताज़ा खबरें' }) {
  const headingId = useId();
  if (!articles?.length) return null;
  return (
    <aside className="latest-box" aria-labelledby={headingId}>
      <h2 id={headingId} className="box-title">{title}</h2>
      <ol className="latest-list">
        {articles.map((article, index) => {
          const time = formatRelativeTime(getArticleTimestamp(article));
          return (
            <li key={article.id}>
              <Link to={`/article/${article.id}`}>
                <span className="latest-num" aria-hidden="true">{index + 1}</span>
                <span className="latest-text">
                  <span className="latest-title">{article.title}</span>
                  <span className="latest-meta">{[article.category, time].filter(Boolean).join(' · ')}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

export function GridSkeleton({ count = 6 }) {
  return (
    <div className="story-grid" aria-busy="true" aria-label="खबरें लोड हो रही हैं">
      {Array.from({ length: count }, (_, index) => <div key={index} className="skeleton sk-card" />)}
    </div>
  );
}
