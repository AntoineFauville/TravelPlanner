// Waters to avoid or take care in, for the sailing map. Broad outlines drawn by hand from the
// IMB Piracy Reporting Centre, UKMTO, the Caribbean Safety and Security Net and noonsite, as of 2026.
// They change: check the links before planning a passage. Planning only, not for navigation.
// level: avoid (security), care (security, lower risk), rough (weather and sea). months: only then; none = all year.

const IMB = ['IMB live piracy map', 'https://www.icc-ccs.org/index.php/piracy-reporting-centre/live-piracy-map'];
const UKMTO = ['UKMTO alerts', 'https://www.ukmto.org'];
const CSSN = ['Caribbean Safety and Security Net', 'https://safetyandsecuritynet.com'];
const NOON = ['noonsite', 'https://www.noonsite.com'];

export const DANGERS = [
  { id: 'redsea', level: 'avoid', name: 'Southern Red Sea and Gulf of Aden', links: [UKMTO, NOON],
    why: 'Missile and drone attacks on ships since late 2023. Most yachts now go round South Africa instead of through Suez.',
    poly: [[37.2, 20.5], [40.6, 20.5], [43.2, 14.5], [44, 13.4], [45.5, 13.8], [48, 14.6], [51, 15.6], [53, 16.5], [56, 14], [56, 11], [51.5, 11.5], [49, 11], [44.5, 10.5], [43.2, 11.6], [42.3, 13.2], [39.5, 16], [38.3, 18.3]] },
  { id: 'somalia', level: 'avoid', name: 'Somali Basin', links: [UKMTO, IMB],
    why: 'Somali pirates are hijacking ships again since late 2023, some far out at sea.',
    poly: [[51.5, 11.5], [56, 11], [62, 8], [62, 0], [48, -3], [41.5, -2], [46, 2], [49, 6], [51, 10.5]] },
  { id: 'hormuz', level: 'avoid', name: 'Persian Gulf, Strait of Hormuz and Gulf of Oman', links: [UKMTO],
    why: 'Ships seized and attacked; war between Iran and Israel in 2025. Insurers list it as a war risk area.',
    poly: [[48, 30], [50.5, 30.5], [54, 27], [56.5, 27.3], [58, 25.5], [60, 25], [60, 22.5], [58.5, 22], [56.5, 24.2], [55.5, 25.2], [53, 24], [51.5, 24.5], [50, 26], [48.5, 28]] },
  { id: 'guinea', level: 'avoid', name: 'Gulf of Guinea', links: [IMB],
    why: 'Armed robbery and kidnapping of crews, up to 250 miles offshore.',
    poly: [[-5, 4.8], [-3, 3], [2, 2], [5, 0], [8, -2], [10, -2.5], [9.7, 1], [9.5, 3.8], [8.5, 4.5], [6, 4.2], [4.5, 6.3], [2, 6.3], [-2, 5], [-5, 5.2]] },
  { id: 'sulu', level: 'avoid', name: 'Sulu and Celebes Seas', links: [IMB],
    why: 'Kidnappings for ransom from boats and island resorts. Eastern Sabah has a night curfew at sea.',
    poly: [[118, 7.3], [119.5, 7.5], [121.8, 7.4], [122.5, 6.5], [125, 5.5], [125.5, 3.5], [124, 1.5], [121, 1], [119, 2.5], [117.8, 4.2], [117.8, 5.8]] },
  { id: 'venezuela', level: 'avoid', name: 'Coast of Venezuela and Gulf of Paria', links: [CSSN, NOON],
    why: 'Armed robberies of yachts, some violent, including between Trinidad and Venezuela. Sail well north to the ABC islands.',
    poly: [[-71.9, 12], [-70.2, 11.8], [-68.2, 11.4], [-66, 11.3], [-63.8, 11.3], [-62.4, 11], [-61.75, 10.75], [-61.75, 10], [-62.6, 9.8], [-64.2, 10.15], [-66, 10.35], [-68.4, 10.3], [-70.5, 10.9], [-71.9, 11.2]] },
  { id: 'haiti', level: 'avoid', name: 'Haiti', links: [CSSN, NOON],
    why: 'Armed gangs control Port-au-Prince and the roads; boats have been attacked. Tortuga and Port-de-Paix are in this zone.',
    poly: [[-74.6, 20.2], [-72.8, 20.2], [-71.7, 19.9], [-71.7, 19.4], [-72.3, 18.6], [-71.8, 18], [-73, 17.9], [-74.6, 18.2], [-74.6, 18.8]] },
  { id: 'blacksea', level: 'avoid', name: 'Northern Black Sea and Sea of Azov', links: [UKMTO],
    why: 'War between Russia and Ukraine: attacks on ships and drifting sea mines.',
    poly: [[29.6, 45.2], [30.2, 46.6], [33.5, 46.2], [35.5, 45.3], [39.4, 47.3], [39.5, 46.5], [38, 45], [40, 43.4], [38, 43.2], [35, 43.8], [31, 44.2]] },
  { id: 'levant', level: 'avoid', name: 'Off Gaza, Israel and Lebanon', links: [UKMTO],
    why: 'War zone and naval blockade. Cyprus and southern Turkey are the way round.',
    poly: [[33.6, 31.25], [34.25, 31.25], [35, 32.8], [35.65, 34.6], [35.9, 35.1], [35.2, 35.1], [34.7, 34.2], [34.2, 32.8], [33.5, 31.8]] },
  { id: 'libya', level: 'avoid', name: 'Coast of Libya', links: [NOON],
    why: 'Rival armed groups and coastguards stop boats. Do not stop here.',
    poly: [[11.6, 33.2], [15, 33.5], [20, 33], [25.1, 32.5], [25.1, 31.6], [20, 30.3], [19, 30.3], [15.2, 31.2], [13, 32.7], [11.6, 32.9]] },

  { id: 'mosquito', level: 'care', name: 'Caribbean coast of Honduras and Nicaragua', links: [CSSN],
    why: 'Robberies of yachts at remote anchorages. Sail in company and well offshore.',
    poly: [[-85, 16.2], [-83.2, 15.3], [-82.5, 14.5], [-82.6, 12], [-83.6, 11], [-84, 12.5], [-83.5, 14.5], [-84.5, 15.9]] },
  { id: 'westblack', level: 'care', name: 'Western Black Sea', links: [UKMTO],
    why: 'Sea mines from the war still drift ashore off Romania and Bulgaria.',
    poly: [[27.5, 41.9], [29, 41.9], [30.5, 43.5], [30, 45.2], [29.2, 45.3], [28.5, 44.3], [27.8, 42.8]] },
  { id: 'singapore', level: 'care', name: 'Singapore Strait', links: [IMB],
    why: 'Thieves board ships at anchor or slow in the strait, usually at night.',
    poly: [[103.4, 1.05], [104.6, 1.05], [104.6, 1.5], [104, 1.4], [103.4, 1.35]] },
  { id: 'cabodelgado', level: 'care', name: 'Northern Mozambique', links: [NOON],
    why: 'Islamist insurgency ashore in Cabo Delgado; boats have been attacked off its islands.',
    poly: [[40.4, -10.4], [41.6, -10.4], [41.6, -13.8], [40.4, -14]] },

  { id: 'horn', level: 'rough', name: 'Cape Horn and the Drake Passage', links: [NOON],
    why: 'The strongest winds and biggest seas on any usual route. Only with a strong boat and a weather window.',
    poly: [[-70, -54.5], [-64, -54.5], [-62, -56], [-62, -60], [-70, -60], [-72, -56]] },
  { id: 'agulhas', level: 'rough', name: 'Agulhas Current, South Africa', links: [NOON],
    why: 'South-west gales against a fast current raise huge, steep waves. Wait in port for the right window.',
    poly: [[18, -34], [20, -34.8], [25, -34.2], [30, -31.5], [32, -29], [33.5, -29.8], [31, -33], [26, -36], [20, -37], [17.5, -35]] },
  { id: 'biscay', level: 'rough', name: 'Bay of Biscay in winter', months: [10, 11, 12, 1, 2, 3], links: [NOON],
    why: 'Atlantic gales and big swell piling up on a shallow shelf. Most cross between May and September.',
    poly: [[-1.5, 43.5], [-1.2, 46.5], [-4.5, 48.3], [-7, 47.5], [-9.5, 44], [-8, 43.4]] },
  { id: 'lion', level: 'rough', name: 'Gulf of Lion (mistral)', months: [11, 12, 1, 2, 3, 4], links: [NOON],
    why: 'The mistral blows down the Rhône valley at gale force for days, with little warning of its strength.',
    poly: [[3, 43.5], [6, 43], [6.5, 42], [3.5, 41.5], [3.1, 42.3]] },
  { id: 'vela', level: 'rough', name: 'Colombian coast near Cabo de la Vela', months: [12, 1, 2, 3, 4], links: [NOON],
    why: 'One of the hardest passages of a world tour: strong trades and steep seas. Go close to shore at night, when it is calmer.',
    poly: [[-75.5, 11], [-72, 12.5], [-71, 12.5], [-71.5, 11.6], [-74, 11], [-75.5, 10.5]] },
  { id: 'tehuantepec', level: 'rough', name: 'Gulf of Tehuantepec', months: [10, 11, 12, 1, 2, 3, 4], links: [NOON],
    why: 'Winds funnel through the mountains at up to 50 knots out of a clear sky. Keep one foot on the beach.',
    poly: [[-96.5, 16], [-94, 16.2], [-93.3, 14.5], [-95.5, 13], [-97.5, 14.5]] },
  { id: 'monsoon', level: 'rough', name: 'Arabian Sea in the south-west monsoon', months: [6, 7, 8, 9], links: [NOON],
    why: 'Gales and big seas for months on end. Cross between November and March.',
    poly: [[52, 5], [70, 5], [72, 15], [66, 23], [57, 18], [51, 12]] },
  { id: 'banks', level: 'rough', name: 'Grand Banks: icebergs and fog', months: [3, 4, 5, 6, 7], links: [['International Ice Patrol', 'https://www.navcen.uscg.gov/international-ice-patrol-overview']],
    why: 'Icebergs drift south in spring, often hidden in thick fog.',
    poly: [[-53, 47], [-46, 47.5], [-44, 44], [-48, 41], [-53, 43]] },
];

export const LEVEL = { avoid: 'Avoid: security', care: 'Take care: security', rough: 'Rough water' };
export const dangerOn = (z, month) => !month || !z.months || z.months.includes(month);
