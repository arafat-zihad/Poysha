const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Maintenance | Poysha</title>
  <link rel="icon" href="/favicon.png">
  <style>
    body { margin: 0; background: #f5f5f5; color: #171717; font: 1rem/1.5 system-ui, sans-serif; }
    main { box-sizing: border-box; display: grid; min-height: 100vh; padding: 1.25rem; place-items: center; }
    section { box-sizing: border-box; width: min(100%, 28rem); padding: 1.75rem; text-align: center; background: white; border: 1px solid #e5e5e5; border-radius: 1.5rem; box-shadow: 0 1px 3px #0001; }
    img { border-radius: .75rem; vertical-align: middle; }
    h1 { margin: 1.25rem 0 .5rem; font-size: 1.5rem; letter-spacing: -.025em; }
    p { margin: 0; color: #525252; }
  </style>
</head>
<body>
  <main>
    <section>
      <img src="/poysha-logo.png" alt="" width="48" height="48">
      <h1>Poysha is under maintenance</h1>
      <p>Please check back shortly.</p>
    </section>
  </main>
</body>
</html>`;

export function GET() {
  return new Response(page, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "120",
    },
  });
}
