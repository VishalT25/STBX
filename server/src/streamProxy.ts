import { Request, Response } from 'express';
import axios from 'axios';
import http from 'http';
import https from 'https';
import { URL } from 'url';
import os from 'os';
import { StalkerService } from './stalkerService.js';
import { appendServerLog } from './index.js';

// Persistent HTTP keep-alive connection pool to prevent socket churn & CDN rate-limiting aborts
const proxyHttpAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 64,
  maxFreeSockets: 16,
  timeout: 60000
});

const proxyHttpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 64,
  maxFreeSockets: 16,
  timeout: 60000
});

// Upstream CDN Session Cookie Store (persists cookies across redirect chains and segment requests)
const cdnCookieJar = new Map<string, string>();

function getStoredCookies(url: string): string {
  try {
    const u = new URL(url);
    const hostCookie = cdnCookieJar.get(u.hostname);
    const pathPrefix = u.pathname.split('/').filter(Boolean)[0];
    const pathCookie = pathPrefix ? cdnCookieJar.get(pathPrefix) : undefined;

    const parts: string[] = [];
    if (hostCookie) parts.push(hostCookie);
    if (pathCookie && pathCookie !== hostCookie) parts.push(pathCookie);
    return parts.join('; ');
  } catch {
    return '';
  }
}

function storeResponseCookies(url: string, setCookieHeader: any) {
  if (!setCookieHeader) return;
  try {
    const cookies = Array.isArray(setCookieHeader)
      ? setCookieHeader.map(c => c.split(';')[0]).join('; ')
      : String(setCookieHeader).split(';')[0];
    if (!cookies) return;

    const u = new URL(url);
    if (cdnCookieJar.size > 500) {
      cdnCookieJar.clear();
    }
    cdnCookieJar.set(u.hostname, cookies);
    const pathPrefix = u.pathname.split('/').filter(Boolean)[0];
    if (pathPrefix) {
      cdnCookieJar.set(pathPrefix, cookies);
    }
  } catch {
    // ignore
  }
}

