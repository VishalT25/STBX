import { StalkerChannel, StalkerGenre, StalkerEPGProgram, StalkerSeries } from './types.js';

export const MOCK_GENRES: StalkerGenre[] = [
  { id: 'all', title: 'All Channels', alias: 'all' },
  { id: '1', title: 'News & Current Affairs', alias: 'news' },
  { id: '2', title: 'Sports & Extreme', alias: 'sports' },
  { id: '3', title: 'Cinema & Blockbusters', alias: 'movies' },
  { id: '4', title: 'Documentary & Nature', alias: 'documentary' },
  { id: '5', title: 'Music & Vibes', alias: 'music' },
  { id: '6', title: 'Kids & Animation', alias: 'kids' },
  { id: '7', title: 'Ultra HD 4K & Showcase', alias: 'uhd' }
];

export const MOCK_CHANNELS: StalkerChannel[] = [
  // 1. News & Current Affairs
  {
    id: 'ch-101',
    name: 'France 24 Global News HD',
    number: 101,
    tv_genre_id: '1',
    genre_title: 'News & Current Affairs',
    logo: 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://static.france24.com/live/F24_EN_LO_HLS/live_web.m3u8',
    stream_url: 'https://static.france24.com/live/F24_EN_LO_HLS/live_web.m3u8',
    cur_playing: 'World News Bulletin & Financial Markets Live',
    cur_playing_desc: 'Comprehensive coverage of international developments, geopolitical shifts, and market analysis.',
    next_playing: 'The Debate: Global Economy in Transition',
    hd: true,
    has_archive: true
  },
  {
    id: 'ch-102',
    name: 'STBX News 24/7 International',
    number: 102,
    tv_genre_id: '1',
    genre_title: 'News & Current Affairs',
    logo: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    stream_url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    cur_playing: 'Prime Time Intelligence Briefing',
    cur_playing_desc: 'In-depth investigative reports on emerging tech, energy transitions, and diplomatic summits.',
    next_playing: 'Tomorrow’s Horizon: Tech Frontiers',
    hd: true,
    has_archive: true
  },

  // 2. Sports & Extreme
  {
    id: 'ch-201',
    name: 'Red Bull Extreme Pulse HD',
    number: 201,
    tv_genre_id: '2',
    genre_title: 'Sports & Extreme',
    logo: 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://bitdash-a.akamaihd.net/content/MI201109210084_1/m3u8s/f08e80da-bf1d-4e3d-8899-f0f6155f6efa.m3u8',
    stream_url: 'https://bitdash-a.akamaihd.net/content/MI201109210084_1/m3u8s/f08e80da-bf1d-4e3d-8899-f0f6155f6efa.m3u8',
    cur_playing: 'Urban Freerunning World Invitational',
    cur_playing_desc: 'High-adrenaline parkour and obstacle navigation across iconic European cityscapes.',
    next_playing: 'Downhill Mountain Bike World Cup',
    hd: true,
    has_archive: true
  },
  {
    id: 'ch-202',
    name: 'Apex Motorsports Live',
    number: 202,
    tv_genre_id: '2',
    genre_title: 'Sports & Extreme',
    logo: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://cph-p2p-msl.akamaized.net/hls/live/200034/test/master.m3u8',
    stream_url: 'https://cph-p2p-msl.akamaized.net/hls/live/200034/test/master.m3u8',
    cur_playing: 'GT Sprint Championship: Qualifying Round',
    cur_playing_desc: 'Supercar telemetry, live pit stops, and onboard cockpit cameras at Silverstone.',
    next_playing: 'Formula E: Season Highlights',
    hd: true,
    has_archive: false
  },

  // 3. Cinema & Blockbusters
  {
    id: 'ch-301',
    name: 'STBX Premier Showcase',
    number: 301,
    tv_genre_id: '3',
    genre_title: 'Cinema & Blockbusters',
    logo: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    stream_url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    cur_playing: 'Sintel: The Dragon’s Quest [Original Cut]',
    cur_playing_desc: 'A lonely young woman searches the world for a baby dragon companion she nursed to health.',
    next_playing: 'Tears of Steel: Sci-Fi Dystopia',
    hd: true,
    has_archive: true
  },
  {
    id: 'ch-302',
    name: 'Starlight Classic Movies',
    number: 302,
    tv_genre_id: '3',
    genre_title: 'Cinema & Blockbusters',
    logo: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    stream_url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    cur_playing: 'Big Buck Bunny Remastered',
    cur_playing_desc: 'A gentle giant woodland creature retaliates against three bully forest critters.',
    next_playing: 'Elephants Dream: Surreal CGI Experience',
    hd: true,
    has_archive: true
  },

  // 4. Documentary & Nature
  {
    id: 'ch-401',
    name: 'Terra Cosmos Documentary',
    number: 401,
    tv_genre_id: '4',
    genre_title: 'Documentary & Nature',
    logo: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    stream_url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    cur_playing: 'Voyage to the Deep Ocean Trenches',
    cur_playing_desc: 'Submersible exploration of the Mariana Trench uncovering bioluminescent ecosystems.',
    next_playing: 'Aurora Borealis: Magnetic Mysteries',
    hd: true,
    has_archive: true
  },
  {
    id: 'ch-402',
    name: 'National Wildlife Planet',
    number: 402,
    tv_genre_id: '4',
    genre_title: 'Documentary & Nature',
    logo: 'https://images.unsplash.com/photo-1534567153574-2b12153a87f0?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://cph-p2p-msl.akamaized.net/hls/live/200034/test/master.m3u8',
    stream_url: 'https://cph-p2p-msl.akamaized.net/hls/live/200034/test/master.m3u8',
    cur_playing: 'Great Serengeti Migration Live Tracker',
    cur_playing_desc: 'Millions of wildebeest navigate river crossings and predator gauntlets.',
    next_playing: 'Predators of the Arctic Pack Ice',
    hd: true,
    has_archive: true
  },

  // 5. Music & Vibes
  {
    id: 'ch-501',
    name: 'Synthwave & Chill Lounge HD',
    number: 501,
    tv_genre_id: '5',
    genre_title: 'Music & Vibes',
    logo: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://bitdash-a.akamaihd.net/content/MI201109210084_1/m3u8s/f08e80da-bf1d-4e3d-8899-f0f6155f6efa.m3u8',
    stream_url: 'https://bitdash-a.akamaihd.net/content/MI201109210084_1/m3u8s/f08e80da-bf1d-4e3d-8899-f0f6155f6efa.m3u8',
    cur_playing: 'Neon Midnight: Retro Synthwave Sessions',
    cur_playing_desc: 'Crisp synthesizer arpeggios, analog basslines, and retro neon cyber visuals.',
    next_playing: 'Lo-Fi Beats to Code and Relax',
    hd: true,
    has_archive: true
  },

  // 6. Kids & Animation
  {
    id: 'ch-601',
    name: 'STBX Kids & Family',
    number: 601,
    tv_genre_id: '6',
    genre_title: 'Kids & Animation',
    logo: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    stream_url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    cur_playing: 'The Forest Chronicles: Season 2',
    cur_playing_desc: 'Fun adventures with the forest animal detective squad solving nature mysteries.',
    next_playing: 'Magic Workshop: Creative Origami',
    hd: true,
    has_archive: true
  },

  // 7. Ultra HD 4K & Showcase
  {
    id: 'ch-701',
    name: 'STBX 4K HDR Showcase',
    number: 701,
    tv_genre_id: '7',
    genre_title: 'Ultra HD 4K & Showcase',
    logo: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=128&auto=format&fit=crop&q=80',
    cmd: 'ffmpeg https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    stream_url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    cur_playing: '4K Dolby Vision Demo: Scenic Earth',
    cur_playing_desc: 'High dynamic range showcase of Swiss glaciers, Patagonian peaks, and Polynesian reefs.',
    next_playing: 'Cinematic Hyper-lapse: Tokyo by Night',
    hd: true,
    has_archive: true
  }
];

