export const TRACKS = [
  {
    id: 'trk-1',
    title: 'Neon Horizon',
    artist: 'Kairo & The Waves',
    album: 'Top 50 - Global',
    duration: 224,
    cover: 'card1img.jpeg',
    genre: 'Electronic',
    type: 'music',
    audioProfile: { bpm: 118, rootMidi: 57, scale: 'minor', style: 'synthwave' }
  },
  {
    id: 'trk-2',
    title: 'Mahiye Jinna Sohna',
    artist: 'Darshan Raval',
    album: 'Indie Monsoon',
    duration: 198,
    cover: 'card2img.jpeg',
    genre: 'Acoustic Pop',
    type: 'music',
    audioProfile: { bpm: 96, rootMidi: 60, scale: 'major', style: 'acoustic' }
  },
  {
    id: 'trk-3',
    title: 'Mere Paas Tum Ho',
    artist: 'Rahat Fateh Ali Khan',
    album: 'Late Night Classics',
    duration: 245,
    cover: 'card3img.jpeg',
    genre: 'Soul',
    type: 'music',
    audioProfile: { bpm: 84, rootMidi: 55, scale: 'minor', style: 'piano' }
  },
  {
    id: 'trk-4',
    title: 'Naa Ready (Midnight Mix)',
    artist: 'Anirudh Ravichander',
    album: 'Leo Sessions',
    duration: 212,
    cover: 'card4img.jpeg',
    genre: 'Dance',
    type: 'music',
    audioProfile: { bpm: 126, rootMidi: 52, scale: 'phrygian', style: 'groove' }
  },
  {
    id: 'trk-5',
    title: 'Velvet Skyline',
    artist: 'Solis Quartet',
    album: 'Top Songs - Global',
    duration: 186,
    cover: 'card5img.jpeg',
    genre: 'Lo-Fi Chill',
    type: 'music',
    audioProfile: { bpm: 88, rootMidi: 62, scale: 'dorian', style: 'lofi' }
  },
  {
    id: 'trk-6',
    title: 'Golden Hour Drive',
    artist: 'Arjun & Mira',
    album: 'Top Songs - India',
    duration: 204,
    cover: 'card6img.jpeg',
    genre: 'Indie Pop',
    type: 'music',
    audioProfile: { bpm: 108, rootMidi: 64, scale: 'major', style: 'synthwave' }
  },
  {
    id: 'trk-7',
    title: 'Rain on Glass',
    artist: 'Nora Vale',
    album: 'Lo-Fi Study Beats',
    duration: 172,
    cover: 'card2img.jpeg',
    genre: 'Lo-Fi Chill',
    type: 'music',
    audioProfile: { bpm: 80, rootMidi: 58, scale: 'major', style: 'lofi' }
  },
  {
    id: 'trk-8',
    title: 'Glass Cathedral',
    artist: 'Vespera',
    album: 'Deep Focus Ambient',
    duration: 256,
    cover: 'card5img.jpeg',
    genre: 'Ambient',
    type: 'music',
    audioProfile: { bpm: 72, rootMidi: 53, scale: 'dorian', style: 'ambient' }
  },
  {
    id: 'trk-9',
    title: 'Starlight Express',
    artist: 'Pulse Collective',
    album: 'Viral 50 - Global',
    duration: 194,
    cover: 'card1img.jpeg',
    genre: 'Electronic',
    type: 'music',
    audioProfile: { bpm: 122, rootMidi: 59, scale: 'minor', style: 'groove' }
  },
  {
    id: 'trk-10',
    title: 'Monsoon Drift',
    artist: 'Aarav Sen',
    album: 'Late Night Classics',
    duration: 218,
    cover: 'card3img.jpeg',
    genre: 'Acoustic Pop',
    type: 'music',
    audioProfile: { bpm: 92, rootMidi: 57, scale: 'minor', style: 'piano' }
  },
  {
    id: 'trk-11',
    title: 'City Lights Overdrive',
    artist: 'Kairo & The Waves',
    album: 'Top Songs - India',
    duration: 207,
    cover: 'card6img.jpeg',
    genre: 'Synthwave',
    type: 'music',
    audioProfile: { bpm: 116, rootMidi: 55, scale: 'minor', style: 'synthwave' }
  },
  {
    id: 'trk-12',
    title: 'Echoes in Vinyl',
    artist: 'Solis Quartet',
    album: 'Leo Sessions',
    duration: 189,
    cover: 'card4img.jpeg',
    genre: 'Jazz Hop',
    type: 'music',
    audioProfile: { bpm: 94, rootMidi: 60, scale: 'dorian', style: 'lofi' }
  },
  {
    id: 'pod-1',
    title: 'Ep. 42: How Streaming Changed Album Sequencing',
    artist: 'The Soundcraft Podcast',
    album: 'Soundcraft Weekly',
    duration: 312,
    cover: 'card5img.jpeg',
    genre: 'Music Culture',
    type: 'podcast',
    audioProfile: { bpm: 76, rootMidi: 50, scale: 'major', style: 'ambient' }
  },
  {
    id: 'pod-2',
    title: 'Ep. 18: Inside Analog Tape Mastering',
    artist: 'Studio Notes',
    album: 'Studio Notes',
    duration: 278,
    cover: 'card3img.jpeg',
    genre: 'Audio Engineering',
    type: 'podcast',
    audioProfile: { bpm: 74, rootMidi: 55, scale: 'dorian', style: 'lofi' }
  },
  {
    id: 'pod-3',
    title: 'Ep. 09: Designing Soundtracks for Focus',
    artist: 'Mindful Frequencies',
    album: 'Mindful Frequencies',
    duration: 295,
    cover: 'card2img.jpeg',
    genre: 'Creativity',
    type: 'podcast',
    audioProfile: { bpm: 70, rootMidi: 60, scale: 'major', style: 'piano' }
  }
];

