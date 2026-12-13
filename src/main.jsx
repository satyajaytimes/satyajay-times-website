import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Download, Facebook, Headset, Home, Instagram, LayoutGrid, Mail, MapPin, Newspaper, Phone, PlayCircle, Search, Twitter, WifiOff, X, Youtube } from 'lucide-react';
import ProtectedRoute from './components/ProtectedRoute';
import { getPublishedArticles, getEPapers, getTicker } from './lib/api';
import Login from './pages/Login';
import AdminPage from './pages/Admin';
import ArticleDetail from './pages/ArticleDetail';
import ManagedMeta from './components/ManagedMeta';
import Dialog from './components/Dialog';
import { GridSkeleton, LatestList, StoryCard, StorySection } from './components/StoryCard';
import { APP_LINK_PATH, sectionMetadata, categoryPath } from '../share-meta.mjs';
import { HomeSocialMetaHelmet } from './components/SocialShareMeta';
import { searchArticles } from './lib/search';
import { HOME_DESCRIPTION, HOME_TITLE, SITE_NAME, SITE_ORIGIN, absoluteUrl } from './lib/siteMeta';
import { formatWeatherLabel, useWeather } from './lib/weather';
import { initializeWebPush } from './lib/webPush.mjs';
import { countAppOpen, isRunningAsApp, useInstall } from './lib/install';
import { supabase } from './lib/supabase';
import AppInstallDialog from './components/AppInstallDialog';
import './style.css';

