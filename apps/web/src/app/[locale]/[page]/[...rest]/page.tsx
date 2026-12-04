import { notFound } from 'next/navigation';

/**
 * Unknown multi-segment paths under a locale (e.g. /de/a/b) render the localized
 * 404. Single-segment paths are handled by /[page] (CMS slugs → notFound otherwise).
 */
export default function CatchAll() {
  notFound();
}
