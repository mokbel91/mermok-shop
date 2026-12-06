'use client';

import { useEffect } from 'react';

/**
 * The admin ("Texts & images") can switch a text off. The API then sends this invisible marker instead of
 * the text, and every element whose only content is the marker is hidden here, so the page layout closes up.
 */
const MARK = '\u2063';
const ATTR = 'data-text-hidden';

function sweep() {
  // elements that got their text back (React re-uses elements) become visible again
  document.querySelectorAll<HTMLElement>(`[${ATTR}]`).forEach((el) => {
    if (!el.textContent?.includes(MARK)) {
      el.style.removeProperty('display');
      el.removeAttribute(ATTR);
    }
  });
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue?.includes(MARK)) continue;
    const el = n.parentElement;
    if (!el || el.hasAttribute(ATTR)) continue;
    if ((el.textContent ?? '').split(MARK).join('').trim() !== '') continue; // other visible text lives in the same element
    el.style.display = 'none';
    el.setAttribute(ATTR, '');
  }
}

export function HiddenTexts() {
  useEffect(() => {
    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sweep);
    };
    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
