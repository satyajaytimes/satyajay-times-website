import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChevronRight, Link2, MessageCircle, Share2, Type } from 'lucide-react';
import { ArticleSocialMetaHelmet } from '../components/SocialShareMeta';
import VideoEmbed, { getArticleVideoUrl } from '../components/VideoEmbed';
import { StorySection } from '../components/StoryCard';
import { getArticleById, getRelatedArticles } from '../lib/api';
import { formatRelativeTime, getArticleTimestamp } from '../lib/time';
import ManagedMeta from '../components/ManagedMeta';
import { categoryPath, articleShareLinks } from '../../share-meta.mjs';
import { SITE_ORIGIN } from '../lib/siteMeta';

const TEXT_SIZES = [
  { className: '', label: 'सामान्य' },
  { className: 'text-lg', label: 'बड़ा' },
  { className: 'text-xl', label: 'सबसे बड़ा' },
];
const TEXT_SIZE_KEY = 'sjt_text_size';

function savedTextSize() {
  try {
    const value = Number(localStorage.getItem(TEXT_SIZE_KEY));
    return Number.isInteger(value) && value >= 0 && value < TEXT_SIZES.length ? value : 0;
  } catch {
    return 0;
  }
}

function initialArticle(id) {
  try {
    const article = JSON.parse(document.getElementById('sjt-article-data')?.textContent || 'null');
    return article?.id === id ? article : null;
  } catch {
    return null;
  }
}

/** Copy text, falling back to the older copy command where the clipboard API is missing or blocked. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    field.remove();
    return ok;
  }
}

export default function ArticleDetail() {
  const { id } = useParams();
  const [article, setArticle] = useState(() => initialArticle(id));
  const [loading, setLoading] = useState(() => !initialArticle(id));
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [relatedArticles, setRelatedArticles] = useState([]);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null);
  const [textSize, setTextSize] = useState(savedTextSize);
  const toastTimer = useRef(null);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  function showToast(text, ok, { markCopied = true } = {}) {
    clearTimeout(toastTimer.current);
    setToast({ text, ok, key: Date.now() });
    setCopied(markCopied && ok);
    toastTimer.current = setTimeout(() => { setToast(null); setCopied(false); }, ok ? 1500 : 3000);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const initial = initialArticle(id);
      setLoading(!initial);
      setNotFound(false);
      setLoadError(false);
      setArticle(initial);
      setRelatedArticles([]);
      setCopied(false);
      setToast(null);

      try {
        const data = await getArticleById(id);
        if (cancelled) return;
        if (data) {
          setArticle(data);
          setLoading(false);
          try {
            const related = await getRelatedArticles({ articleId: id, category: data.category, limit: 6 });
            if (!cancelled) setRelatedArticles(related);
          } catch {
            if (!cancelled) setRelatedArticles([]);
          }
        } else {
          setNotFound(true);
        }
      } catch {
        if (!cancelled) {
          setLoadError(true);
          setNotFound(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="container page article-page" aria-busy="true" aria-label="खबर लोड हो रही है">
        <div className="article-detail">
          <div className="skeleton sk-line" style={{ width: '30%' }} />
          <div className="skeleton sk-title" />
          <div className="skeleton sk-title" style={{ width: '70%' }} />
          <div className="skeleton sk-figure" />
        </div>
      </div>
    );
  }

  if (notFound || !article) {
    return (
      <div className="container page">
        <ManagedMeta robots={loadError ? 'index, follow' : 'noindex, follow'}>
          <title>{loadError ? 'खबर लोड नहीं हो सकी | सत्यजय टाइम्स' : 'लेख नहीं मिला | सत्यजय टाइम्स'}</title>
        </ManagedMeta>
        <div className="empty-state">
          <p>{loadError ? 'खबर लोड नहीं हो सकी, कृपया दोबारा खोलें।' : 'यह खबर उपलब्ध नहीं है।'}</p>
          <Link to="/" className="btn btn-primary">होम पेज पर जाएँ</Link>
        </div>
      </div>
    );
  }

  const timestamp = getArticleTimestamp(article);
  const publishDate = timestamp
    ? new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(timestamp))
    : '';
  const relativeTime = formatRelativeTime(timestamp);
  const videoUrl = getArticleVideoUrl(article);
  const categoryUrl = categoryPath(article.category);
  const shareLinks = articleShareLinks(SITE_ORIGIN, id, article.title);
  const canShare = typeof navigator.share === 'function';

  async function copyArticleLink() {
    if (await copyText(shareLinks.canonical)) showToast('लिंक कॉपी हो गया', true);
    else showToast('लिंक कॉपी नहीं हो सका, एड्रेस बार से कॉपी करें', false);
  }

  async function shareArticle() {
    try {
      await navigator.share({ title: article.title, url: shareLinks.canonical });
    } catch (error) {
      if (error.name !== 'AbortError') await copyArticleLink();
    }
  }

  function changeTextSize() {
    const next = (textSize + 1) % TEXT_SIZES.length;
    setTextSize(next);
    try { localStorage.setItem(TEXT_SIZE_KEY, String(next)); } catch { /* storage unavailable */ }
    showToast(`अक्षर का आकार: ${TEXT_SIZES[next].label}`, true, { markCopied: false });
  }

  const actions = { whatsapp: shareLinks.whatsapp, canShare, onShare: shareArticle, onCopy: copyArticleLink, copied, onTextSize: changeTextSize, textSizeLabel: TEXT_SIZES[textSize].label };

  return (
    <>
      <ArticleSocialMetaHelmet article={article} articleId={id} key={article?.id || id} />
      <div className="container page article-page">
        <article className="article-detail">
          <header className="article-header">
            <nav className="article-breadcrumbs" aria-label="आप यहाँ हैं">
              <Link to="/">होम</Link>
              {categoryUrl ? <><ChevronRight size={14} aria-hidden="true" /><Link to={categoryUrl}>{article.category}</Link></> : null}
            </nav>
            <h1>{article.title}</h1>
            {article.caption ? <p className="story-caption">{article.caption}</p> : null}
            <div className="byline">
              <img src="/satyajay-logo.jpg" alt="" width="40" height="40" className="byline-avatar" />
              <div className="byline-text">
                <span className="byline-name">{article.author || 'सत्यजय टाइम्स'}</span>
                <span className="byline-meta">
                  {publishDate ? <time dateTime={timestamp}>{publishDate} IST</time> : null}
                  {publishDate && relativeTime ? ' · ' : null}
                  {relativeTime}
                </span>
              </div>
            </div>
            <ShareActions {...actions} variant="inline" />
          </header>
          <figure className="article-figure">
            <img src={article.image_url || '/news-images/faridabad.svg'} alt={article.title} fetchPriority="high" />
          </figure>
          <div className={`article-body ${TEXT_SIZES[textSize].className}`}>
            {videoUrl ? <VideoEmbed url={videoUrl} /> : null}
            {article.content ? <div className="article-content">{String(article.content).replace(/\r\n?/g, '\n').split(/\n{2,}/).filter((paragraph) => paragraph.trim()).map((paragraph, index) => <p key={index} style={{ whiteSpace: 'pre-line' }}>{paragraph}</p>)}</div> : null}
            {categoryUrl ? <p className="more-category"><Link to={categoryUrl} className="btn btn-soft">{article.category} की और खबरें पढ़ें <ChevronRight size={18} aria-hidden="true" /></Link></p> : null}
          </div>
        </article>
        <StorySection title="संबंधित खबरें" articles={relatedArticles} className="related-news" />
      </div>
      <ShareActions {...actions} variant="bar" />
      <div className="toast-region" role="status" aria-live="polite">
        {toast ? (
          <div key={toast.key} className={`toast ${toast.ok ? 'toast--ok' : 'toast--error'}`}>
            {toast.ok ? <Check size={18} aria-hidden="true" /> : null}{toast.text}
          </div>
        ) : null}
      </div>
    </>
  );
}