export function getMockEPG(channelId: string): StalkerEPGProgram[] {
  const now = new Date();
  const formatTime = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const p1Start = new Date(now.getTime() - 25 * 60 * 1000);
  const p1End = new Date(now.getTime() + 35 * 60 * 1000);

  const p2Start = new Date(p1End.getTime());
  const p2End = new Date(p2Start.getTime() + 60 * 60 * 1000);

  const p3Start = new Date(p2End.getTime());
  const p3End = new Date(p3Start.getTime() + 90 * 60 * 1000);

  const ch = MOCK_CHANNELS.find(c => c.id === channelId) || MOCK_CHANNELS[0];

  return [
    {
      id: `${channelId}-epg-1`,
      ch_id: channelId,
      time: formatTime(p1Start),
      time_to: formatTime(p1End),
      duration: 3600,
      name: ch.cur_playing || 'Current Featured Broadcast',
      descr: ch.cur_playing_desc || 'Live high-definition transmission from STBX IPTV network.',
      progress: 42
    },
    {
      id: `${channelId}-epg-2`,
      ch_id: channelId,
      time: formatTime(p2Start),
      time_to: formatTime(p2End),
      duration: 3600,
      name: ch.next_playing || 'Upcoming Prime Segment',
      descr: 'Scheduled presentation highlighting award-winning productions and global coverage.',
      progress: 0
    },
    {
      id: `${channelId}-epg-3`,
      ch_id: channelId,
      time: formatTime(p3Start),
      time_to: formatTime(p3End),
      duration: 5400,
      name: 'Nightly Studio Showcase & Special Commentary',
      descr: 'Late-night round-up with expert guest panelists and exclusive backstage highlights.',
      progress: 0
    }
  ];
}