function getLanIp(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal && iface.address !== '127.0.0.1') {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

export async function handleStreamProxy(req: Request, res: Response) {
  const targetUrl = req.query.url as string;
  const macAddress = (req.query.mac as string) || '00:1A:79:00:00:00';

  if (!targetUrl) {
    res.status(400).send('Missing target url query parameter');
    return;
  }

  try {
    const parsedTarget = new URL(targetUrl);
    if (parsedTarget.protocol !== 'http:' && parsedTarget.protocol !== 'https:') {
      res.status(400).send('Only http:// and https:// stream URLs are supported');
      return;
    }
  } catch {
    res.status(400).send('Invalid target url');
    return;
  }

  try {
    const cleanUrl = targetUrl.split('?')[0].toLowerCase();
    const isM3U8Url = cleanUrl.endsWith('.m3u8') || targetUrl.includes('.m3u8');

    const headers = StalkerService.buildHeaders(macAddress, undefined, targetUrl);
    headers['Accept'] = '*/*';

    // Append any stored CDN session cookies
    const storedCookies = getStoredCookies(targetUrl);
    if (storedCookies) {
      headers['Cookie'] = headers['Cookie'] ? `${headers['Cookie']}; ${storedCookies}` : storedCookies;
    }

    const axiosHeaders: Record<string, string> = { ...headers };
    
    // For M3U8 text manifests, NEVER pass Range header upstream (avoids partial byte slicing of playlists)
    if (!isM3U8Url && req.headers.range) {
      axiosHeaders['Range'] = req.headers.range as string;
    }

    // CORS & Low-Latency Streaming Headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Accept-Ranges', 'bytes');

    if (isM3U8Url) {
      // M3U8 Playlists: buffered read so URLs can be rewritten to flow through proxy
      const response = await axios.get(targetUrl, {
        headers: axiosHeaders,
        responseType: 'arraybuffer',
        httpAgent: proxyHttpAgent,
        httpsAgent: proxyHttpsAgent,
        timeout: 15000,
        maxRedirects: 5,
        validateStatus: (status) => status < 400
      });

      // Capture any session cookies returned by edge streaming node
      storeResponseCookies(targetUrl, response.headers['set-cookie']);

      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');

      const playlistText = Buffer.from(response.data).toString('utf-8');

      // CRUCIAL FIX: Extract the effective base URL after following any HTTP 301/302 redirects.
      // Load balancers (e.g. 185.246.209.231) redirect to dynamic edge nodes (e.g. 185.59.223.242:18999).
      // Child tracks (tracks-v1a1/mono.m3u8) and segments must be resolved against the redirected edge node!
      const effectiveBaseUrl =
        (response.request as any)?.res?.responseUrl ||
        (response.request as any)?._redirectable?._currentUrl ||
        targetUrl;
      const parsedBaseUrl = new URL(effectiveBaseUrl);

      // Also store cookies under the redirected host
      storeResponseCookies(effectiveBaseUrl, response.headers['set-cookie']);

      const lines = playlistText.split('\n');
      const hostHeader = req.get('host') || 'localhost:3001';
      const proxyBase = `http://${hostHeader}/api/stream-proxy`;

      const rewritten = lines.map(line => {
        const trimmed = line.trim();
        if (!trimmed) return line;

        // Check if it is an EXT tag containing URI="..." (e.g. #EXT-X-MEDIA, #EXT-X-KEY, #EXT-X-MAP)
        if (trimmed.startsWith('#')) {
          if (trimmed.includes('URI="')) {
            return trimmed.replace(/URI="([^"]+)"/g, (match, uri) => {
              try {
                const resolvedUrlObj = new URL(uri, parsedBaseUrl.href);
                if (parsedBaseUrl.search && !resolvedUrlObj.search) {
                  resolvedUrlObj.search = parsedBaseUrl.search;
                }
                return `URI="${proxyBase}?url=${encodeURIComponent(resolvedUrlObj.href)}&mac=${encodeURIComponent(macAddress)}"`;
              } catch {
                return match;
              }
            });
          }
          return line;
        }

        // Segment or child playlist URI line (either relative or absolute)
        let resolvedUri = trimmed;
        try {
          const resolvedUrlObj = new URL(trimmed, parsedBaseUrl.href);
          // Preserve query parameters if child does not specify its own
          if (parsedBaseUrl.search && !resolvedUrlObj.search) {
            resolvedUrlObj.search = parsedBaseUrl.search;
          }
          resolvedUri = resolvedUrlObj.href;
        } catch {
          // Keep as is if URL parse fails
        }

        return `${proxyBase}?url=${encodeURIComponent(resolvedUri)}&mac=${encodeURIComponent(macAddress)}`;
      }).join('\n');

      res.setHeader('Content-Length', Buffer.byteLength(rewritten, 'utf-8'));
      res.send(rewritten);
    } else {
      // Media Segments (.ts, .mp4, audio): Direct streaming pipe with persistent keep-alive
      const response = await axios.get(targetUrl, {
        headers: axiosHeaders,
        responseType: 'stream',
        httpAgent: proxyHttpAgent,
        httpsAgent: proxyHttpsAgent,
        timeout: 25000,
        maxRedirects: 5,
        validateStatus: (status) => status < 400
      });

      // Capture any cookies from segment responses
      storeResponseCookies(targetUrl, response.headers['set-cookie']);

      let contentType = String(response.headers['content-type'] || '');
      if (cleanUrl.endsWith('.ts') || !contentType || contentType === 'application/octet-stream' || contentType === 'text/plain') {
        contentType = 'video/mp2t';
      }

      // Immutable media fragments can be cached by player/AirPlay receivers for instant buffering
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      if (response.headers['content-length']) {
        res.setHeader('Content-Length', String(response.headers['content-length']));
      }
      if (response.headers['content-range']) {
        res.setHeader('Content-Range', response.headers['content-range']);
        res.status(206);
      }

      // Cleanup upstream connection only if client aborted before download completed
      req.on('close', () => {
        if (!res.writableEnded && !res.writableFinished && !response.data.destroyed) {
          response.data.destroy();
        }
      });

      response.data.on('error', (err: any) => {
        if (err.message !== 'aborted' && !res.writableEnded) {
          const logMsg = `Stream pipe error for ${targetUrl}: ${err.message}`;
          console.error(logMsg);
          appendServerLog(`[STREAM PIPE ERROR] ${logMsg}`);
        }
        if (!res.headersSent) {
          res.status(502).end();
        }
      });

      response.data.pipe(res);
    }
  } catch (err: any) {
    const errMsg = `Stream proxy error for ${targetUrl}: ${err.message}`;
    console.error(errMsg);
    appendServerLog(`[PROXY ERROR] ${errMsg}`);
    if (!res.headersSent) {
      res.status(502).json({
        error: 'Failed to proxy media stream',
        message: err.message,
        targetUrl
      });
    }
  }
}