const logo = '/satyajay-logo.jpg';
const PHONE_DISPLAY = '+91 96433 11765';
const PHONE_LINK = 'tel:+919643311765';
const EMAIL = 'sjtfaridabad@gmail.com';
const ADDRESS = '5 आर-1 (प्रथम तल), HDFC बैंक B.K. चौक NIT, फरीदाबाद';
const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('HDFC Bank BK Chowk NIT Faridabad')}`;
const PAGE_SIZE = 12;

const defaultEPaper = { title: 'आज का अखबार', issue_date: '', image_url: '/epaper-cover.svg', pdf_url: '#', is_active: true };

const socialLinks = [['Facebook', 'https://facebook.com/satyajaytimes', Facebook], ['YouTube', 'https://youtube.com/@SatyajayT', Youtube], ['Instagram', 'https://instagram.com/satyajaytimes', Instagram], ['Twitter', 'https://twitter.com/SatyajayT', Twitter]];

const navItems = [
  { label: 'होम', to: '/' },
  { label: 'फरीदाबाद', to: '/category/faridabad' },
  { label: 'हरियाणा', to: '/category/haryana' },
  { label: 'क्रिकेट', to: '/category/cricket' },
  { label: 'मनोरंजन', to: '/category/manoranjan' },
  { label: 'राष्ट्रीय', to: '/category/rashtriya' },
  { label: 'अंतर्राष्ट्रीय', to: '/category/antarrashtriya' },
  { label: 'वीडियो न्यूज़', to: '/videos' },
];

const slugToCategory = {
  faridabad: 'फरीदाबाद',
  haryana: 'हरियाणा',
  cricket: 'क्रिकेट',
  manoranjan: 'मनोरंजन',
  rashtriya: 'राष्ट्रीय',
  antarrashtriya: 'अंतर्राष्ट्रीय',
};

const HOME_SECTIONS = ['फरीदाबाद', 'हरियाणा', 'राष्ट्रीय', 'अंतर्राष्ट्रीय', 'क्रिकेट', 'मनोरंजन'];

function AppShell() {
  const [popup, setPopup] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // The shared link satyajaytimes.com/app opens the homepage with the app pop-up; normal visits never show it.
  const [installHelpOpen, setInstallHelpOpen] = useState(() => window.location.pathname === APP_LINK_PATH && !isRunningAsApp());
  const install = useInstall();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [epaper, setEPaper] = useState(defaultEPaper);
  // null while loading, so pages show placeholders instead of sample stories.
  const [siteArticles, setSiteArticles] = useState(null);
  const [articlesFailed, setArticlesFailed] = useState(false);
  const [tickers, setTickers] = useState([]);
  const weatherLabel = formatWeatherLabel(useWeather());
  const today = useMemo(() => new Intl.DateTimeFormat('hi-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()), []);

  useEffect(() => {
    if (popup) return;
    // Let the existing 600ms newspaper popup run before starting push prompts.
    const timer = setTimeout(() => initializeWebPush(), 1500);
    return () => clearTimeout(timer);
  }, [popup]);

  useEffect(() => {
    let cancelled = false;
    const reportError = (error) => console.warn(error.message);
    // Render each section as soon as its own request completes.
    getPublishedArticles().then((articles) => {
      if (!cancelled) setSiteArticles(articles);
    }).catch((error) => {
      reportError(error);
      if (cancelled) return;
      setArticlesFailed(true);
      setSiteArticles([]);
    });
    getTicker().then((rows) => {
      if (cancelled) return;
      setTickers(rows.filter((item) => item.is_active !== false));
    }).catch(reportError);
    getEPapers().then((rows) => {
      if (cancelled) return;
      const active = rows.find((item) => item.is_active) || rows[0];
      if (active) setEPaper(active);
    }).catch(reportError);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    countAppOpen(supabase);
  }, []);

  useEffect(() => registerOfflinePage(), []);

  useEffect(() => {
    if (pathname !== APP_LINK_PATH) return;
    // Already installed: go straight to the news.
    if (install.installed) navigate('/', { replace: true });
    else setInstallHelpOpen(true);
  }, [pathname, install.installed, navigate]);

  useEffect(() => {
    // The app link shows its own pop-up; don't stack the e-paper pop-up on top.
    if (window.location.pathname === APP_LINK_PATH) return undefined;
    const last = Number(localStorage.getItem('sjt_epaper_popup_seen') || 0);
    if (Date.now() - last > 10 * 60 * 60 * 1000) {
      const id = setTimeout(() => setPopup(true), 600);
      return () => clearTimeout(id);
    }
  }, []);

  function closeEPaper() {
    localStorage.setItem('sjt_epaper_popup_seen', String(Date.now()));
    setPopup(false);
  }

  function closeInstallHelp() {
    setInstallHelpOpen(false);
    // Closing the link's pop-up leaves the reader on the normal homepage address.
    if (pathname === APP_LINK_PATH) navigate('/', { replace: true });
  }

  async function startInstall() {
    // Use the browser's own install prompt when it offers one; otherwise show the steps.
    if (install.canPrompt) await install.prompt();
    else setInstallHelpOpen(true);
  }

  function openSearch() {
    // Render the panel and focus its box inside the tap itself, so phones open the keyboard.
    flushSync(() => setSearchOpen(true));
    document.getElementById('search-sheet-input')?.focus();
  }

  const latest = siteArticles ? siteArticles.slice(0, 8) : null;
  const isArticle = pathname.startsWith('/article/');

  return (
    <>
      <a className="skip-link" href="#main">मुख्य सामग्री पर जाएँ</a>
      <AppShellOtherRoutesMetaHelmet />
      <ScrollToTop />
      <Header today={today} weatherLabel={weatherLabel} onOpenEPaper={() => setPopup(true)} onInstall={install.installed ? null : startInstall} />
      <CategoryNav />
      <Ticker tickers={tickers} />
      {isArticle ? null : <MobileInfo today={today} weatherLabel={weatherLabel} />}
      <main id="main" className="site-main">
        <Routes>
          <Route path="/" element={<HomePage articles={siteArticles} failed={articlesFailed} />} />
          <Route path={APP_LINK_PATH} element={<HomePage articles={siteArticles} failed={articlesFailed} socialMeta={false} />} />
          <Route path="/category/:slug" element={<CategoryPage articles={siteArticles} latest={latest} failed={articlesFailed} />} />
          <Route path="/videos" element={<VideosPage articles={siteArticles} latest={latest} failed={articlesFailed} />} />
          <Route path="/article/:id" element={<ArticleDetail />} />
          <Route path="/search" element={<SearchPage articles={siteArticles} latest={latest} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <TabBar onOpenEPaper={() => setPopup(true)} onOpenCategories={() => setCategoriesOpen(true)} onOpenSearch={openSearch} />
      <OfflineBar />
      {categoriesOpen && <CategorySheet onClose={() => setCategoriesOpen(false)} />}
      {searchOpen && <SearchSheet onClose={() => setSearchOpen(false)} />}
      {installHelpOpen && <AppInstallDialog onClose={closeInstallHelp} />}
      {popup && <EPaperPopup epaper={epaper} onClose={closeEPaper} />}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/admin" element={<AdminRoute />} />
        <Route path="/*" element={<AppShell />} />
      </Routes>
    </BrowserRouter>
  );
}

function LoginRoute() {
  const navigate = useNavigate();
  return <Login navigate={navigate} />;
}

function AdminRoute() {
  const navigate = useNavigate();
  return <ProtectedRoute navigate={navigate}><AdminPage navigate={navigate} /></ProtectedRoute>;
}

function AppShellOtherRoutesMetaHelmet() {
  const { pathname } = useLocation();
  if (pathname === '/' || pathname.startsWith('/article/')) return null;
  const metadata = sectionMetadata(pathname) || { title: HOME_TITLE, description: HOME_DESCRIPTION };

  const canonical = `${SITE_ORIGIN}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
  const ogImage = absoluteUrl(metadata.image || '/favicon-512.png');

  return (
    <ManagedMeta robots={metadata.robots || (pathname === '/search' ? 'noindex, follow' : undefined)}>
      <title>{metadata.title}</title>
      <meta name="description" content={metadata.description} />
      <link rel="canonical" href={canonical} />

      <meta property="og:title" content={metadata.title} />
      <meta property="og:description" content={metadata.description} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:url" content={canonical} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={SITE_NAME} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={metadata.title} />
      <meta name="twitter:description" content={metadata.description} />
      <meta name="twitter:image" content={ogImage} />
    </ManagedMeta>
  );
}

