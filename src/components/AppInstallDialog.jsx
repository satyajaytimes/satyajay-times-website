import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Chrome, Compass, Download, EllipsisVertical, Share, SquarePlus, X } from 'lucide-react';
import Dialog from './Dialog';
import { detectEnvironment, openInChromeUrl, useInstall } from '../lib/install';

const Icon = ({ as: Component, label }) => <Component size={17} aria-label={label} className="inline-icon" />;

function steps(env) {
  if (env.os === 'ios') {
    if (env.browser === 'in-app') {
      return [
        <>नीचे या ऊपर <b>…</b> / <b>Safari</b> <Icon as={Compass} label="Safari" /> बटन दबाकर यह पेज <b>Safari में खोलें</b></>,
        <>Safari में नीचे <b>शेयर</b> <Icon as={Share} label="शेयर" /> बटन दबाएँ</>,
        <><b>“होम स्क्रीन में जोड़ें”</b> <Icon as={SquarePlus} label="" /> चुनकर <b>जोड़ें</b> दबाएँ</>,
      ];
    }
    const shareSpot = env.browser === 'ios-chrome' ? 'ऊपर एड्रेस बार में' : 'नीचे';
    return [
      <>{shareSpot} <b>शेयर</b> बटन <Icon as={Share} label="शेयर" /> दबाएँ</>,
      <>सूची में <b>“होम स्क्रीन में जोड़ें”</b> / <b>“Add to Home Screen”</b> <Icon as={SquarePlus} label="" /> चुनें</>,
      <>ऊपर दाईं ओर <b>जोड़ें / Add</b> दबाएँ</>,
    ];
  }
  if (env.browser === 'in-app') {
    return [
      <>ऊपर दिया <b>“Chrome में खोलें”</b> बटन दबाएँ</>,
      <>Chrome में यह पेज खुलने पर <b>“ऐप डाउनलोड करें”</b> दबाएँ</>,
      <><b>इंस्टॉल</b> दबाएँ — ऐप होम स्क्रीन पर आ जाएगा</>,
    ];
  }
  return [
    <>ब्राउज़र में ऊपर दाईं ओर <b>मेन्यू</b> <Icon as={EllipsisVertical} label="मेन्यू" /> दबाएँ</>,
    <><b>“ऐप इंस्टॉल करें”</b> या <b>“होम स्क्रीन में जोड़ें”</b> चुनें</>,
    <><b>इंस्टॉल</b> दबाकर पुष्टि करें</>,
  ];
}

/**
 * App download pop-up. It shows the phone's own install button where the browser offers one,
 * a "open in Chrome" button inside WhatsApp and similar apps on Android, and steps everywhere else.
 */
export default function AppInstallDialog({ onClose }) {
  const env = useMemo(() => detectEnvironment(), []);
  const install = useInstall();
  const [result, setResult] = useState('');
  // Chrome can take a moment to offer its install box; show steps only after a short wait.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setWaited(true), 1500);
    return () => clearTimeout(id);
  }, []);

  const onAndroid = env.os === 'android';
  const inApp = env.browser === 'in-app';
  const chromeUrl = onAndroid ? openInChromeUrl(window.location.href) : '';
  const done = result === 'accepted' || install.justInstalled;

  async function runPrompt() {
    setResult(await install.prompt());
  }

  let body;
  if (done || install.installed) {
    body = (
      <div className="install-done">
        <CheckCircle2 size={44} aria-hidden="true" />
        <p><b>ऐप इंस्टॉल हो गया</b></p>
        <p>होम स्क्रीन पर <b>सत्यजय टाइम्स</b> का आइकन दबाकर खबरें पढ़ें।</p>
      </div>
    );
  } else if (install.canPrompt) {
    body = (
      <>
        <button type="button" className="btn btn-primary install-main" onClick={runPrompt}>
          <Download size={20} aria-hidden="true" />ऐप डाउनलोड करें
        </button>
        <p className="install-note">अगले बॉक्स में <b>इंस्टॉल</b> दबाएँ। ऐप होम स्क्रीन पर आ जाएगा।</p>
      </>
    );
  } else if (onAndroid && !inApp && !waited) {
    body = <p className="install-note install-wait">तैयार हो रहा है…</p>;
  } else {
    body = (
      <>
        {inApp ? (
          <p className="install-alert">
            {env.app ? `${env.app} के अंदर` : 'इस ऐप के अंदर'} ऐप डाउनलोड नहीं होता, इसलिए पहले यह पेज {onAndroid ? 'Chrome' : 'Safari'} में खोलें।
          </p>
        ) : null}
        {onAndroid ? (
          <a className={`btn ${inApp ? 'btn-primary' : 'btn-outline'} install-main`} href={chromeUrl}>
            <Chrome size={20} aria-hidden="true" />Chrome में खोलें
          </a>
        ) : null}
        <ol className="install-steps">
          {steps(env).map((step, index) => <li key={index}><span className="step-num" aria-hidden="true">{index + 1}</span><span>{step}</span></li>)}
        </ol>
      </>
    );
  }

  return (
    <Dialog label="ऐप डाउनलोड करें" onClose={onClose} className="popup install-help">
      <div className="dialog-head">
        <div>
          <span className="dialog-kicker">मुफ़्त · प्ले स्टोर की ज़रूरत नहीं</span>
          <h2>सत्यजय टाइम्स ऐप डाउनलोड करें</h2>
        </div>
        <button type="button" className="icon-btn dialog-close" onClick={onClose} aria-label="बंद करें"><X size={22} aria-hidden="true" /></button>
      </div>
      <div className="install-app">
        <img src="/icon-192.png" alt="" width="56" height="56" />
        <div><b>सत्यजय टाइम्स</b><span>फरीदाबाद-हरियाणा की ताज़ा खबरें, एक टैप में</span></div>
      </div>
      {body}
    </Dialog>
  );
}