export const COLLECTIONS = [
  {
    id: 'col-top50-global',
    title: 'Top 50 - Global',
    description: 'Your daily update of the most played tracks right now.',
    creator: 'Spotify Charts',
    cover: 'card1img.jpeg',
    section: 'recently-played',
    type: 'music',
    trackIds: ['trk-1', 'trk-9', 'trk-5', 'trk-6', 'trk-4']
  },
  {
    id: 'col-indie-monsoon',
    title: 'Mahiye Jinna Sohna',
    description: 'Warm acoustic ballads and late-evening melodies.',
    creator: 'Darshan Raval · Editorial',
    cover: 'card2img.jpeg',
    section: 'trending',
    type: 'music',
    trackIds: ['trk-2', 'trk-7', 'trk-10', 'trk-3']
  },
  {
    id: 'col-mere-paas',
    title: 'Mere Paas Tum Ho',
    description: 'Timeless soulful vocals and piano-led classics.',
    creator: 'Rahat Fateh Ali Khan',
    cover: 'card3img.jpeg',
    section: 'trending',
    type: 'music',
    trackIds: ['trk-3', 'trk-10', 'trk-2', 'trk-8']
  },
  {
    id: 'col-leo-sessions',
    title: 'Naa Ready (Midnight Mix)',
    description: 'High-energy grooves, basslines, and rhythmic beats.',
    creator: 'Anirudh Ravichander',
    cover: 'card4img.jpeg',
    section: 'trending',
    type: 'music',
    trackIds: ['trk-4', 'trk-12', 'trk-9', 'trk-1']
  },
  {
    id: 'col-lofi-focus',
    title: 'Lo-Fi Study Beats',
    description: 'Soft Rhodes chords and dusty vinyl textures for focus.',
    creator: 'Solis Quartet',
    cover: 'card2img.jpeg',
    section: 'trending',
    type: 'music',
    trackIds: ['trk-7', 'trk-5', 'trk-12', 'trk-8']
  },
  {
    id: 'col-top-songs-global',
    title: 'Top Songs - Global',
    description: 'Weekly global chart toppers and breakthrough tracks.',
    creator: 'Global Charts',
    cover: 'card5img.jpeg',
    section: 'charts',
    type: 'music',
    trackIds: ['trk-5', 'trk-8', 'trk-1', 'trk-9', 'trk-6']
  },
  {
    id: 'col-top-songs-india',
    title: 'Top Songs - India',
    description: 'The biggest tracks streaming across India this week.',
    creator: 'India Charts',
    cover: 'card6img.jpeg',
    section: 'charts',
    type: 'music',
    trackIds: ['trk-6', 'trk-11', 'trk-2', 'trk-4', 'trk-3']
  },
  {
    id: 'col-viral-50',
    title: 'Viral 50 - Global',
    description: 'Rising anthems and fast-climbing discoveries.',
    creator: 'Viral Charts',
    cover: 'card1img.jpeg',
    section: 'charts',
    type: 'music',
    trackIds: ['trk-9', 'trk-11', 'trk-12', 'trk-1']
  },
  {
    id: 'col-podcasts',
    title: 'Soundcraft & Studio Stories',
    description: 'Conversations on music production, mastering, and creativity.',
    creator: 'Spotify Podcasts',
    cover: 'card5img.jpeg',
    section: 'podcasts',
    type: 'podcast',
    trackIds: ['pod-1', 'pod-2', 'pod-3']
  }
];

export const BROWSE_CATEGORIES = [
  { id: 'cat-electronic', name: 'Electronic', color: '#1d4ed8', query: 'Electronic' },
  { id: 'cat-lofi', name: 'Lo-Fi & Focus', color: '#0f766e', query: 'Lo-Fi' },
  { id: 'cat-indie', name: 'Indie & Acoustic', color: '#b45309', query: 'Acoustic' },
  { id: 'cat-charts', name: 'Global Charts', color: '#be123c', query: 'Global' },
  { id: 'cat-dance', name: 'Dance & Groove', color: '#7c3aed', query: 'Dance' },
  { id: 'cat-podcasts', name: 'Podcasts', color: '#15803d', query: 'podcast' }
];
