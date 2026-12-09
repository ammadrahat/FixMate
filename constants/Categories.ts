import { ServiceCategory } from '@/types';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: 'plumbing',
    name: 'Plumbing',
    icon: 'water',
    description: 'Pipes, leak fixes, water tanks, sanitary fittings & pump repairs',
    popularServices: [
      'Leak & Tap Repair',
      'Water Tank Cleaning & Motor',
      'Bathroom Sanitary Fitting',
      'Drain & Pipe Unclogging',
      'Geyser Connection'
    ],
    color: '#0284C7',
    bgLight: '#E0F2FE',
  },
  {
    id: 'electrical',
    name: 'Electrical Work',
    icon: 'flash',
    description: 'Wiring, circuit breakers, switches, fans, lights & UPS systems',
    popularServices: [
      'Fan & Light Installation',
      'Short Circuit Troubleshooting',
      'UPS & Inverter Wiring',
      'Circuit Breaker Replacement',
      'Main Distribution Board'
    ],
    color: '#EAB308',
    bgLight: '#FEF9C3',
  },
  {
    id: 'masonry',
    name: 'Masonry',
    icon: 'construct',
    description: 'Brickwork, plastering, floor tiles, marble polish & structural repairs',
    popularServices: [
      'Tile & Grout Repair',
      'Wall Plastering & Crack Fix',
      'Marble Grinding & Polish',
      'Concrete & Boundary Work',
      'Roof Seeping Treatment'
    ],
    color: '#D97706',
    bgLight: '#FEF3C7',
  },
  {
    id: 'carpentry',
    name: 'Carpentry',
    icon: 'hammer',
    description: 'Door locks, furniture repair, kitchen cabinets, wooden polish & shelves',
    popularServices: [
      'Door Lock & Hinges Fix',
      'Furniture Assembly & Repair',
      'Kitchen Cabinet Alignment',
      'Wood Polishing & Varnish',
      'Custom Wooden Shelves'
    ],
    color: '#92400E',
    bgLight: '#FDE68A',
  },
  {
    id: 'painting',
    name: 'Painting',
    icon: 'color-palette',
    description: 'Interior & exterior painting, weather-proofing, wall putty & polish',
    popularServices: [
      'Room Wall Emulsion Paint',
      'Waterproofing & Damp Control',
      'Door & Window Enamel Polish',
      'Texture & Accent Wall',
      'Exterior Weather-Sheet'
    ],
    color: '#8B5CF6',
    bgLight: '#EDE9FE',
  },
  {
    id: 'appliance',
    name: 'Appliance Repair',
    icon: 'cube',
    description: 'Air conditioners, refrigerators, washing machines & microwave repairs',
    popularServices: [
      'AC Gas Refill & Service',
      'Refrigerator Compressor Fix',
      'Washing Machine Motor & Drum',
      'Microwave Oven Repair',
      'Instant Water Heater Fix'
    ],
    color: '#10B981',
    bgLight: '#D1FAE5',
  },
  {
    id: 'ac',
    name: 'AC & Cooling',
    icon: 'snow',
    description: 'Split/inverter AC installation, gas refill, coil wash & PCB repair',
    popularServices: [
      'Split AC Master Service',
      'R-410A / R-32 Gas Refill',
      'Inverter AC PCB Repair',
      'Indoor Water Leak Fix',
    ],
    color: '#0EA5E9',
    bgLight: '#E0F2FE',
  },
  {
    id: 'geyser',
    name: 'Geyser & Heating',
    icon: 'flame',
    description: 'Instant & storage geyser installation, thermostat & gas valve service',
    popularServices: [
      'Instant Geyser Servicing',
      'Thermostat & Element Fix',
      'Gas Leak & Burner Check',
    ],
    color: '#F97316',
    bgLight: '#FFEDD5',
  },
  {
    id: 'cleaning',
    name: 'Home Cleaning',
    icon: 'sparkles',
    description: 'Deep sofa/carpet wash, water tank sanitization & full house cleaning',
    popularServices: [
      'Sofa & Carpet Deep Wash',
      'Underground Tank Sanitization',
      'Kitchen & Washroom Deep Clean',
    ],
    color: '#06B6D4',
    bgLight: '#CFFAFE',
  },
  {
    id: 'pest',
    name: 'Pest Control',
    icon: 'bug',
    description: 'Termite proofing, cockroach gel treatment, bed bugs & fumigation',
    popularServices: [
      'Termite Proofing Spray',
      'Cockroach & Ant Gel',
      'Full Home Fumigation',
    ],
    color: '#84CC16',
    bgLight: '#ECFCCB',
  },
  {
    id: 'custom',
    name: 'Custom Job',
    icon: 'camera',
    description: 'Post any custom repair with photos & get competitive Ustad bids',
    popularServices: [
      'Upload Photos & Get Quotes',
      'Multi-Trade Renovation',
      'Custom Handyman Task',
    ],
    color: '#6366F1',
    bgLight: '#E0E7FF',
  },
];

export const PREDEFINED_TRADES = [
  'Plumbing',
  'Electrical Work',
  'AC & Cooling',
  'Geyser & Heating',
  'Masonry',
  'Carpentry',
  'Painting',
  'Appliance Repair',
  'Home Cleaning',
  'Pest Control',
  'General Handyman',
];

export const TWIN_CITIES_SECTORS = [
  'Bahria Town (Phases 1-8)',
  'DHA Rawalpindi / Islamabad',
  'Chaklala Scheme 3',
  'Saddar / Mall Road',
  'Satellite Town',
  'Westridge / Peshawar Road',
  'Sector F-6 / F-7 / F-8',
  'Sector F-10 / F-11',
  'Sector G-9 / G-10 / G-11 / G-13',
  'Sector I-8 / I-10',
  'Gulberg Greens',
];
