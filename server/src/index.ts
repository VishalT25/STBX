import express, { Request, Response } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import os from 'os';
import { StalkerService } from './stalkerService.js';
import { handleStreamProxy } from './streamProxy.js';
import { RatingsService } from './ratingsService.js';
import { SubtitleService } from './subtitleService.js';

dotenv.config();

export function getLanIp(): string {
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

const app = express();
const PORT = process.env.PORT || 3001;

// In-memory ring buffer for telemetry diagnostics
const LOG_BUFFER_CAP = 100;
export const recentServerLogs: string[] = [];

export function appendServerLog(msg: string) {
  const ts = new Date().toISOString().substring(11, 23);
  recentServerLogs.push(`[${ts}] ${msg.trim()}`);
  if (recentServerLogs.length > LOG_BUFFER_CAP) {
    recentServerLogs.shift();
  }
}

// Disable ETags globally so live media playlists and TS chunks are never cached with 304
app.set('etag', false);

app.use(cors());
app.use(express.json());

// Custom morgan logger that writes to both console and telemetry buffer
app.use(
  morgan((tokens, req, res) => {
    const status = tokens.status(req, res);
    const line = `[SERVER] ${tokens.method(req, res)} ${tokens.url(req, res)} ${status} ${tokens['response-time'](req, res)} ms - ${tokens.res(req, res, 'content-length') || '-'}`;
    appendServerLog(line);
    return line;
  })
);

// Telemetry Logs Endpoint
app.get('/api/logs', (req: Request, res: Response) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
  const logs = recentServerLogs.slice(-limit);
  res.json({ logs });
});

// Network Info for AirPlay / Local LAN devices
app.get('/api/network-info', (req: Request, res: Response) => {
  const lanIp = getLanIp();
  res.json({
    lanIp,
    port: PORT,
    proxyBase: `http://${lanIp}:${PORT}/api/stream-proxy`
  });
});

// Health check
app.get('/api/health', (req: Request, res: Response) => {
  const lanIp = getLanIp();
  res.json({
    status: 'online',
    service: 'STBX IPTV Stalker Proxy Server',
    version: '1.0.0',
    lanIp,
    proxyBase: `http://${lanIp}:${PORT}/api/stream-proxy`,
    timestamp: new Date().toISOString()
  });
});

// Stream Proxy
app.get('/api/stream-proxy', handleStreamProxy);

// Test Connection
app.post('/api/stalker/test-connection', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, serialNumber, deviceId, deviceId2, signature, hwVersion, stbType, sendHwInfo, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    // Return instant simulated diagnostic for demo mode
    return res.json({
      success: true,
      pingMs: 24,
      token: 'demo_session_token_stbxiptv_98234',
      accountValid: true,
      accountStatus: 'Demo Mode (Full Access)',
      expiryDate: 'Lifetime Active (STBX Showcase)',
      genreCount: StalkerService.getDemoGenres().length,
      channelCount: StalkerService.getDemoChannels().length,
      portalName: 'STBX IPTV Cloud Showcase Portal',
      message: 'Demo portal initialized successfully with high-fidelity streaming channels.'
    });
  }

  try {
    const diagnostic = await StalkerService.testConnection(portalUrl, macAddress, {
      serialNumber,
      deviceId,
      deviceId2,
      signature,
      hwVersion,
      stbType,
      sendHwInfo
    });
    res.json(diagnostic);
  } catch (err: any) {
    res.json({
      success: false,
      pingMs: 0,
      accountValid: false,
      accountStatus: 'Unreachable',
      message: err.message || 'Error executing diagnostic against portal'
    });
  }
});

// Clear Portal Cache
app.post('/api/stalker/clear-cache', (_req: Request, res: Response) => {
  const result = StalkerService.clearCache();
  res.json({ success: true, ...result });
});

// Handshake
app.post('/api/stalker/handshake', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, serialNumber, deviceId, deviceId2, signature, hwVersion, stbType, sendHwInfo, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({
      token: 'demo_token_' + Math.random().toString(36).substring(7),
      isDemo: true
    });
  }

  try {
    const result = await StalkerService.handshake(portalUrl, macAddress, {
      serialNumber,
      deviceId,
      deviceId2,
      signature,
      hwVersion,
      stbType,
      sendHwInfo
    });
    res.json(result);
  } catch (err: any) {
    res.status(502).json({ error: 'Handshake failed', message: err.message });
  }
});