/* ---------- Pages ---------- */

function HomePage({ articles, failed, socialMeta = true }) {
  return (
    <>
      {socialMeta ? <HomeSocialMetaHelmet /> : null}
      <div className="container page">
        <h1 className="visually-hidden">सत्यजय टाइम्स — ताज़ा हिंदी समाचार</h1>
        {articles === null ? <HomeSkeleton /> : articles.length ? <HomeContent articles={articles} /> : <LoadProblem failed={failed} />}
      </div>
    </>
  );
}

function HomeContent({ articles }) {
  const [hero, ...others] = articles;
  const breaking = articles.filter((item) => item.is_breaking).slice(0, 6);
  return (
    <>
      <section className="top-stories" aria-label="मुख्य खबरें">
        <div className="top-hero"><StoryCard article={hero} variant="hero" headingLevel={2} showSummary priority /></div>
        <div className="top-side">
          {others.slice(0, 2).map((item) => <StoryCard key={item.id} article={item} variant="stack" />)}
        </div>
        <LatestList articles={others.slice(2, 9)} />
      </section>
      <StorySection title="ब्रेकिंग न्यूज़" articles={breaking} />
      {HOME_SECTIONS.map((category) => (
        <StorySection
          key={category}
          className="home-section"
          title={category}
          to={categoryPath(category)}
          articles={articles.filter((item) => item.category === category).slice(0, 6)}
        />
      ))}
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className="top-stories" aria-busy="true" aria-label="खबरें लोड हो रही हैं">
      <div className="skeleton sk-hero" />
      <div className="top-side"><div className="skeleton sk-card" /><div className="skeleton sk-card" /></div>
      <div className="skeleton sk-list" />
    </div>
  );
}

