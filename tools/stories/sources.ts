/** The National Heritage Board's companion guide to the Sembawang Heritage Trail, pages 28, 29, 50 and 51. */
const GUIDE = 'https://www.roots.gov.sg/api/media/0e5fddde-e977-4533-ac95-074a6446ccdf/NHB_Semb%20HT%20Companion%20Guide.pdf';

/**
 * Where each story in src/modules/stories/list.ts was checked, best source first.
 * A story without a source here fails the tests. Where sources disagree, the story
 * says only what they share, and the note says what was left out.
 */
export const SOURCES: Record<string, readonly string[]> = {
  'new-land': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=64fae4f4-99b8-4d72-9691-851bc0894489',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=fafaeeb2-9b20-40aa-8fae-cad27093280a',
    'https://www.ura.gov.sg/Corporate/Get-Involved/Shape-A-Distinctive-City/Explore-Our-City/Marina-Bay/The-Marina-Bay-Story',
  ],
  'merlion': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=f9c0fd6c-acfa-4eb0-8585-2aa155c1d74d',
    'https://www.roots.gov.sg/stories-landing/stories/celebrating-50-years-of-the-merlion-stories-behind-the-national-icon/story',
  ],
  'fullerton-light': [
    'https://www.roots.gov.sg/places/places-landing/Places/surveyed-sites/Former-Fullerton-Lighthouse-Lantern-at-Mapletree-Business-City',
    'https://www.roots.gov.sg/places/places-landing/places/national-monuments/former-fullerton-building',
    'https://www.fullertonhotels.com/the-fullerton-heritage-singapore/about-us',
  ],
  'red-lamp': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=b5cba7ba-58c2-4f0f-a296-17e44f320d84',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=b35ccf2f-fa36-4fce-ba43-86cadbc3a752',
    'https://www.roots.gov.sg/Collection-Landing/listing/1121802',
  ],
  'durian': [
    'https://www.roots.gov.sg/places/places-landing/Places/landmarks/jubilee-walk/esplanade-theatres-on-the-bay',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8ba459a5-e180-4c42-945e-f0c9da12b5fb',
  ],
  'float': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=64fae4f4-99b8-4d72-9691-851bc0894489',
  ],
  'flyer': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=2d89a122-37f7-43f6-a4cf-88206d71e7cf',
    'https://stateofbuildings.sg/places/singapore-flyer',
  ],
  'helix': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=40fb2a37-ebfd-4d9b-8a6c-2a0759bc9b59',
  ],
  'artscience': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=1e7ab7ab-3da2-443a-a26d-2358e64993f2',
  ],
  'skypark': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=7f0d359a-12e7-4d6b-8015-cf5e7f2bea72',
  ],
  'suntec': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=0031a7ef-ebe2-4c42-af76-eaefeef60b10',
    'https://sunteccity.com.sg/fountain_of_wealth',
  ],
  'war-memorial': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/civilian-war-memorial',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5af9422f-99a6-4606-ad11-21e991ecfab2',
  ],
  'supertrees': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5686d939-61e9-4fb0-9e58-c38b635d97e4',
    'https://www.gardensbythebay.com.sg/en/about-us/our-gardens-story/sustainability-efforts.html',
  ],
  'flower-dome': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5686d939-61e9-4fb0-9e58-c38b635d97e4',
  ],
  'barrage': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8abdf1d6-45cf-4cb8-8f31-1f0316025b1b',
    'https://www.roots.gov.sg/places/places-landing/Places/landmarks/jubilee-walk/marina-barrage',
    'https://www.pub.gov.sg/public/places-of-interest/marina-barrage',
    'https://www.pub.gov.sg/marinabarrage/aboutmarinabarrage/marinareservoir',
  ],
  'year-3000': [
    'https://www.roots.gov.sg/stories-landing/stories/Frozen-in-Time-Time-Capsules-in-Singapore/story',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=09764151-b212-4966-82a7-5366a5bf22d3',
  ],
  'surrender': [
    'https://www.roots.gov.sg/places/places-landing/places/national-monuments/former-city-hall',
  ],
  'elephant': [
    'https://www.roots.gov.sg/Collection-Landing/listing/1262383',
  ],
  'white-raffles': [
    'https://www.roots.gov.sg/Collection-Landing/listing/1183937',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=A-9b49fccb-30df-44ac-8160-768cc032ba52',
  ],
  'empress-place': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/former-empress-place-building-now-asian-civilisations-museum',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=b1d84bdf-8023-4ac2-abc1-5b4944f36e25',
  ],
  'fountain': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=7d87d3b4-21e3-46c3-9f77-fa3e20124f75',
    'https://www.roots.gov.sg/Collection-Landing/listing/1193089',
  ],
  'cathedral': [
    'https://www.roots.gov.sg/en/places/places-landing/Places/national-monuments/saint-andrews-cathedral',
    'https://biblioasia.nlb.gov.sg/vol-16/issue-4/jan-mar-2021/st-andrew-cathedral/',
  ],
  'coleman': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=29491a88-3b40-441b-9977-fa584742bbac',
  ],
  'convent-gate': [
    'https://www.roots.gov.sg/places/places-landing/Places/historic-sites/the-gate-of-hope',
  ],
  'tiger': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=626de813-59c0-47a3-8f5d-b4e8bdea2196',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=baa5413b-941d-4540-8640-d8606b539b04',
    'https://biblioasia.nlb.gov.sg/all-sections/vol-12-issue-3-oct-dec-2016-the-tiger-within/',
  ],
  'singapore-stone': [
    'https://www.roots.gov.sg/stories-landing/stories/the-singapore-story-through-60-objects/networks-through-time/singapore-stone/story',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=0a757a02-5f6b-483a-8a32-97a09953da63',
  ],
  'wet-rice': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=36176991-de71-4fa0-8267-01fa1ad04bca',
    'https://biblioasia.nlb.gov.sg/all-sections/vol-13-issue-3-oct-dec-2017-rambling-around-bras-basah/',
  ],
  'orchid': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/armenian-apostolic-church-of-saint-gregory-the-illuminator',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=a6d4c4a7-18ac-4b8f-a07f-7790d501b8a5',
  ],
  'fire-station': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/central-fire-station',
    'https://www.roots.gov.sg/Collection-Landing/listing/1194003',
  ],
  'windows': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=cf4118c4-088b-4a20-922c-6a64c90e8dbe',
  ],
  'forbidden-hill': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8cdf199f-6771-4997-9d54-c94acf989442',
    'https://curiocity.nlb.gov.sg/digital-stories/fort-canning-hill/bukit-larangan/',
  ],
  'time-ball': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8cdf199f-6771-4997-9d54-c94acf989442',
    'https://eresources.nlb.gov.sg/newspapers/digitised/issue/straitstimes19090528-1',
  ],
  'bottles': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/sultan-mosque',
  ],
  'haji-lane': [
    'https://www.nlb.gov.sg/main/image-detail?cmsuuid=b374d1e8-2c71-4410-b760-ad8129d909c6',
    'https://www.roots.gov.sg/en/stories-landing/stories/becoming-a-cosmopolitan-port-city/becoming-a-cosmopolitan-port-city',
  ],
  'bussorah': [
    'https://www.roots.gov.sg/en/stories-landing/stories/becoming-a-cosmopolitan-port-city/becoming-a-cosmopolitan-port-city',
  ],
  'arab-street': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=17697bf3-ad13-403d-8e2b-7287bf59f26b',
  ],
  'istana': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=36750cb4-e1df-45ed-90e4-db07e0e96365',
    'https://www.malayheritage.gov.sg/about-us/about-us/about-malay-heritage-centre',
  ],
  'beach-road': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=0b0abfd5-e636-40f1-9e3f-86c3b8827abf',
    'https://biblioasia.nlb.gov.sg/all-sections/vol-13-issue-1-apr-jun-2017-land-from-sand/',
  ],
  'no-cattle': [
    'https://www.roots.gov.sg/Collection-Landing/listing/1166262',
  ],
  'river-cats': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5caad88a-d2d4-4290-a709-5357a32ea130',
    'https://www.roots.gov.sg/places/places-landing/Places/landmarks/civic-district-public-art-trail/kucinta',
  ],
  'carp': [
    'https://www.roots.gov.sg/stories-landing/stories/belly-of-the-carp/belly-of-the-carp',
    'https://www.ura.gov.sg/conservation/find-a-building/conservation-portal/btqy/',
  ],
  'boat-eyes': [
    'https://www.roots.gov.sg/Collection-Landing/listing/1189612',
  ],
  'first-bridge': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/singapore-river-bridges',
    'https://biblioasia.nlb.gov.sg/all-sections/vol-14-issue-4-jan-mar-2019-bridging-history-passage-across-water/',
  ],
  'storytellers': [
    'https://www.roots.gov.sg/stories-landing/stories/belly-of-the-carp/belly-of-the-carp',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df446a5b-96e8-4da1-ae2d-f4906b3636aa',
  ],
  'clean-river': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=21837345-389f-4856-a82d-a5415c7bb55b',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8abdf1d6-45cf-4cb8-8f31-1f0316025b1b',
  ],
  'missing-hill': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=7007be13-e54f-4661-ab8a-a1280ff99cb8',
  ],
  'change-alley': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=a927ae88-977f-4180-b637-448b1ada1f88',
  ],
  'telescopes': [
    'https://www.roots.gov.sg/stories-landing/stories/the-singapore-river-story/story',
    'https://www.roots.gov.sg/Collection-Landing/listing/1070357',
  ],
  'lau-pa-sat': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=1c45187f-be24-4af9-8e9d-db5dd699352d',
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/former-telok-ayer-market-now-known-as-lau-pa-sat',
  ],
  'no-nails': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=91fb75a2-78de-479b-802d-916245c9be52',
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/thian-hock-keng',
  ],
  'nagore': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/former-nagore-dargah',
  ],
  'pagoda-street': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8cf3fd65-5069-454c-830b-d0c68545e27a',
    'https://biblioasia.nlb.gov.sg/vol-12/issue-3/oct-dec-2016/time-honoured-temple/',
  ],
  'two-directions': [
    'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/jamae-mosque',
  ],
  'sago-lane': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=f184c154-6f97-4fc2-980c-c4d9edbb9de9',
    'https://biblioasia.nlb.gov.sg/all-sections/vol-8-issue-4-jan-mar-2013-sago-street-dead/',
  ],
  'water-cart': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=4c9d6cdb-f75f-4be7-be92-1b70266a8b63',
    'https://www.ura.gov.sg/conservation/find-a-building/conservation-portal/ktay/',
  ],
  'club-street': [
    'https://www.roots.gov.sg/places/places-landing/Places/surveyed-sites/Singapore-Chinese-Weekly-Entertainment-Club',
  ],
  'maxwell': [
    'https://www.roots.gov.sg/stories-landing/stories/Hawker-Centres/Maxwell-Road-Food-Centre',
  ],
  'rickshaws': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=749e2a91-e826-4063-b04d-848a64862d2e',
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=a7436ba9-dae9-437b-9f85-fc64399fd2d4',
  ],
  'nutmeg': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=1b817f3d-4c9c-4568-b3cd-136d24786b16',
  ],
  'pinnacle': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=156f0c70-8446-4386-ab34-e67de71a79ca',
  ],
  'speakers': [
    'https://www.roots.gov.sg/places/places-landing/Places/surveyed-sites/Hong-Lim-Park',
    'https://www.nparks.gov.sg/visit/parks/hong-lim-park/special-features/history',
  ],
  'seap-games': [
    'https://www.roots.gov.sg/places/places-landing/Places/landmarks/toa-payoh-heritage-trail/toa-payoh-sports-complex',
  ],
  'five-pools': [
    'https://www.roots.gov.sg/places/places-landing/Places/landmarks/toa-payoh-heritage-trail/toa-payoh-sports-complex',
  ],
  // The first page shows and names the parts of the old centre. That it closed is on the second, which could not
  // be opened when this was written: only what a search showed of it was read.
  'old-centre': [
    'https://www.roots.gov.sg/places/places-landing/Places/landmarks/toa-payoh-heritage-trail/toa-payoh-sports-complex',
    'https://www.activesgcircle.gov.sg/facilities/toa-payoh-sport-centre',
  ],
  'labrador-villa': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
  ],
  'turned-guns': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
  ],
  'lost-tunnels': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
  ],
  'dragons-tooth': [
    'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
  ],
  'beaulieu-house': [
    GUIDE,
  ],
  'two-builders': [
    GUIDE,
  ],
  'the-jacksons': [
    GUIDE,
  ],
  'dockyard-theatre': [
    GUIDE,
  ],
};

