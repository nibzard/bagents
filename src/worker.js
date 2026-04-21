export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Admin endpoint to query results
    if (url.pathname === '/admin/probe') {
      const auth = request.headers.get('Authorization');
      if (auth !== `Bearer ${env.ADMIN_TOKEN}`) {
        return new Response('Unauthorized', { status: 401 });
      }
      return handleAdmin(request, env, url);
    }

    const probe = url.searchParams.get('ai');

    // Capture the same fields as the nginx probe, plus CF-specific richness
    const logEntry = {
      time: new Date().toISOString(),
      ip: request.headers.get('CF-Connecting-IP') || '',
      uri: url.pathname + url.search,
      ua: request.headers.get('User-Agent') || '',
      referer: request.headers.get('Referer') || '',
      accept: request.headers.get('Accept') || '',
      probe: probe || 'organic',
      country: request.cf?.country || '',
      asn: String(request.cf?.asn || ''),
      colo: request.cf?.colo || '',
    };

    // Log asynchronously — don't block the response
    ctx.waitUntil(
      env.DB.prepare(
        `INSERT INTO probe_logs (time, ip, uri, status, ua, referer, accept, probe, country, asn, colo)
         VALUES (?1, ?2, ?3, 200, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`
      ).bind(
        logEntry.time,
        logEntry.ip,
        logEntry.uri,
        logEntry.ua,
        logEntry.referer,
        logEntry.accept,
        logEntry.probe,
        logEntry.country,
        logEntry.asn,
        logEntry.colo
      ).run()
    );

    // Return a simple page that assistants can summarize
    return new Response(generatePage(probe), {
      headers: { 'Content-Type': 'text/html' },
    });
  }
};

function generatePage(probe) {
  return `<!DOCTYPE html>
<html>
<head><title>AI Traffic Probe${probe ? ` - ${probe}` : ''}</title></head>
<body>
<h1>AI Traffic Probe</h1>
<p>This page is instrumented to detect how AI assistants fetch web content.</p>
${probe ? `<p>Probe source: ${probe}</p>` : '<p>No probe parameter detected.</p>'}
<p>Time: ${new Date().toISOString()}</p>
<p>Each request to this page is logged with full headers for analysis.</p>
</body>
</html>`;
}

async function handleAdmin(request, env, url) {
  const groupBy = url.searchParams.get('group') || 'recent';

  if (groupBy === 'ua') {
    const results = await env.DB.prepare(
      `SELECT ua, probe, COUNT(*) as hits,
              GROUP_CONCAT(DISTINCT ip) as ips
       FROM probe_logs
       GROUP BY ua, probe
       ORDER BY hits DESC`
    ).all();
    return Response.json(results.results);
  }

  if (groupBy === 'timeline') {
    const results = await env.DB.prepare(
      `SELECT probe, substr(time, 1, 16) as minute, COUNT(*) as hits
       FROM probe_logs
       GROUP BY probe, minute
       ORDER BY minute`
    ).all();
    return Response.json(results.results);
  }

  if (groupBy === 'bots') {
    const results = await env.DB.prepare(
      `SELECT ua, COUNT(*) as hits
       FROM probe_logs
       WHERE ua LIKE '%bot%'
          OR ua LIKE '%Bot%'
          OR ua LIKE '%crawler%'
          OR ua LIKE '%Crawler%'
          OR ua LIKE '%spider%'
          OR ua LIKE '%ChatGPT%'
          OR ua LIKE '%Claude%'
          OR ua LIKE '%Perplexity%'
          OR ua LIKE '%Manus%'
          OR ua LIKE '%Meta%'
          OR ua LIKE '%Google%'
          OR ua LIKE '%OAI%'
          OR ua LIKE '%CCBot%'
       GROUP BY ua
       ORDER BY hits DESC`
    ).all();
    return Response.json(results.results);
  }

  // Default: recent entries
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '100'), 1000);
  const results = await env.DB.prepare(
    `SELECT * FROM probe_logs ORDER BY id DESC LIMIT ?1`
  ).bind(limit).all();
  return Response.json(results.results);
}
