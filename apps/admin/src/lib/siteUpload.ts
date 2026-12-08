/**
 * Uploads a video / GIF straight to the API (not through the admin proxy, which limits big bodies).
 * Returns the public URL of the stored file.
 */
export async function uploadSiteFile(file: Blob): Promise<string> {
  const apiOrigin = window.location.origin.replace('//admin.', '//api.');
  const send = () => {
    const fd = new FormData();
    fd.append('file', file);
    return fetch(`${apiOrigin}/admin/media/file`, { method: 'POST', body: fd, credentials: 'include' });
  };
  let res = await send();
  if (res.status === 401) {
    await fetch('/api/v1/auth/staff/refresh', { method: 'POST', credentials: 'include' });
    res = await send();
  }
  const json = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
  if (!res.ok || !json.url) throw new Error(json.message ?? `Upload failed (${res.status})`);
  return json.url;
}