/** What the sources disagree on, or what is often told and isn't so. */
export const NOTES: Record<string, string> = {
  cathedral: 'Read as a recipe somebody wrote down, not as what is on the walls. A BiblioAsia article of 2021 reports that plaster samples from 2011 to 2019 held no egg white or coconut husk. Its page refuses this machine, so the story leaves that out.',
  float: 'The platform is making way for NS Square. Change the story when that opens.',
  flyer: 'The page read gives 28 July 2008. Other accounts give 4 August.',
  fountain: 'The move to the park is given as 1925 or 1929.',
  'first-bridge': 'The year is given as 1822 or 1823.',
  'fullerton-light': 'The light was switched off in 1978 or 1979.',
  'lau-pa-sat': 'It reopened in stages, given as 1989 and 1992.',
  rickshaws: 'Counts of rickshaws differ widely, so only the estimate of pullers is used.',
  speakers: 'Whether this was the first public garden depends on the source, so that is left out.',
  suntec: 'The fountain was the largest in the world in 1998 but no longer is, so that is left out.',
  'time-ball': 'The library puts the ball between 9 and 10 in the morning from 1847 to 1850. The Straits Times of 28 May 1909 and 31 July 1914 puts it at one o’clock.',
  'war-memorial': 'Heights from 64.7 to 68 metres are given, so none is used.',
  'club-street': 'Another account says the name comes from the many clubs and guilds here. The page read says it comes from this one.',
};