/** Share controls: a labelled row under the byline, and a bar fixed to the bottom on phones. */
function ShareActions({ variant, whatsapp, canShare, onShare, onCopy, copied, onTextSize, textSizeLabel }) {
  const bar = variant === 'bar';
  return (
    <div className={bar ? 'share-bar' : 'article-actions'} role="group" aria-label="खबर शेयर करें">
      <a className="btn btn-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={19} aria-hidden="true" />{bar ? 'WhatsApp पर भेजें' : 'WhatsApp पर शेयर करें'}
      </a>
      {canShare ? (
        <button type="button" className={bar ? 'icon-btn btn-outline' : 'btn btn-outline'} onClick={onShare} aria-label={bar ? 'शेयर करें' : undefined}>
          <Share2 size={19} aria-hidden="true" />{bar ? null : 'शेयर करें'}
        </button>
      ) : null}
      <button type="button" className={`${bar ? 'icon-btn' : 'btn'} btn-outline copy-btn${copied ? ' is-copied' : ''}`} onClick={onCopy} aria-label={bar ? 'लिंक कॉपी करें' : undefined}>
        {copied ? <Check size={19} aria-hidden="true" /> : <Link2 size={19} aria-hidden="true" />}{bar ? null : copied ? 'कॉपी हो गया' : 'लिंक कॉपी करें'}
      </button>
      <button type="button" className={`${bar ? 'icon-btn' : 'btn'} btn-outline`} onClick={onTextSize} aria-label={`अक्षर का आकार बदलें (अभी: ${textSizeLabel})`}>
        <Type size={19} aria-hidden="true" />{bar ? null : `अक्षर: ${textSizeLabel}`}
      </button>
    </div>
  );
}
