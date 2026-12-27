export type ModelCatalogCategory =
  | 'Exterior & Architecture'
  | 'Landscape & Eco-Site'
  | 'Smart Interior & Luxury'
  | 'Construction Equipment'
  | 'MEP & Utility Systems';

export interface CatalogModelMeta {
  id: string;
  name: string;
  category: ModelCatalogCategory;
  shortDesc: string;
  dimensionsM: [number, number, number]; // [W, H, D]
  estCostInr: number;
  accentHex: string;
  uniqueFeature: string;
  defaultOffset: [number, number, number]; // sensible placement relative to plot corner
}

export interface PlacedCatalogModel {
  instanceId: string;
  modelId: string;
  label: string;
  position: [number, number, number];
  rotationY: number;
  scale: number;
}

export const MODEL_CATALOG_CATEGORIES: ModelCatalogCategory[] = [
  'Exterior & Architecture',
  'Landscape & Eco-Site',
  'Smart Interior & Luxury',
  'Construction Equipment',
  'MEP & Utility Systems',
];

export const MODEL_CATALOG_30: CatalogModelMeta[] = [
  // A. Exterior & Architecture (6)
  {
    id: 'pergola_gazebo',
    name: 'Teak Courtyard Gazebo Pergola',
    category: 'Exterior & Architecture',
    shortDesc: '4-post slatted Burma teak pergola with warm recessed beams & stone plinth.',
    dimensionsM: [3.2, 2.8, 3.2],
    estCostInr: 185000,
    accentHex: '#9A6338',
    uniqueFeature: 'Louvered shadow canopy',
    defaultOffset: [-3.5, 0, 6.2],
  },
  {
    id: 'fountain_lotus',
    name: 'Tiered Lotus Water Fountain',
    category: 'Exterior & Architecture',
    shortDesc: '3-tier carved granite basin with glowing cyan water ripple & brass spout.',
    dimensionsM: [2.2, 1.85, 2.2],
    estCostInr: 95000,
    accentHex: '#0284C7',
    uniqueFeature: 'Glowing animated pool ring',
    defaultOffset: [3.5, 0, 6.2],
  },
  {
    id: 'solar_carport',
    name: 'Solar PV Cantilever Carport',
    category: 'Exterior & Architecture',
    shortDesc: 'Structural steel truss canopy carrying 8 tilted mono-PERC solar modules.',
    dimensionsM: [5.4, 2.9, 3.4],
    estCostInr: 340000,
    accentHex: '#1E3A8A',
    uniqueFeature: '3.6 kW bifacial PV roof',
    defaultOffset: [-3.2, 0, 4.8],
  },
  {
    id: 'spiral_stair',
    name: 'Helical Steel Spiral Staircase',
    category: 'Exterior & Architecture',
    shortDesc: 'Central mast spiral stair with 14 cantilevered oak treads & curved rail.',
    dimensionsM: [2.1, 3.6, 2.1],
    estCostInr: 210000,
    accentHex: '#334155',
    uniqueFeature: 'True 360° helical geometry',
    defaultOffset: [5.8, 0, 1.5],
  },
  {
    id: 'roof_skybar',
    name: 'Rooftop Sky-Lounge Bar Unit',
    category: 'Exterior & Architecture',
    shortDesc: 'Quartz curved bar counter, 4 brass bar stools, overhead glass rack & awning.',
    dimensionsM: [3.6, 2.4, 2.0],
    estCostInr: 265000,
    accentHex: '#B45309',
    uniqueFeature: 'Terrace hospitality pod',
    defaultOffset: [0, 0, 5.8],
  },
  {
    id: 'courtyard_swing',
    name: 'Chettinad Carved Jhula Swing',
    category: 'Exterior & Architecture',
    shortDesc: 'Heritage A-frame timber pavilion suspending a brass-chained teak plank swing.',
    dimensionsM: [2.4, 2.3, 1.4],
    estCostInr: 125000,
    accentHex: '#7C2D12',
    uniqueFeature: 'Suspended brass-chain seat',
    defaultOffset: [2.8, 0, 5.6],
  },

  // B. Landscape & Eco-Site (6)
  {
    id: 'palm_grove',
    name: 'Triple-Trunk Royal Palm Cluster',
    category: 'Landscape & Eco-Site',
    shortDesc: 'Sculptural cluster of 3 ringed palm trunks with arching multi-layer fronds.',
    dimensionsM: [3.0, 5.4, 3.0],
    estCostInr: 42000,
    accentHex: '#15803D',
    uniqueFeature: 'Layered tropical silhouette',
    defaultOffset: [-6.0, 0, 5.5],
  },
  {
    id: 'zen_rock_garden',
    name: 'Zen Rock & Bamboo Sanctuary',
    category: 'Landscape & Eco-Site',
    shortDesc: 'Raked white gravel frame, sculpted granite boulders, lantern & bamboo culms.',
    dimensionsM: [3.0, 2.2, 2.4],
    estCostInr: 78000,
    accentHex: '#4D7C0F',
    uniqueFeature: 'Japanese stone lantern',
    defaultOffset: [6.0, 0, 4.8],
  },
  {
    id: 'ev_charger_kiosk',
    name: 'Dual-Gun 22kW EV Fast Charger',
    category: 'Landscape & Eco-Site',
    shortDesc: 'Weatherproof AC/DC charging pedestal with backlit LED display & coiled cables.',
    dimensionsM: [0.9, 1.85, 0.7],
    estCostInr: 145000,
    accentHex: '#10B981',
    uniqueFeature: 'Smart EV metering kiosk',
    defaultOffset: [-5.2, 0, 3.2],
  },
  {
    id: 'rainwater_pit',
    name: 'Rainwater Recharge Filter Pit',
    category: 'Landscape & Eco-Site',
    shortDesc: 'Cutaway masonry chamber revealing pebbles, gravel & coarse sand filtration beds.',
    dimensionsM: [1.8, 1.4, 1.8],
    estCostInr: 68000,
    accentHex: '#0EA5E9',
    uniqueFeature: 'Exposed 3-layer filter cut',
    defaultOffset: [6.2, 0, -2.5],
  },
  {
    id: 'biogas_digester',
    name: 'Dome-Top Biogas Compost Unit',
    category: 'Landscape & Eco-Site',
    shortDesc: 'Eco kitchen-waste anaerobic digester dome with inlet funnel & gas meter valve.',
    dimensionsM: [1.9, 1.65, 1.9],
    estCostInr: 82000,
    accentHex: '#047857',
    uniqueFeature: 'Green dome digester',
    defaultOffset: [-6.4, 0, -4.5],
  },
  {
    id: 'outdoor_amphitheater',
    name: 'Stepped Garden Amphitheater Deck',
    category: 'Landscape & Eco-Site',
    shortDesc: 'Three-tier curved sandstone & timber seating steps around a firepit hearth.',
    dimensionsM: [4.4, 1.2, 3.0],
    estCostInr: 230000,
    accentHex: '#B45339',
    uniqueFeature: 'Semicircular social hearth',
    defaultOffset: [0, 0, -6.5],
  },

  // C. Smart Interior & Luxury (6)
  {
    id: 'kitchen_island',
    name: 'Waterfall Quartz Kitchen Island',
    category: 'Smart Interior & Luxury',
    shortDesc: 'Fluted oak island base with white marble waterfall top, hob & 3 pendant globes.',
    dimensionsM: [2.8, 2.2, 1.3],
    estCostInr: 295000,
    accentHex: '#D97706',
    uniqueFeature: 'Suspended brass pendants',
    defaultOffset: [-1.5, 0, 0.2],
  },
  {
    id: 'home_theater_pod',
    name: 'Acoustic Home Theater Suite',
    category: 'Smart Interior & Luxury',
    shortDesc: 'Curved cinema screen, walnut acoustic slats, raised riser & 6 plush recliners.',
    dimensionsM: [4.2, 2.5, 3.4],
    estCostInr: 480000,
    accentHex: '#7F1D1D',
    uniqueFeature: 'Tiered cinema seating',
    defaultOffset: [1.5, 0, -1.2],
  },
  {
    id: 'jacuzzi_spa',
    name: 'Cedar-Decked Corner Jacuzzi Spa',
    category: 'Smart Interior & Luxury',
    shortDesc: 'Circular hydro-massage hot tub sunk in teak decking with recessed steps & glow.',
    dimensionsM: [2.6, 1.0, 2.6],
    estCostInr: 360000,
    accentHex: '#06B6D4',
    uniqueFeature: 'Underwater LED spa basin',
    defaultOffset: [3.2, 0, -4.5],
  },
  {
    id: 'wine_display_wall',
    name: 'Backlit Glass Wine Cellar Wall',
    category: 'Smart Interior & Luxury',
    shortDesc: 'Floor-to-ceiling tinted glass cabinet with oak bottle cradles & warm amber strips.',
    dimensionsM: [2.4, 2.6, 0.6],
    estCostInr: 175000,
    accentHex: '#92400E',
    uniqueFeature: 'Warm backlit display grid',
    defaultOffset: [-2.8, 0, -1.8],
  },
  {
    id: 'indoor_planter_wall',
    name: 'Hydroponic Living Green Wall',
    category: 'Smart Interior & Luxury',
    shortDesc: 'Modular vertical botanical frame packed with multi-tone fern clusters & drip rail.',
    dimensionsM: [2.6, 2.5, 0.45],
    estCostInr: 92000,
    accentHex: '#16A34A',
    uniqueFeature: 'Multi-species lush texture',
    defaultOffset: [0.5, 0, 2.5],
  },
  {
    id: 'grand_piano',
    name: 'Concert Baby Grand Piano',
    category: 'Smart Interior & Luxury',
    shortDesc: 'Ebony lacquer curved soundboard, propped lid, brass pedals, ivory keys & bench.',
    dimensionsM: [1.8, 1.55, 2.0],
    estCostInr: 620000,
    accentHex: '#0F172A',
    uniqueFeature: 'Sculpted open-lid harp',
    defaultOffset: [2.2, 0, 1.8],
  },

  // D. Construction Equipment (6)
  {
    id: 'tower_crane_mini',
    name: 'Luffing-Jib Tower Crane',
    category: 'Construction Equipment',
    shortDesc: 'Lattice mast tower crane with operator cab, concrete counterweight & hook block.',
    dimensionsM: [6.8, 8.6, 2.2],
    estCostInr: 1850000,
    accentHex: '#EAB308',
    uniqueFeature: 'Full lattice jib assembly',
    defaultOffset: [7.2, 0, 2.5],
  },
  {
    id: 'rmc_batch_plant',
    name: 'Site Concrete Batching Silo',
    category: 'Construction Equipment',
    shortDesc: 'Twin aggregate hoppers, vertical cement silo, screw conveyor & drum mixer unit.',
    dimensionsM: [4.2, 5.2, 2.8],
    estCostInr: 1420000,
    accentHex: '#64748B',
    uniqueFeature: 'On-site RMC silo station',
    defaultOffset: [-7.5, 0, 1.8],
  },
  {
    id: 'scissor_lift',
    name: 'Electric Hydraulic Scissor Lift',
    category: 'Construction Equipment',
    shortDesc: 'Cross-braced scissor boom rising to guarded steel work deck with wheel base.',
    dimensionsM: [2.2, 3.8, 1.3],
    estCostInr: 490000,
    accentHex: '#F97316',
    uniqueFeature: 'Elevated X-brace pantograph',
    defaultOffset: [6.2, 0, 5.4],
  },
  {
    id: 'vibratory_roller',
    name: 'Tandem Vibratory Road Roller',
    category: 'Construction Equipment',
    shortDesc: 'Dual steel compacting drums, articulated engine hood & yellow ROPS safety canopy.',
    dimensionsM: [3.2, 2.2, 1.6],
    estCostInr: 980000,
    accentHex: '#CA8A04',
    uniqueFeature: 'Dual steel drum compactor',
    defaultOffset: [-6.0, 0, 7.2],
  },
  {
    id: 'site_office_cabin',
    name: 'Glazed Engineer Porta-Cabin',
    category: 'Construction Equipment',
    shortDesc: 'Insulated steel container office with glass entry, split AC unit & safety signage.',
    dimensionsM: [4.6, 2.7, 2.4],
    estCostInr: 325000,
    accentHex: '#1D4ED8',
    uniqueFeature: 'Field HQ w/ roof AC',
    defaultOffset: [-7.2, 0, 5.6],
  },
  {
    id: 'material_hoist',
    name: 'Twin-Cage Material Hoist Lift',
    category: 'Construction Equipment',
    shortDesc: 'Vertical steel rack-and-pinion mast hoisting dual mesh-enclosed cargo cages.',
    dimensionsM: [2.8, 6.4, 1.8],
    estCostInr: 680000,
    accentHex: '#DC2626',
    uniqueFeature: 'Dual vertical elevator cages',
    defaultOffset: [6.4, 0, -0.5],
  },

  // E. MEP & Utility Systems (6)
  {
    id: 'dg_generator',
    name: '125 kVA Acoustic DG Generator',
    category: 'MEP & Utility Systems',
    shortDesc: 'Soundproof louvered diesel genset canopy on RCC plinth w/ exhaust stack.',
    dimensionsM: [3.4, 2.1, 1.4],
    estCostInr: 790000,
    accentHex: '#0F766E',
    uniqueFeature: 'Industrial acoustic housing',
    defaultOffset: [6.8, 0, -5.0],
  },
  {
    id: 'transformer_yard',
    name: 'Fenced Transformer Utility Bay',
    category: 'MEP & Utility Systems',
    shortDesc: 'Oil-cooled ribbed radiator transformer with HT bushings & chain-link safety fence.',
    dimensionsM: [3.2, 2.6, 2.8],
    estCostInr: 1150000,
    accentHex: '#475569',
    uniqueFeature: 'Insulator bushings & fence',
    defaultOffset: [-7.0, 0, -5.8],
  },
  {
    id: 'solar_water_heater',
    name: 'Evacuated-Tube Solar Geyser Bank',
    category: 'MEP & Utility Systems',
    shortDesc: 'Insulated cylindrical stainless tank fed by 12 angled vacuum-glass collector tubes.',
    dimensionsM: [2.6, 1.85, 2.1],
    estCostInr: 68000,
    accentHex: '#2563EB',
    uniqueFeature: '12-tube thermal collector',
    defaultOffset: [2.5, 0, -6.2],
  },
  {
    id: 'fire_hydrant_panel',
    name: 'Fire Hydrant & Jockey Pump Skid',
    category: 'MEP & Utility Systems',
    shortDesc: 'Twin red booster pumps, pressure manifold, hose reel cabinet & alarm strobe.',
    dimensionsM: [2.4, 1.9, 1.2],
    estCostInr: 285000,
    accentHex: '#DC2626',
    uniqueFeature: 'Complete hydrant pump skid',
    defaultOffset: [5.4, 0, -5.6],
  },
  {
    id: 'stp_compact_plant',
    name: 'Compact Containerized STP Unit',
    category: 'MEP & Utility Systems',
    shortDesc: 'Modular steel sewage treatment plant with blower hood, aeration pipework & ladder.',
    dimensionsM: [4.2, 2.4, 2.1],
    estCostInr: 940000,
    accentHex: '#0284C7',
    uniqueFeature: 'Recycled-water plant skid',
    defaultOffset: [-4.2, 0, -6.8],
  },
  {
    id: 'cctv_mast_tower',
    name: 'Perimeter CCTV & Floodlight Mast',
    category: 'MEP & Utility Systems',
    shortDesc: 'Galvanized octagonal mast carrying dual LED floodlights, PTZ dome & solar panel.',
    dimensionsM: [1.4, 5.8, 1.4],
    estCostInr: 74000,
    accentHex: '#64748B',
    uniqueFeature: 'Solar security camera mast',
    defaultOffset: [7.0, 0, 6.8],
  },
];

export function getCatalogModelById(id: string): CatalogModelMeta | undefined {
  return MODEL_CATALOG_30.find((m) => m.id === id);
}

const PLACED_KEY_PREFIX = 'buildbim_placed_models_v1_';

export function loadPlacedCatalogModels(projectId: string): PlacedCatalogModel[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(`${PLACED_KEY_PREFIX}${projectId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePlacedCatalogModels(projectId: string, items: PlacedCatalogModel[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${PLACED_KEY_PREFIX}${projectId}`, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}