/**
 * The pages where each story was read, not just found in a search, and when. A story that
 * isn't here has not been read on its page and shouldn't be published. When a story's words
 * change, read its page again.
 *
 * `node tools/stories/unread.ts` lists what is left, with the links.
 */
export const READ: Record<string, { on: string; pages: readonly string[] }> = {
  'new-land': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=64fae4f4-99b8-4d72-9691-851bc0894489',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=fafaeeb2-9b20-40aa-8fae-cad27093280a',
    ],
  },
  'merlion': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=f9c0fd6c-acfa-4eb0-8585-2aa155c1d74d',
      'https://www.roots.gov.sg/stories-landing/stories/celebrating-50-years-of-the-merlion-stories-behind-the-national-icon/story',
    ],
  },
  'fullerton-light': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/surveyed-sites/Former-Fullerton-Lighthouse-Lantern-at-Mapletree-Business-City',
      'https://www.roots.gov.sg/places/places-landing/places/national-monuments/former-fullerton-building',
    ],
  },
  'red-lamp': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=b5cba7ba-58c2-4f0f-a296-17e44f320d84',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=b35ccf2f-fa36-4fce-ba43-86cadbc3a752',
    ],
  },
  'durian': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/landmarks/jubilee-walk/esplanade-theatres-on-the-bay',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8ba459a5-e180-4c42-945e-f0c9da12b5fb',
    ],
  },
  'float': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=64fae4f4-99b8-4d72-9691-851bc0894489',
    ],
  },
  'flyer': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=2d89a122-37f7-43f6-a4cf-88206d71e7cf',
    ],
  },
  'helix': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=40fb2a37-ebfd-4d9b-8a6c-2a0759bc9b59',
    ],
  },
  'artscience': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=1e7ab7ab-3da2-443a-a26d-2358e64993f2',
    ],
  },
  'skypark': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=7f0d359a-12e7-4d6b-8015-cf5e7f2bea72',
    ],
  },
  'suntec': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=0031a7ef-ebe2-4c42-af76-eaefeef60b10',
    ],
  },
  'war-memorial': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/civilian-war-memorial',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5af9422f-99a6-4606-ad11-21e991ecfab2',
    ],
  },
  'supertrees': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5686d939-61e9-4fb0-9e58-c38b635d97e4',
    ],
  },
  'flower-dome': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5686d939-61e9-4fb0-9e58-c38b635d97e4',
    ],
  },
  'barrage': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8abdf1d6-45cf-4cb8-8f31-1f0316025b1b',
      'https://www.roots.gov.sg/places/places-landing/Places/landmarks/jubilee-walk/marina-barrage',
    ],
  },
  'year-3000': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/stories-landing/stories/Frozen-in-Time-Time-Capsules-in-Singapore/story',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=09764151-b212-4966-82a7-5366a5bf22d3',
    ],
  },
  'surrender': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/places/national-monuments/former-city-hall',
    ],
  },
  'elephant': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/Collection-Landing/listing/1262383',
    ],
  },
  'white-raffles': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/Collection-Landing/listing/1183937',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=A-9b49fccb-30df-44ac-8160-768cc032ba52',
    ],
  },
  'empress-place': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/former-empress-place-building-now-asian-civilisations-museum',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=b1d84bdf-8023-4ac2-abc1-5b4944f36e25',
    ],
  },
  'fountain': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=7d87d3b4-21e3-46c3-9f77-fa3e20124f75',
      'https://www.roots.gov.sg/Collection-Landing/listing/1193089',
    ],
  },
  'cathedral': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/en/places/places-landing/Places/national-monuments/saint-andrews-cathedral',
    ],
  },
  'coleman': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=29491a88-3b40-441b-9977-fa584742bbac',
    ],
  },
  'convent-gate': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/historic-sites/the-gate-of-hope',
    ],
  },
  'tiger': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=626de813-59c0-47a3-8f5d-b4e8bdea2196',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=baa5413b-941d-4540-8640-d8606b539b04',
    ],
  },
  'singapore-stone': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/stories-landing/stories/the-singapore-story-through-60-objects/networks-through-time/singapore-stone/story',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=0a757a02-5f6b-483a-8a32-97a09953da63',
    ],
  },
  'wet-rice': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=36176991-de71-4fa0-8267-01fa1ad04bca',
    ],
  },
  'orchid': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/armenian-apostolic-church-of-saint-gregory-the-illuminator',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=a6d4c4a7-18ac-4b8f-a07f-7790d501b8a5',
    ],
  },
  'fire-station': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/central-fire-station',
    ],
  },
  'windows': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=cf4118c4-088b-4a20-922c-6a64c90e8dbe',
    ],
  },
  'forbidden-hill': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8cdf199f-6771-4997-9d54-c94acf989442',
    ],
  },
  'time-ball': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8cdf199f-6771-4997-9d54-c94acf989442',
      'https://eresources.nlb.gov.sg/newspapers/digitised/issue/straitstimes19090528-1',
    ],
  },
  'bottles': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/sultan-mosque',
    ],
  },
  'haji-lane': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/image-detail?cmsuuid=b374d1e8-2c71-4410-b760-ad8129d909c6',
      'https://www.roots.gov.sg/en/stories-landing/stories/becoming-a-cosmopolitan-port-city/becoming-a-cosmopolitan-port-city',
    ],
  },
  'bussorah': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/en/stories-landing/stories/becoming-a-cosmopolitan-port-city/becoming-a-cosmopolitan-port-city',
    ],
  },
  'arab-street': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=17697bf3-ad13-403d-8e2b-7287bf59f26b',
    ],
  },
  'istana': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=36750cb4-e1df-45ed-90e4-db07e0e96365',
    ],
  },
  'beach-road': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=0b0abfd5-e636-40f1-9e3f-86c3b8827abf',
    ],
  },
  'no-cattle': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/Collection-Landing/listing/1166262',
    ],
  },
  'river-cats': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=5caad88a-d2d4-4290-a709-5357a32ea130',
      'https://www.roots.gov.sg/places/places-landing/Places/landmarks/civic-district-public-art-trail/kucinta',
    ],
  },
  'carp': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/stories-landing/stories/belly-of-the-carp/belly-of-the-carp',
    ],
  },
  'boat-eyes': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/Collection-Landing/listing/1189612',
    ],
  },
  'first-bridge': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/singapore-river-bridges',
    ],
  },
  'storytellers': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/stories-landing/stories/belly-of-the-carp/belly-of-the-carp',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df446a5b-96e8-4da1-ae2d-f4906b3636aa',
    ],
  },
  'clean-river': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=21837345-389f-4856-a82d-a5415c7bb55b',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8abdf1d6-45cf-4cb8-8f31-1f0316025b1b',
    ],
  },
  'missing-hill': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=7007be13-e54f-4661-ab8a-a1280ff99cb8',
    ],
  },
  'change-alley': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=a927ae88-977f-4180-b637-448b1ada1f88',
    ],
  },
  'telescopes': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/stories-landing/stories/the-singapore-river-story/story',
    ],
  },
  'lau-pa-sat': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=1c45187f-be24-4af9-8e9d-db5dd699352d',
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/former-telok-ayer-market-now-known-as-lau-pa-sat',
    ],
  },
  'no-nails': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=91fb75a2-78de-479b-802d-916245c9be52',
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/thian-hock-keng',
    ],
  },
  'nagore': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/former-nagore-dargah',
    ],
  },
  'pagoda-street': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=8cf3fd65-5069-454c-830b-d0c68545e27a',
    ],
  },
  'two-directions': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/jamae-mosque',
    ],
  },
  'sago-lane': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=f184c154-6f97-4fc2-980c-c4d9edbb9de9',
    ],
  },
  'water-cart': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=4c9d6cdb-f75f-4be7-be92-1b70266a8b63',
    ],
  },
  'club-street': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/surveyed-sites/Singapore-Chinese-Weekly-Entertainment-Club',
    ],
  },
  'maxwell': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/stories-landing/stories/Hawker-Centres/Maxwell-Road-Food-Centre',
    ],
  },
  'rickshaws': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=749e2a91-e826-4063-b04d-848a64862d2e',
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=a7436ba9-dae9-437b-9f85-fc64399fd2d4',
    ],
  },
  'nutmeg': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=1b817f3d-4c9c-4568-b3cd-136d24786b16',
    ],
  },
  'pinnacle': {
    on: '2026-12-23',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=156f0c70-8446-4386-ab34-e67de71a79ca',
    ],
  },
  'speakers': {
    on: '2026-12-23',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/surveyed-sites/Hong-Lim-Park',
    ],
  },
  'seap-games': {
    on: '2026-12-24',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/landmarks/toa-payoh-heritage-trail/toa-payoh-sports-complex',
    ],
  },
  'five-pools': {
    on: '2026-12-24',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/landmarks/toa-payoh-heritage-trail/toa-payoh-sports-complex',
    ],
  },
  'old-centre': {
    on: '2026-12-24',
    pages: [
      'https://www.roots.gov.sg/places/places-landing/Places/landmarks/toa-payoh-heritage-trail/toa-payoh-sports-complex',
    ],
  },
  'labrador-villa': {
    on: '2026-12-28',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
    ],
  },
  'turned-guns': {
    on: '2026-12-28',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
    ],
  },
  'lost-tunnels': {
    on: '2026-12-28',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
    ],
  },
  'dragons-tooth': {
    on: '2026-12-28',
    pages: [
      'https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd',
    ],
  },
  'beaulieu-house': {
    on: '2026-12-28',
    pages: [
      GUIDE,
    ],
  },
  'two-builders': {
    on: '2026-12-28',
    pages: [
      GUIDE,
    ],
  },
  'the-jacksons': {
    on: '2026-12-28',
    pages: [
      GUIDE,
    ],
  },
  'dockyard-theatre': {
    on: '2026-12-28',
    pages: [
      GUIDE,
    ],
  },
};