function LoadProblem({ failed, text = 'अभी कोई खबर उपलब्ध नहीं है।' }) {
  if (!failed) return <p className="empty-state">{text}</p>;
  return (
    <div className="empty-state">
      <p>खबरें लोड नहीं हो सकीं। कृपया इंटरनेट जाँचकर दोबारा कोशिश करें।</p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>दोबारा कोशिश करें</button>
    </div>
  );
}

/** Category, video and search results share this layout: grid plus "ताज़ा खबरें". */
function ListingPage({ title, articles, latest, failed, emptyText, hideTags = false, children }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  useEffect(() => setVisible(PAGE_SIZE), [title]);
  return (
    <div className="container page listing-layout">
      <div className={`listing-main ${hideTags ? 'hide-tags' : ''}`}>
        <h1 className="page-title">{title}</h1>
        {children}
        {articles === null ? <GridSkeleton /> : articles.length ? (
          <>
            <div className="story-grid">
              {articles.slice(0, visible).map((item) => <StoryCard key={item.id} article={item} />)}
            </div>
            {visible < articles.length ? (
              <div className="load-more">
                <button type="button" className="btn btn-outline" onClick={() => setVisible((count) => count + PAGE_SIZE)}>और खबरें देखें</button>
              </div>
            ) : null}
          </>
        ) : <LoadProblem failed={failed} text={emptyText} />}
      </div>
      <LatestList articles={latest} />
    </div>
  );
}

function CategoryPage({ articles, latest, failed }) {
  const { slug } = useParams();
  const category = slugToCategory[slug];
  if (!category) return <Navigate to="/" replace />;
  const filtered = articles ? articles.filter((item) => item.category === category) : null;
  return <ListingPage title={category} articles={filtered} latest={latest} failed={failed} hideTags emptyText="इस सेक्शन में अभी कोई खबर उपलब्ध नहीं है।" />;
}

function VideosPage({ articles, latest, failed }) {
  const filtered = articles ? articles.filter((item) => item.category === 'वीडियो न्यूज़' || item.video_url) : null;
  return <ListingPage title="वीडियो न्यूज़" articles={filtered} latest={latest} failed={failed} emptyText="अभी कोई वीडियो खबर उपलब्ध नहीं है।" />;
}

function SearchPage({ articles, latest }) {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const [searchableArticles, setSearchableArticles] = useState(null);
  const [searchFailed, setSearchFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getPublishedArticles({ includeContent: true }).then((rows) => {
      if (!cancelled) setSearchableArticles(rows);
    }).catch(() => { if (!cancelled) setSearchFailed(true); });
    return () => { cancelled = true; };
  }, []);
  const pool = searchableArticles || articles;
  const results = useMemo(() => (pool && query ? searchArticles(pool, query) : []), [pool, query]);
  let emptyText = 'खबर खोजने के लिए ऊपर कोई शब्द लिखें।';
  if (query) emptyText = searchableArticles ? 'कोई परिणाम नहीं मिला। दूसरे शब्द से खोजें।' : searchFailed ? 'पूरी खोज लोड नहीं हो सकी। कृपया दोबारा कोशिश करें।' : 'खोज जारी है...';

  return (
    <ListingPage
      title={query ? `खोज परिणाम: ${query}` : 'खबरें खोजें'}
      articles={query && !pool ? null : results}
      latest={latest}
      emptyText={emptyText}
    >
      <SearchForm key={query} initial={query} className="page-search" autoFocus={!query} />
    </ListingPage>
  );
}

/* ---------- Shell parts ---------- */

function SearchForm({ initial = '', className = '', autoFocus = false, inputId, onDone }) {
  const navigate = useNavigate();
  const [value, setValue] = useState(initial);
  function submit(event) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    onDone?.();
  }
  return (
    <form className={`search-box ${className}`} role="search" onSubmit={submit}>
      <Search size={19} aria-hidden="true" />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="खबरें, शहर या विषय खोजें"
        aria-label="खबरें खोजें"
        enterKeyHint="search"
        autoFocus={autoFocus}
      />
      <button type="submit" className="search-submit">खोजें</button>
    </form>
  );
}