// Profile
app.post('/api/stalker/profile', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, serialNumber, deviceId, deviceId2, signature, hwVersion, stbType, sendHwInfo, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({
      id: 'demo_user_1',
      name: 'STBX Premium Explorer',
      status: 1,
      tariff_plan: 'Ultra VIP High-Def',
      expire_date: '2030-12-31',
      active: true,
      package_info: 'All Showcase Categories Unlocked'
    });
  }

  try {
    const profile = await StalkerService.getProfile(portalUrl, macAddress, token, {
      serialNumber,
      deviceId,
      deviceId2,
      signature,
      hwVersion,
      stbType,
      sendHwInfo
    });
    res.json(profile);
  } catch (err: any) {
    res.status(502).json({ error: 'Failed to fetch profile', message: err.message });
  }
});

const isSessionConflictError = (err: any): boolean =>
  String(err?.message || '').toLowerCase().includes('authorization failed');

const sendSessionConflict = (res: Response) =>
  res.status(401).json({
    error: 'SESSION_CONFLICT',
    message: 'Your account was logged in on another device or your session expired.'
  });

// Genres
app.post('/api/stalker/genres', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({ genres: StalkerService.getDemoGenres() });
  }

  try {
    const genres = await StalkerService.getGenres(portalUrl, macAddress, token);
    res.json({ genres: genres || [] });
  } catch (err: any) {
    console.warn(`Genres fetch failed for ${portalUrl}: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.status(502).json({ error: 'Failed to fetch categories', message: err.message, genres: [] });
  }
});

// Channels
app.post('/api/stalker/channels', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, genreId, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({ channels: StalkerService.getDemoChannels(genreId) });
  }

  try {
    const channels = await StalkerService.getChannels(portalUrl, macAddress, token, genreId);
    res.json({ channels: channels || [] });
  } catch (err: any) {
    console.warn(`Channels fetch failed for ${portalUrl}: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.status(502).json({ error: 'Failed to fetch channels', message: err.message, channels: [] });
  }
});

// VOD Categories (Movies)
app.post('/api/stalker/vod-categories', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({ categories: [{ id: '*', title: 'All Movies', alias: 'all' }] });
  }

  try {
    const categories = await StalkerService.getVodCategories(portalUrl, macAddress, token);
    res.json({ categories });
  } catch (err: any) {
    console.warn(`VOD categories fallback: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.json({ categories: [{ id: '*', title: 'All Movies', alias: 'all' }] });
  }
});

// VOD Items (Movies & Feature Films)
app.post('/api/stalker/vod-items', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, categoryId, page, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({ items: StalkerService.getDemoMovies() });
  }

  try {
    const items = await StalkerService.getVodItems(portalUrl, macAddress, token, categoryId, page || 1);
    res.json({ items });
  } catch (err: any) {
    console.warn(`VOD items fallback: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.json({ items: [] });
  }
});

// Series Categories (TV Shows)
app.post('/api/stalker/series-categories', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({ categories: StalkerService.getDemoSeriesCategories() });
  }

  try {
    const categories = await StalkerService.getSeriesCategories(portalUrl, macAddress, token);
    res.json({ categories });
  } catch (err: any) {
    console.warn(`Series categories fallback: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.json({ categories: [{ id: 'all', title: 'All TV Shows', alias: 'all' }] });
  }
});

// Series Items (TV Shows List)
app.post('/api/stalker/series-items', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, categoryId, page, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    const all = StalkerService.getDemoSeries();
    if (!categoryId || categoryId === 'all') {
      return res.json({ items: all });
    }
    return res.json({ items: all.filter(s => s.category_id === categoryId) });
  }

  try {
    const items = await StalkerService.getSeriesItems(portalUrl, macAddress, token, categoryId, page || 1);
    res.json({ items });
  } catch (err: any) {
    console.warn(`Series items fallback: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.json({ items: [] });
  }
});

