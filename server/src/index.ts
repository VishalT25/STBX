import express, { Request, Response } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { StalkerService } from './stalkerService.js';
import { handleStreamProxy } from './streamProxy.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Health check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'online',
    service: 'Aura IPTV Stalker Proxy Server',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Stream Proxy
app.get('/api/stream-proxy', handleStreamProxy);

// Test Connection
app.post('/api/stalker/test-connection', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    // Return instant simulated diagnostic for demo mode
    return res.json({
      success: true,
      pingMs: 24,
      token: 'demo_session_token_auraiptv_98234',
      accountValid: true,
      accountStatus: 'Demo Mode (Full Access)',
      expiryDate: 'Lifetime Active (Aura Showcase)',
      genreCount: StalkerService.getDemoGenres().length,
      channelCount: StalkerService.getDemoChannels().length,
      portalName: 'Aura IPTV Cloud Showcase Portal',
      message: 'Demo portal initialized successfully with high-fidelity streaming channels.'
    });
  }

  try {
    const diagnostic = await StalkerService.testConnection(portalUrl, macAddress);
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

// Handshake
app.post('/api/stalker/handshake', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({
      token: 'demo_token_' + Math.random().toString(36).substring(7),
      isDemo: true
    });
  }

  try {
    const result = await StalkerService.handshake(portalUrl, macAddress);
    res.json(result);
  } catch (err: any) {
    res.status(502).json({ error: 'Handshake failed', message: err.message });
  }
});

// Profile
app.post('/api/stalker/profile', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({
      id: 'demo_user_1',
      name: 'Aura Premium Explorer',
      status: 1,
      tariff_plan: 'Ultra VIP High-Def',
      expire_date: '2030-12-31',
      active: true,
      package_info: 'All Showcase Categories Unlocked'
    });
  }

  try {
    const profile = await StalkerService.getProfile(portalUrl, macAddress, token);
    res.json(profile);
  } catch (err: any) {
    res.status(502).json({ error: 'Failed to fetch profile', message: err.message });
  }
});

// Genres
app.post('/api/stalker/genres', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo')) {
    return res.json({ genres: StalkerService.getDemoGenres() });
  }

  try {
    const genres = await StalkerService.getGenres(portalUrl, macAddress, token);
    res.json({ genres });
  } catch (err: any) {
    console.warn(`Falling back to demo genres due to: ${err.message}`);
    // If live portal fails, fallback gracefully so user has something to view
    res.json({ genres: StalkerService.getDemoGenres(), warning: err.message });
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
    if (!channels || channels.length === 0) {
      // If portal returned empty, fallback to demo channels with warning
      return res.json({ channels: StalkerService.getDemoChannels(genreId), fallback: true });
    }
    res.json({ channels });
  } catch (err: any) {
    console.warn(`Falling back to demo channels due to: ${err.message}`);
    res.json({ channels: StalkerService.getDemoChannels(genreId), fallback: true, warning: err.message });
  }
});

// Create Link
app.post('/api/stalker/create-link', async (req: Request, res: Response) => {
  const { portalUrl, macAddress, token, cmd, isDemo } = req.body;

  if (isDemo || !portalUrl || portalUrl.includes('demo') || (cmd && cmd.startsWith('ffmpeg https://'))) {
    // If it's a demo or direct stream, extract URL
    let streamUrl = cmd || '';
    if (streamUrl.startsWith('ffmpeg ')) {
      streamUrl = streamUrl.replace(/^ffmpeg\s+/, '');
    }
    return res.json({ streamUrl });
  }

  try {
    const streamUrl = await StalkerService.createLink(portalUrl, macAddress, token, cmd);
    res.json({ streamUrl });
  } catch (err: any) {
    res.status(502).json({ error: 'Failed to create stream link', message: err.message });
  }
});

// EPG
app.post('/api/stalker/epg', (req: Request, res: Response) => {
  const { channelId } = req.body;
  const epg = StalkerService.getDemoEPG(channelId || 'ch-101');
  res.json({ epg });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Aura IPTV Proxy Server running at http://localhost:${PORT}`);
  console.log(`📡 Ready to emulate Infomir MAG Stalker / Ministra portals\n`);
});