function SocialLinks({ size = 20, labeled = false, className = '' }) {
  return (
    <div className={`social-links ${className}`}>
      {socialLinks.map(([label, href, Icon]) => (
        <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={labeled ? undefined : label} className="social-link" data-network={label.toLowerCase()}>
          <Icon size={size} aria-hidden="true" />
          {labeled ? <span>{label}</span> : null}
        </a>
      ))}
    </div>
  );
}

function Header({ today, weatherLabel, onOpenEPaper, onInstall }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isArticle = pathname.startsWith('/article/');

  function goBack() {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  }

  return (
    <header className="site-header">
      <div className="utility-bar">
        <div className="container utility-inner">
          <span className="utility-info"><span>{today}</span><span>{weatherLabel}</span></span>
          <span className="utility-links">
            <SocialLinks size={16} />
            <a href={PHONE_LINK} className="utility-phone"><Phone size={14} aria-hidden="true" /> {PHONE_DISPLAY}</a>
          </span>
        </div>
      </div>
      <div className="masthead">
        <div className={`container masthead-inner${onInstall ? ' has-install' : ''}${isArticle ? ' is-article' : ''}`}>
          {isArticle ? (
            <button type="button" className="icon-btn back-btn" onClick={goBack} aria-label="पिछले पेज पर जाएँ"><ChevronLeft size={26} aria-hidden="true" /></button>
          ) : null}
          <Link to="/" className="brand-link" aria-label="सत्यजय टाइम्स होम पेज">
            <img src={logo} alt="" width="64" height="64" className="brand-logo" />
            <span className="brand-text">
              <span className="brand-name">सत्यजय टाइम्स</span>
              <span className="brand-tagline">हिंदी दैनिक समाचार पत्र<span className="brand-tagline-extra"> · सत्य का प्रहरी आपके हाथ</span></span>
            </span>
          </Link>
          <SearchForm className="header-search" />
          {onInstall ? (
            <button type="button" className="btn btn-light app-btn" onClick={onInstall}>
              <Download size={18} aria-hidden="true" />
              <span className="label-long">ऐप डाउनलोड करें</span><span className="label-short">ऐप डाउनलोड</span>
            </button>
          ) : null}
          <ContactMenu />
          <button type="button" className="btn btn-light epaper-btn" onClick={onOpenEPaper} aria-haspopup="dialog">
            <Newspaper size={19} aria-hidden="true" />
            <span className="label-long">आज का ई-पेपर</span><span className="label-short">ई-पेपर</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function CategoryNav() {
  const listRef = useRef(null);
  const { pathname } = useLocation();
  // Keep the selected category visible when the list scrolls sideways on small screens.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector('a.active');
    if (list && active) list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);
  return (
    <nav className="cat-nav" aria-label="श्रेणियाँ">
      <div className="container cat-nav-inner" ref={listRef}>
        {navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.to === '/'} className="cat-link">{item.label}</NavLink>)}
      </div>
    </nav>
  );
}