export const MOCK_MOVIES: StalkerChannel[] = [
  {
    id: 'vod-1',
    name: 'Sintel: The Dragon Quest (4K)',
    number: 1,
    tv_genre_id: 'action',
    genre_title: 'Action & Fantasy',
    logo: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=500&auto=format&fit=crop&q=80',
    cmd: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    stream_url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    cur_playing: '2024 • Fantasy, Action, Adventure',
    cur_playing_desc: 'A lonely warrior searches the realm for her pet dragon, facing mystical beasts and forgotten fortresses.',
    hd: true
  },
  {
    id: 'vod-2',
    name: 'Tears of Steel: Cyber Resistance',
    number: 2,
    tv_genre_id: 'scifi',
    genre_title: 'Sci-Fi & Cyberpunk',
    logo: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&auto=format&fit=crop&q=80',
    cmd: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
    stream_url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
    cur_playing: '2023 • Sci-Fi, Dystopian',
    cur_playing_desc: 'In a dystopian future, a group of scientists and soldiers attempt to salvage a fragmented humanity from autonomous machines.',
    hd: true
  },
  {
    id: 'vod-3',
    name: 'Big Buck Bunny: Forest Uprising',
    number: 3,
    tv_genre_id: 'animation',
    genre_title: 'Animation & Family',
    logo: 'https://images.unsplash.com/photo-1535905557558-afc4877a26fc?w=500&auto=format&fit=crop&q=80',
    cmd: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    stream_url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    cur_playing: '2022 • Animation, Comedy',
    cur_playing_desc: 'A large, lovable rabbit defends his meadow friends against three bullying woodland creatures with ingenious contraptions.',
    hd: true
  }
];

export const MOCK_SERIES_CATEGORIES: StalkerGenre[] = [
  { id: 'all', title: 'All TV Shows', alias: 'all' },
  { id: 'scifi', title: 'Sci-Fi & Cyberpunk', alias: 'scifi' },
  { id: 'drama', title: 'Crime & Drama', alias: 'drama' },
  { id: 'doc', title: 'Docuseries & Nature', alias: 'doc' }
];

export const MOCK_SERIES: StalkerSeries[] = [
  {
    id: 'ser-1',
    name: 'Cosmic Horizons',
    category_id: 'scifi',
    cover: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&auto=format&fit=crop&q=80',
    plot: 'A deep-space expedition intercepts an incomprehensible signal radiating from the outer edge of the Kuiper belt, triggering a journey through uncharted wormholes.',
    year: '2024',
    rating: '8.9',
    seasons: [
      {
        seasonNumber: 1,
        name: 'Season 1',
        episodes: [
          {
            id: 'ser-1-s1-e1',
            seriesId: 'ser-1',
            seasonNumber: 1,
            episodeNumber: 1,
            name: 'The First Anomaly',
            cmd: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
            duration: 3240,
            description: 'Long-range sensors at Lunar Outpost Delta detect an impossible energy fluctuation.',
            screenshot: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&auto=format&fit=crop&q=80'
          },
          {
            id: 'ser-1-s1-e2',
            seriesId: 'ser-1',
            seasonNumber: 1,
            episodeNumber: 2,
            name: 'Into the Void',
            cmd: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
            duration: 2980,
            description: 'The crew enters the boundary threshold where standard physics begin to warp.',
            screenshot: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=400&auto=format&fit=crop&q=80'
          }
        ]
      },
      {
        seasonNumber: 2,
        name: 'Season 2',
        episodes: [
          {
            id: 'ser-1-s2-e1',
            seriesId: 'ser-1',
            seasonNumber: 2,
            episodeNumber: 1,
            name: 'Echoes of Humanity',
            cmd: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
            duration: 3120,
            description: 'Emerging on the other side, an unexpected transmission from Earth arrives—dated fifty years in the future.',
            screenshot: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=400&auto=format&fit=crop&q=80'
          }
        ]
      }
    ]
  },
  {
    id: 'ser-2',
    name: 'Neon Metropolis',
    category_id: 'drama',
    cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80',
    plot: 'In a sprawling megalopolis controlled by corporate conglomerates, a rogue digital detective investigates synthetic consciousness murders.',
    year: '2023',
    rating: '8.7',
    seasons: [
      {
        seasonNumber: 1,
        name: 'Season 1',
        episodes: [
          {
            id: 'ser-2-s1-e1',
            seriesId: 'ser-2',
            seasonNumber: 1,
            episodeNumber: 1,
            name: 'Silicon Shadows',
            cmd: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
            duration: 3400,
            description: 'Detective Vance takes an off-the-books case involving an elite android found deactivated in Sector 4.',
            screenshot: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=400&auto=format&fit=crop&q=80'
          },
          {
            id: 'ser-2-s1-e2',
            seriesId: 'ser-2',
            seasonNumber: 1,
            episodeNumber: 2,
            name: 'Neural Breach',
            cmd: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
            duration: 3100,
            description: 'A black-market memory extraction uncovers a conspiracy that reaches the highest boardroom towers.',
            screenshot: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&auto=format&fit=crop&q=80'
          }
        ]
      }
    ]
  }
];