// Series Details (Seasons & Episodes)
app.post('/api/stalker/series-details', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, seriesId, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    const found = StalkerService.getDemoSeries().find(s => s.id === seriesId);
    return res.json({ seasons: found?.seasons || [] });
  }

  try {
    const details = await StalkerService.getSeriesDetails(portalUrl, macAddress, token, seriesId);
    res.json(details);
  } catch (err: any) {
    console.warn(`Series details fallback: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.json({ seasons: [] });
  }
});

// Universal Search (Live Channels, Movies & Series)
app.post('/api/stalker/search', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, query, mediaType, isDemo } = req.body;

  if (!query || !query.trim()) {
    return res.json({ results: [] });
  }

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    const q = query.toLowerCase().trim();
    const demoLive = StalkerService.getDemoChannels().filter(c =>
      c.name.toLowerCase().includes(q) || (c.cur_playing && c.cur_playing.toLowerCase().includes(q))
    );
    const demoVod = StalkerService.getDemoMovies().filter(m => m.name.toLowerCase().includes(q));
    const demoSeries = StalkerService.getDemoSeries().filter(s =>
      s.name.toLowerCase().includes(q) || (s.plot && s.plot.toLowerCase().includes(q))
    ).map(s => ({
      id: s.id,
      name: s.name,
      number: 1,
      cmd: '',
      logo: s.cover,
      tv_genre_id: 'series',
      cur_playing: s.year || 'TV Series',
      cur_playing_desc: s.plot,
      hd: true,
      is_series: true,
      year: s.year,
      rating: s.rating
    }));

    if (mediaType === 'live') return res.json({ results: demoLive });
    if (mediaType === 'vod') return res.json({ results: demoVod });
    if (mediaType === 'series') return res.json({ results: demoSeries });
    return res.json({ results: [...demoLive, ...demoVod, ...demoSeries] });
  }

  try {
    const results = await StalkerService.searchCatalog(portalUrl, macAddress, token, query, mediaType || 'all');
    res.json({ results });
  } catch (err: any) {
    console.warn(`Search failed: ${err.message}`);
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.json({ results: [] });
  }
});

// Create Link
app.post('/api/stalker/create-link', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, cmd, isDemo, mediaType, seriesId, seasonId, episodeId, episodeNumber } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo') || (cmd && cmd.startsWith('ffmpeg https://'))) {
    // If it's a demo or direct stream, extract URL
    let streamUrl = cmd || '';
    if (streamUrl.startsWith('ffmpeg ')) {
      streamUrl = streamUrl.replace(/^ffmpeg\s+/, '');
    }
    return res.json({ streamUrl });
  }

  try {
    const streamUrl = await StalkerService.createLink(portalUrl, macAddress, token, cmd, mediaType, seriesId, seasonId, episodeId, episodeNumber);
    res.json({ streamUrl });
  } catch (err: any) {
    if (isSessionConflictError(err)) return sendSessionConflict(res);
    res.status(502).json({ error: 'Failed to create stream link', message: err.message });
  }
});

// EPG
app.post('/api/stalker/epg', (req: Request, res: Response) => {
  const { channelId } = req.body;
  const epg = StalkerService.getDemoEPG(channelId || 'ch-101');
  res.json({ epg });
});

// Ratings (IMDb, Letterboxd, Rotten Tomatoes)
app.get('/api/ratings', async (req: Request, res: Response) => {
  const title = (req.query.title as string) || '';
  const year = req.query.year as string | undefined;
  const type = (req.query.type as 'movie' | 'series') || 'movie';

  if (!title) {
    return res.status(400).json({ error: 'Missing title parameter' });
  }

  try {
    const ratings = await RatingsService.getMediaRatings(title, year, type);
    res.json({ ratings });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch ratings', message: err.message });
  }
});

// TV Series Episode Ratings Matrix (Heatmap)
app.post('/api/ratings/series-matrix', (req: Request, res: Response) => {
  const { seriesTitle, seasons } = req.body;
  if (!seriesTitle) {
    return res.status(400).json({ error: 'Missing seriesTitle parameter' });
  }

  const matrix = RatingsService.getEpisodeRatingsMatrix(seriesTitle, seasons || []);
  res.json({ matrix });
});

// Online Subtitles Search
app.get('/api/subtitles/search', async (req: Request, res: Response) => {
  const query = (req.query.query as string) || '';
  const season = req.query.season ? parseInt(req.query.season as string, 10) : undefined;
  const episode = req.query.episode ? parseInt(req.query.episode as string, 10) : undefined;
  const languages = req.query.languages ? (req.query.languages as string).split(',') : ['en'];
  const imdbId = (req.query.imdbId as string) || undefined;

  if (!query && !imdbId) {
    return res.status(400).json({ error: 'Missing query or imdbId parameter' });
  }

  try {
    const subtitles = await SubtitleService.searchSubtitles(query, season, episode, languages, imdbId);
    res.json({ subtitles });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to search subtitles', message: err.message });
  }
});

// Download & Decompress Subtitle
app.get('/api/subtitles/download', async (req: Request, res: Response) => {
  const url = req.query.url as string;
  if (!url) {
    return res.status(400).json({ error: 'Missing url parameter' });
  }
  try {
    const vtt = await SubtitleService.downloadSubtitle(url);
    res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
    res.send(vtt);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to download subtitle', message: err.message });
  }
});

// Convert SRT to WebVTT
app.post('/api/subtitles/convert-srt', (req: Request, res: Response) => {
  const { srt } = req.body;
  if (!srt) {
    return res.status(400).json({ error: 'Missing srt text content' });
  }
  const vtt = SubtitleService.srtToVtt(srt);
  res.setHeader('Content-Type', 'text/vtt');
  res.send(vtt);
});

const HOST = process.env.HOST || '127.0.0.1';
app.listen(Number(PORT), HOST, () => {
  console.log(`\n🚀 STBX IPTV Proxy Server running at http://${HOST}:${PORT}`);
  console.log(`📡 Ready to emulate Infomir MAG Stalker / Ministra portals\n`);
});
