import { Request, Response } from 'express';
import axios from 'axios';
import { URL } from 'url';
import { StalkerService } from './stalkerService.js';

export async function handleStreamProxy(req: Request, res: Response) {
  const targetUrl = req.query.url as string;
  const macAddress = (req.query.mac as string) || '00:1A:79:00:00:00';

  if (!targetUrl) {
    res.status(400).send('Missing target url query parameter');
    return;
  }

  try {
    const headers = StalkerService.buildHeaders(macAddress);

    // Some stream servers require VLC or MAG headers
    headers['User-Agent'] = 'VLC/3.0.18 LibVLC/3.0.18';
    headers['Accept'] = '*/*';

    const response = await axios.get(targetUrl, {
      headers,
      responseType: 'arraybuffer',
      timeout: 15000,
      maxRedirects: 5,
      validateStatus: (status) => status < 400
    });

    const contentType = String(response.headers['content-type'] || '');
    const isM3U8 = targetUrl.includes('.m3u8') || contentType.includes('mpegurl') || contentType.includes('x-mpegurl');

    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');

    if (isM3U8) {
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      const playlistText = Buffer.from(response.data).toString('utf-8');

      // Rewrite relative URLs inside m3u8 to point back through the proxy
      const parsedBaseUrl = new URL(targetUrl);
      const lines = playlistText.split('\n');

      const rewritten = lines.map(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) {
          return line;
        }

        // It's a URI line (either relative or absolute)
        let resolvedUri = trimmed;
        try {
          resolvedUri = new URL(trimmed, parsedBaseUrl.href).href;
        } catch {
          // Keep as is if URL parse fails
        }

        // Route through our proxy
        return `/api/stream-proxy?url=${encodeURIComponent(resolvedUri)}&mac=${encodeURIComponent(macAddress)}`;
      }).join('\n');

      res.send(rewritten);
    } else {
      // Direct stream / TS segment / MP4
      res.setHeader('Content-Type', contentType || 'video/mp2t');
      res.send(response.data);
    }
  } catch (err: any) {
    console.error(`Stream proxy error for ${targetUrl}:`, err.message);
    res.status(502).json({
      error: 'Failed to proxy media stream',
      message: err.message,
      targetUrl
    });
  }
}
