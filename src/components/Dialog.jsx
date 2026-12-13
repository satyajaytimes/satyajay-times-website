import { useEffect, useRef } from 'react';

/**
 * Accessible pop-up: closes on Escape or a tap outside, stops the page behind
 * from scrolling, and returns focus to the button that opened it.
 */
export default function Dialog({ label, onClose, className = '', overlayClassName = '', focusSelector, children }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const onKey = (event) => { if (event.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    (focusSelector && panel?.querySelector(focusSelector) || panel?.querySelector('button, a[href]'))?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (opener && typeof opener.focus === 'function') opener.focus();
    };
  }, []);

  return (
    <div className={`modal ${overlayClassName}`} onMouseDown={(event) => { if (event.target === event.currentTarget) closeRef.current(); }}>
      <div ref={panelRef} className={className} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