function Ticker({ tickers }) {
  const items = tickers.map((item) => (typeof item === 'string' ? item : item?.text)).filter(Boolean);
  if (!items.length) return null;
  const duration = Math.max(25, Math.round(items.join(' ').length * 0.22));
  return (
    <div className="ticker" role="region" aria-label="ब्रेकिंग खबरें">
      <div className="container ticker-inner">
        <span className="ticker-badge">ब्रेकिंग</span>
        <div className="ticker-track">
          <div className="ticker-move" style={{ animationDuration: `${duration}s` }}>
            {[0, 1].map((copy) => (
              <span key={copy} className="ticker-group" aria-hidden={copy === 1 ? 'true' : undefined}>
                {items.map((text, index) => <span key={index} className="ticker-item">{text}</span>)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Save the no-internet page on the phone, so it shows instead of the browser's error page.
 * It shares OneSignal's worker file, because a site can have only one worker for all its pages.
 */
function registerOfflinePage() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return undefined;
  const register = () => navigator.serviceWorker.register('/OneSignalSDKWorker.js', { scope: '/' })
    .catch((error) => console.warn('Offline page could not be saved.', error));
  if (document.readyState === 'complete') { register(); return undefined; }
  window.addEventListener('load', register, { once: true });
  return () => window.removeEventListener('load', register);
}

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

function OfflineBar() {
  const online = useOnline();
  return (
    <div className="offline-region" role="status" aria-live="polite">
      {!online && <div className="offline-bar"><WifiOff size={20} aria-hidden="true" />इंटरनेट नहीं है, नई खबरें नहीं खुलेंगी</div>}
    </div>
  );
}

function TabBar({ onOpenEPaper, onOpenCategories, onOpenSearch }) {
  const { pathname } = useLocation();
  // Article pages show their own share bar in this spot.
  if (pathname.startsWith('/article/')) return null;
  return (
    <nav className="tab-bar" aria-label="मुख्य मेन्यू">
      <NavLink to="/" end className="tab"><Home size={23} aria-hidden="true" /><span>होम</span></NavLink>
      <button type="button" className={`tab ${pathname.startsWith('/category/') ? 'active' : ''}`} onClick={onOpenCategories} aria-haspopup="dialog">
        <LayoutGrid size={23} aria-hidden="true" /><span>श्रेणियाँ</span>
      </button>
      <NavLink to="/videos" className="tab"><PlayCircle size={23} aria-hidden="true" /><span>वीडियो</span></NavLink>
      <button type="button" className="tab" onClick={onOpenEPaper} aria-haspopup="dialog"><Newspaper size={23} aria-hidden="true" /><span>ई-पेपर</span></button>
      <button type="button" className={`tab${pathname === '/search' ? ' active' : ''}`} onClick={onOpenSearch} aria-haspopup="dialog">
        <Search size={23} aria-hidden="true" /><span>खोज</span>
      </button>
    </nav>
  );
}

/** "संपर्क करें" button in the header; opens a small menu with call, email, address and social links. */
function ContactMenu() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        wrapRef.current?.querySelector('.contact-btn')?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="contact-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`btn btn-light app-btn contact-btn${open ? ' is-open' : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="contact-menu"
      >
        <Headset size={18} aria-hidden="true" />
        <span className="contact-label">संपर्क करें</span>
      </button>
      {/* Catches the tap outside the menu so it only closes the menu and doesn't open a story. */}
      {open ? <div className="contact-backdrop" onClick={close} aria-hidden="true" /> : null}
      {open ? (
        <div id="contact-menu" className="contact-menu" role="region" aria-label="संपर्क करें">
          <a href={PHONE_LINK} className="contact-row" onClick={close}>
            <span className="contact-icon contact-icon--call"><Phone size={18} aria-hidden="true" /></span>
            <span><b>कॉल करें</b><small>{PHONE_DISPLAY}</small></span>
          </a>
          <a href={`mailto:${EMAIL}`} className="contact-row" onClick={close}>
            <span className="contact-icon"><Mail size={18} aria-hidden="true" /></span>
            <span><b>ईमेल भेजें</b><small>{EMAIL}</small></span>
          </a>
          <a href={MAP_LINK} target="_blank" rel="noreferrer" className="contact-row" onClick={close}>
            <span className="contact-icon"><MapPin size={18} aria-hidden="true" /></span>
            <span><b>पता</b><small>{ADDRESS}</small></span>
          </a>
          <div className="contact-sep" />
          <p className="contact-follow">हमें फ़ॉलो करें</p>
          <SocialLinks size={19} className="contact-social" />
        </div>
      ) : null}
    </div>
  );
}

function ScrollToTop() {
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();
  // A new page starts at the top; Back keeps the browser's saved position.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, search, navigationType]);
  return null;
}

/** Date and weather on phones and tablets (desktop has the top strip). */
function MobileInfo({ today, weatherLabel }) {
  return (
    <div className="container mobile-info">
      <div className="mobile-dateline"><span>{today}</span><span>{weatherLabel}</span></div>
    </div>
  );
}

function SearchSheet({ onClose }) {
  return (
    <Dialog label="खबरें खोजें" onClose={onClose} overlayClassName="modal--top" className="search-sheet" focusSelector="#search-sheet-input">
      <div className="dialog-head">
        <h2>खबरें खोजें</h2>
        <button type="button" className="icon-btn dialog-close" onClick={onClose} aria-label="बंद करें"><X size={22} aria-hidden="true" /></button>
      </div>
      <SearchForm inputId="search-sheet-input" className="sheet-search" onDone={onClose} />
      <p className="sheet-hint">या कोई श्रेणी चुनें</p>
      <div className="sheet-chips">
        {navItems.slice(1).map((item) => <Link key={item.to} to={item.to} className="cat-link" onClick={onClose}>{item.label}</Link>)}
      </div>
    </Dialog>
  );
}

function CategorySheet({ onClose }) {
  return (
    <Dialog label="सभी श्रेणियाँ" onClose={onClose} overlayClassName="modal--sheet" className="sheet">
      <div className="dialog-head">
        <h2>सभी श्रेणियाँ</h2>
        <button type="button" className="icon-btn dialog-close" onClick={onClose} aria-label="बंद करें"><X size={22} aria-hidden="true" /></button>
      </div>
      <div className="sheet-grid">
        {navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.to === '/'} className="sheet-item" onClick={onClose}>{item.label}</NavLink>)}
      </div>
    </Dialog>
  );
}

function EPaperPopup({ epaper, onClose }) {
  const hasPdf = epaper.pdf_url && epaper.pdf_url !== '#';
  return (
    <Dialog label="आज का ई-पेपर" onClose={onClose} className="popup">
      <div className="dialog-head">
        <div>
          <span className="dialog-kicker">आज का ई-पेपर</span>
          <h2>{epaper.title}</h2>
        </div>
        <button type="button" className="icon-btn dialog-close" onClick={onClose} aria-label="बंद करें"><X size={22} aria-hidden="true" /></button>
      </div>
      <img className="popup-cover" src={epaper.image_url || '/epaper-cover.svg'} alt={`${epaper.title} का पहला पन्ना`} />
      <div className="popup-actions">
        {hasPdf ? <a className="btn btn-primary" href={epaper.pdf_url} target="_blank" rel="noopener noreferrer"><Download size={19} aria-hidden="true" /> PDF डाउनलोड करें</a> : null}
        <button type="button" className="btn btn-outline" onClick={onClose}>बाद में पढ़ें</button>
      </div>
    </Dialog>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <img src={logo} alt="" width="56" height="56" />
          <div>
            <p className="footer-name">सत्यजय टाइम्स</p>
            <p>हिंदी दैनिक समाचार पत्र · सत्य का प्रहरी आपके हाथ</p>
          </div>
        </div>
        <div className="footer-col">
          <h2>संपर्क</h2>
          <p><MapPin size={18} aria-hidden="true" />{ADDRESS}</p>
          <p><a href={PHONE_LINK}><Phone size={18} aria-hidden="true" />{PHONE_DISPLAY}</a></p>
          <p><a href={`mailto:${EMAIL}`}><Mail size={18} aria-hidden="true" />{EMAIL}</a></p>
        </div>
        <div className="footer-col">
          <h2>हमसे जुड़ें</h2>
          <SocialLinks size={18} labeled className="footer-social" />
        </div>
      </div>
      <div className="container footer-bottom">© {new Date().getFullYear()} सत्यजय टाइम्स। सर्वाधिकार सुरक्षित।</div>
    </footer>
  );
}

createRoot(document.getElementById('root')).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>,
);
