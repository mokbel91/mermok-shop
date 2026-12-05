import { revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

/** Signed on-demand revalidation, called by the API when editors publish. */
export async function POST(req: NextRequest) {
  if (req.headers.get('x-revalidate-secret') !== (process.env.REVALIDATE_SECRET ?? 'change-me-revalidate')) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { tags } = (await req.json().catch(() => ({ tags: [] }))) as { tags?: string[] };
  const known = new Set(['products', 'categories', 'pages', 'faq', 'settings', 'redirects', 'texts']);
  const applied = (tags ?? []).map((t) => t.split(':')[0]).filter((t) => known.has(t));
  for (const tag of new Set(applied)) revalidateTag(tag);
  return NextResponse.json({ ok: true, revalidated: [...new Set(applied)] });
}
