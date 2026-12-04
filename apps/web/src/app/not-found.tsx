import './globals.css';

/** Fallback for paths outside any locale (the middleware normally adds one). */
export default function RootNotFound() {
  return (
    <html lang="de">
      <body>
        <main style={{ padding: '96px 24px', textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
          <p style={{ fontSize: 96, margin: 0, color: '#dba67c' }}>404</p>
          <h1 style={{ fontFamily: 'Georgia, serif', fontWeight: 500 }}>Seite nicht gefunden · Page not found</h1>
          <p>
            <a href="/de">Zur Startseite</a> · <a href="/en">Back to home</a> · <a href="/ar">العودة إلى الرئيسية</a>
          </p>
        </main>
      </body>
    </html>
  );
}
