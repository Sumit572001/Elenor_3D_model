'use strict';
/* =====================================================================
   CONTENT · views, captions and unit data (dimensions from brochure plans)
   ===================================================================== */
const EXTERIOR_VIEWS = [
  { key: 'aerial', chip: 'Aerial', title: 'The Aerial View',
    cap: 'Two towers on one sculpted podium, with 40+ leisure realms laid across ground, podium and terrace.',
    meta: 'Towers A & B · Podium pools · Ground-level gardens · Temple pavilion',
    eye: [-235, 170, 205], target: [-18, 12, 12], fov: 40, rend: 'masterplan', rendCap: 'Project master plan · 40+ leisure realms designed to delight' },
  { key: 'front', chip: 'Front', title: 'The Front Elevation',
    cap: 'Along Lullanagar Road: a retail promenade, the floating-gym clubhouse and an infinity pool, framed in light.',
    meta: 'Retail high street · Floating gym clubhouse · Infinity edge pool',
    eye: [10, 16, 112], target: [-8, 50, 6], fov: 50, rend: 'elevation', rendCap: 'Front elevation · Architectural rendition' },
  { key: 'back', chip: 'Back', title: 'The Hill-View Face',
    cap: 'The rear face turns its sun decks and timber louvres toward the open cantonment land and the hills beyond.',
    meta: 'Hill view · Sun-deck residences · Timber louvre frames',
    eye: [-175, 105, -175], target: [4, 54, -8], fov: 42, rend: 'hillview', rendCap: 'Sun-deck residences overlooking the hills · Architectural rendition' },
  { key: 'roof', chip: 'From the Rooftop', title: 'From the Rooftop',
    cap: 'Above the duplex level: a sky-gazing deck, net cricket, a maze garden and an open-air theatre under the NYATI crown.',
    meta: 'Sky gazing deck · Net cricket · Maze garden · Yoga deck · Open-air theatre',
    eye: [15, 142, 45], target: [0, 114.5, 3], fov: 48, rend: 'rooftop', rendCap: 'Signature rooftop indulgences · Architectural rendition' }
];

const VIEW_IDX = k => EXTERIOR_VIEWS.findIndex(v => v.key === k);

const HOTSPOTS = [
  { p: [-4.3, 20.5, 36.8], label: 'Floating Gym Clubhouse', rend: 'clubhouse', cap: 'The clubhouse and its cantilevered gym, suspended above the podium pool.' },
  { p: [-10, 11.2, 38], label: 'Infinity Edge Pool', rend: 'pool', cap: 'The infinity edge pool, merging the podium with the city horizon.' },
  { p: [6, 5.2, 47], label: 'Retail Promenade', rend: 'retail', cap: 'An exclusive high-street promenade along Lullanagar Road.' },
  { p: [12, 114.9, 6], label: 'Rooftop Retreats', rend: 'rooftop', cap: 'Open gym, sky gazing deck, net cricket and more on the terrace level.' },
  { p: [-24, 109.8, 15.3], label: 'Duplex Sky Residences', rend: 'crown', cap: 'Double-height duplex residences crowning the towers.' },
  { p: [-50, 4, 15], label: 'Ground Leisure Realms', rend: 'aerial', cap: 'Play court, kids’ play area, lawns and the temple pavilion at ground level.' },
  { p: [0, 60, 15], label: 'Towers A & B', rend: 'tower', cap: 'Towers A and B rise together as one sculpted elevation.' }
];

const ROOM_KEYS = ['living', 'bedroom', 'kitchen', 'bath', 'lobby', 'plan'];
/* rendered stops: offline path-traced 360° panoramas (Blender Cycles) of this same model, shown in place of the live room where one exists.
   sx/sz: how the residence was placed when rendered (its unit's hand), so any instance of the plan can show it; at: the unit it was rendered in. */
/* rendered stills for exterior views: shown at the view's home position, faded out as soon as the camera leaves it.
   cam: the camera the still was rendered from (vertical fov, image aspect, rising-front shift), tour coordinates. */
/* Render option: where a picture is cropped by the screen, the part of it to keep in view first (fractions of its width and height).
   The pictures themselves are found by the build (shots/<context>_<2k|4k>.webp) and listed in ASSETS.shots. */
const SHOT_FOCUS = { 'ext:front': [.5, .42], 'ext:aerial': [.5, .5], 'ext:back': [.55, .45], 'ext:roof': [.5, .5] };
const RENDER_VIEWS = {}, RENDER_STOPS = {};   // the earlier overlay and panorama modes are not used: a render is a separate single image now
const ROOM_NAMES = { living: 'Living Room', bedroom: 'Bedroom', kitchen: 'Kitchen', bath: 'Bath', lobby: 'Lobby', plan: '3D Plan', inTower: 'On its floor' };

/* finish schedule from the reference renders (living: cream boucle, grey rug, walnut, brass; bedroom: fluted walnut headboard,
   linen panels, white bedding, ochre knit throw; kitchen: dark taupe matt joinery, white quartz; toilets: warm crema marble).
   Every unit follows the same references; only the accent textiles vary slightly from unit to unit. */
const REF = { sofa: '#DDD5C9', chair: '#B9AA99', head: '#D2C6B5', wood: '#4F3727', metal: '#B8925A', wall: '#EEE8DF', kitchenWall: '#D6C3B4', crema: '#E8DCCA', quartz: '#EEEBE6', lamp: '#EEEAE3', shade: '#F3EBDD' };
const PALETTES = [
  { sofa: REF.sofa, acc: '#7A5C45', wood: REF.wood, metal: REF.metal, feat: 'fluted', featC: '#5A3D29', rug: '#A89275', head: REF.head, throw: '#9E7238', cab: '#4B4540', chair: REF.chair, art: 0 },
  { sofa: REF.sofa, acc: '#5E534B', wood: REF.wood, metal: REF.metal, feat: 'marble', featC: '#ECE6DC', rug: '#8E8376', head: REF.head, throw: '#986A36', cab: '#47423D', chair: REF.chair, art: 1 },
  { sofa: REF.sofa, acc: '#8C6A48', wood: REF.wood, metal: REF.metal, feat: 'fluted', featC: '#5A3D29', rug: '#B09A7C', head: REF.head, throw: '#A27838', cab: '#524B45', chair: REF.chair, art: 0 },
  { sofa: REF.sofa, acc: '#6A615A', wood: REF.wood, metal: REF.metal, feat: 'dark', featC: '#3B3632', rug: '#7E7366', head: REF.head, throw: '#8C6436', cab: '#45403B', chair: REF.chair, art: 1 },
  { sofa: REF.sofa, acc: '#7B5B3E', wood: REF.wood, metal: REF.metal, feat: 'marble', featC: '#E9E3D8', rug: '#A58F72', head: REF.head, throw: '#9E7238', cab: '#4E4842', chair: REF.chair, art: 0 },
  { sofa: REF.sofa, acc: '#857560', wood: REF.wood, metal: REF.metal, feat: 'fluted', featC: '#5A3D29', rug: '#988A78', head: REF.head, throw: '#9A7038', cab: '#4A4440', chair: REF.chair, art: 1 },
  { sofa: REF.sofa, acc: '#5B4C42', wood: REF.wood, metal: REF.metal, feat: 'marble', featC: '#EFEAE1', rug: '#9C8B76', head: REF.head, throw: '#9E7238', cab: '#4B4540', chair: REF.chair, art: 0 },
  { sofa: REF.sofa, acc: '#6E5440', wood: REF.wood, metal: REF.metal, feat: 'dark', featC: '#2F2B29', rug: '#A28C6E', head: REF.head, throw: '#A47A3A', cab: '#47413C', chair: REF.chair, art: 1 }
];

const UNITS = [
  { id: 'u3', name: '3 BHK', area: '1,911 sq.ft. carpet', where: 'Tower A · Unit 01 · Refuge floors', alt: 58, view: 'hill', pal: 0,
    plan: 'plan29', planTitle: 'Tower A · 3 BHK Refuge Unit Plan · 1,911 sq.ft.',
    rooms: {
      living:  { W: 4.27, D: 6.28, dining: [4.27, 3.17], deck: 6.13, layout: 'deep', cap: 'A 14′ × 20′6″ living room in imported marble opens straight onto a 20-foot sun deck.', meta: 'Living 4.27 × 6.28 m · Dining 4.27 × 3.17 m · Deck 6.13 × 2.13 m' },
      bedroom: { W: 3.96, D: 5.49, master: true, deck: true, cap: 'The 13′ × 18′ master suite, with engineered-wood floors, its own deck and a walk-in wardrobe.', meta: 'Master bedroom 3.96 × 5.49 m · Deck 4.01 × 2.13 m · Walk-in 1.70 × 2.64 m' },
      kitchen: { W: 3.66, D: 3.05, layout: 'parallel', cap: 'A 12′ × 10′ kitchen with a quartz counter, hob and chimney, and a separate utility for the everyday.', meta: 'Kitchen 3.66 × 3.05 m · Utility 1.45 × 3.10 m' },
      bath:    { W: 2.13, D: 2.64, tub: false, cap: 'The master bath: matt-finish floors, full-height tile dado, a glass shower and premium sanitaryware.', meta: 'Master toilet 2.13 × 2.64 m · Shower cubicle · Concealed hot & cold plumbing' },
      lobby:   { W: 1.68, D: 3.52, cap: 'A marble-floored 5′6″ × 11′6″ foyer behind a veneer main door with biometric lock and video door phone.', meta: 'Lobby 1.68 × 3.52 m · Biometric lock · Video door phone' } } },

  { id: 'u35', name: '3.5 BHK', area: '1,789 – 1,798 sq.ft. carpet', where: 'Tower A & B', alt: 64, view: 'city', pal: 1,
    plan: 'plan31', planTitle: 'Tower A · 3.5 BHK Unit Plan · 1,798 sq.ft.',
    rooms: {
      living:  { W: 4.27, D: 5.30, dining: [3.04, 4.02], deck: 4.39, layout: 'deep', cap: 'A 14′ × 17′6″ living room that flows into a 10′ × 13′2″ dining, with decks to step out onto.', meta: 'Living 4.27 × 5.30 m · Dining 3.04 × 4.02 m · Deck 4.39 × 2.13 m' },
      bedroom: { W: 3.35, D: 5.31, master: true, deck: true, cap: 'An 11′ × 17′5″ master bedroom in warm herringbone wood, with a lounge corner and its own 11′2″ deck.', meta: 'Master bedroom 3.35 × 5.31 m · Deck 3.40 × 2.13 m · Walk-in 1.75 × 2.75 m' },
      kitchen: { W: 3.00, D: 2.98, layout: 'L', cap: 'A compact 9′10″ × 9′9″ L-shaped kitchen beside the puja room, backed by its own utility.', meta: 'Kitchen 3.00 × 2.98 m · Utility 3.00 × 1.35 m · Puja 1.52 × 1.52 m' },
      bath:    { W: 1.85, D: 2.75, tub: false, cap: 'A 6′ × 9′ master bath with a walk-in shower and concealed hot and cold plumbing.', meta: 'Master toilet 1.85 × 2.75 m · Single-lever concealed diverter' },
      lobby:   { W: 1.52, D: 2.52, cap: 'The 5′ × 8′3″ entry foyer opens onto dining and living in one marble-floored sweep.', meta: 'Lobby 1.52 × 2.52 m · Imported marble flooring' } } },

  { id: 'u4', name: '4 BHK', area: '2,353 sq.ft. carpet', where: 'Tower B · Unit 02 · 7th refuge floor', alt: 29, view: 'hill', pal: 2,
    plan: 'plan47', planTitle: 'Tower B · 4 BHK Refuge Unit Plan · 2,353 sq.ft.',
    rooms: {
      living:  { W: 4.27, D: 6.32, dining: [4.27, 3.13], deck: 6.13, layout: 'deep', cap: 'A 14′ × 20′9″ living room with a 20-foot deck, set between three of the four bedrooms.', meta: 'Living 4.27 × 6.32 m · Dining 4.27 × 3.13 m · Deck 6.13 × 2.13 m' },
      bedroom: { W: 3.96, D: 4.98, master: true, deck: true, cap: 'A 13′ × 16′4″ master suite with its own 13′2″ deck, a walk-in wardrobe and a seating nook.', meta: 'Master bedroom 3.96 × 4.98 m · Deck 4.01 × 2.13 m · Walk-in 2.45 × 1.98 m' },
      kitchen: { W: 3.66, D: 3.91, layout: 'island', cap: 'A 12′ × 12′10″ kitchen with a central island, plus a separate store and utility.', meta: 'Kitchen 3.66 × 3.91 m · Store 1.58 × 1.64 m · Utility 3.05 × 2.20 m' },
      bath:    { W: 2.45, D: 2.75, tub: true, cap: 'An 8′ × 9′ master bath with a soaking tub along the wall, a stone-topped vanity and premium sanitaryware.', meta: 'Master toilet 2.45 × 2.75 m · Bathtub' },
      lobby:   { W: 1.68, D: 3.52, cap: 'A 5′6″ × 11′6″ foyer that leads straight into the dining space.', meta: 'Lobby 1.68 × 3.52 m · Veneer-finish main door' } } },

  { id: 'u45', name: '4.5 BHK', area: '2,325 sq.ft. carpet', where: 'Tower A & B', alt: 74, view: 'city', pal: 3,
    plan: 'plan33', planTitle: 'Tower A · 4.5 BHK Unit Plan · 2,325 sq.ft.',
    rooms: {
      living:  { W: 4.27, D: 6.28, dining: [4.27, 3.17], deck: 6.13, layout: 'deep', cap: 'A 14′ × 20′6″ living room between the bedrooms, opening onto a 20′ × 7′ sun deck.', meta: 'Living 4.27 × 6.28 m · Dining 4.27 × 3.17 m · Deck 6.13 × 2.13 m' },
      bedroom: { W: 3.96, D: 5.49, master: true, deck: true, cap: 'The 13′ × 18′ master suite: herringbone floors, a 13′2″ deck and a dressing walk-in.', meta: 'Master bedroom 3.96 × 5.49 m · Deck 4.01 × 2.13 m · Walk-in 1.70 × 2.64 m' },
      kitchen: { W: 3.66, D: 3.05, layout: 'parallel', cap: 'A 12′ × 10′ kitchen with hob, chimney and dishwasher point, next to a 4′9″ × 10′2″ utility.', meta: 'Kitchen 3.66 × 3.05 m · Utility 1.45 × 3.10 m' },
      bath:    { W: 2.13, D: 2.64, tub: false, cap: 'A 7′ × 8′8″ master bath with a frameless glass shower and a stone-topped vanity.', meta: 'Master toilet 2.13 × 2.64 m · Kohler / Jaquar / RAK or equivalent' },
      lobby:   { W: 1.68, D: 5.22, cap: 'A 17-foot entrance gallery in imported marble, with a powder room and servant room off it.', meta: 'Lobby 1.68 × 5.22 m · Powder toilet · Servant room' } } },

  { id: 'u45g', name: '4.5 BHK Grand', area: '2,757 sq.ft. carpet', where: 'Tower B · Unit 02 · Floors 9–29 (not refuge floors)', alt: 86, view: 'city', pal: 4,
    plan: 'plan49', planTitle: 'Tower B · 4.5 BHK Grand Unit Plan · 2,757 sq.ft.',
    rooms: {
      living:  { W: 7.75, D: 4.98, dining: [4.27, 4.47], deck: 7.82, layout: 'wide', cap: 'A 25′5″ × 16′4″ grand living room with space for two lounges, opening to a 25′8″ deck.', meta: 'Living 7.75 × 4.98 m · Dining 4.27 × 4.47 m · Deck 7.82 × 2.13 m' },
      bedroom: { W: 3.96, D: 4.98, master: true, deck: true, cap: 'A 13′ × 16′4″ master suite with a walk-in, a private deck and a reading corner.', meta: 'Master bedroom 3.96 × 4.98 m · Deck 4.01 × 2.13 m · Walk-in 2.45 × 1.98 m' },
      kitchen: { W: 3.66, D: 3.91, layout: 'island', cap: 'A 12′ × 12′10″ island kitchen with a quartz counter, built-in hob and a separate store.', meta: 'Kitchen 3.66 × 3.91 m · Store 1.58 × 1.64 m · Utility 3.05 × 2.20 m' },
      bath:    { W: 2.45, D: 2.75, tub: true, cap: 'An 8′ × 9′ master bath with a soaking tub along the wall and wall-hung fittings.', meta: 'Master toilet 2.45 × 2.75 m · Bathtub' },
      lobby:   { W: 1.68, D: 4.52, cap: 'A 14′10″ entrance gallery that opens onto a 14′ × 14′8″ dining space.', meta: 'Lobby 1.68 × 4.52 m · Dining 4.27 × 4.47 m' } } },

  { id: 'u55', name: '5.5 BHK', area: '2,757 sq.ft. carpet', where: 'Tower B · Unit 02 · Floors 1–6 and 8', alt: 26, view: 'hill', pal: 5,
    plan: 'plan50', planTitle: 'Tower B · 5.5 BHK Unit Plan · 2,757 sq.ft.',
    rooms: {
      living:  { W: 4.27, D: 6.32, dining: [4.27, 3.12], deck: 6.13, layout: 'deep', cap: 'A 14′ × 20′9″ living room at the centre of five bedrooms, opening onto a 20-foot deck.', meta: 'Living 4.27 × 6.32 m · Dining 4.27 × 3.12 m · Deck 6.13 × 2.13 m' },
      bedroom: { W: 3.96, D: 4.98, master: true, deck: true, cap: 'The 13′ × 16′4″ master bedroom, one of five, with a walk-in and its own 13′2″ deck.', meta: 'Master bedroom 3.96 × 4.98 m · Deck 4.01 × 2.13 m · Walk-in 2.45 × 1.98 m' },
      kitchen: { W: 3.66, D: 3.91, layout: 'island', cap: 'A 12′ × 12′10″ kitchen with an island, a puja room and a 10′ × 7′2″ utility beside it.', meta: 'Kitchen 3.66 × 3.91 m · Utility 3.05 × 2.20 m · Puja 1.37 × 1.76 m' },
      bath:    { W: 2.45, D: 2.75, tub: true, cap: 'An 8′ × 9′ master bath with a soaking tub along the wall and a stone-topped vanity.', meta: 'Master toilet 2.45 × 2.75 m · Bathtub' },
      lobby:   { W: 1.68, D: 5.22, cap: 'A 17-foot marble gallery behind the main door, with a powder room and staff room off it.', meta: 'Lobby 1.68 × 5.22 m · Powder toilet · Servant room' } } },

  { id: 'u45d', name: '4.5 BHK Duplex', area: '2,980 sq.ft. carpet', where: 'Tower A & B · Duplex level', alt: 106, view: 'city', pal: 6,
    plan: 'plan35', planTitle: 'Tower A · 4.5 BHK Duplex · 2,980 sq.ft.',
    rooms: {
      living:  { W: 7.90, D: 5.33, dining: null, deck: 0, layout: 'duplex', cap: 'A double-height 26′ × 17′6″ living and dining room, overlooked by the upper floor.', meta: 'Living / dining 7.90 × 5.33 m · Double-height · Internal staircase' },
      bedroom: { W: 3.35, D: 5.31, master: true, deck: true, cap: 'An 11′ × 17′5″ master suite upstairs, with herringbone floors and a dressing walk-in.', meta: 'Master bedroom 3.35 × 5.31 m · Deck 3.40 × 2.13 m · Walk-in 3.35 × 2.75 m' },
      kitchen: { W: 4.15, D: 2.98, layout: 'island', cap: 'A 13′7″ × 9′9″ kitchen with an island and a full-width utility behind it.', meta: 'Kitchen 4.15 × 2.98 m · Utility 4.15 × 1.35 m' },
      bath:    { W: 3.38, D: 3.08, tub: true, cap: 'An 11′ × 10′ master bath upstairs, with a freestanding tub and a separate shower.', meta: 'Master toilet 3.38 × 3.08 m · Bathtub · Shower cubicle' },
      lobby:   { W: 1.52, D: 2.52, duplex: true, cap: 'A marble entry foyer beside the internal staircase that rises to the bedrooms and home theatre.', meta: 'Lobby 1.52 × 2.52 m · Hobbies / home theatre 4.15 × 4.45 m upstairs' } } },

  { id: 'u65d', name: '6.5 BHK Duplex', area: '3,994 – 3,996 sq.ft. carpet', where: 'Tower A & B · Duplex level', alt: 106, view: 'hill', pal: 7,
    plan: 'plan37', planTitle: 'Tower A · 6.5 BHK Duplex · 3,994 sq.ft.',
    rooms: {
      living:  { W: 7.75, D: 6.28, dining: null, deck: 7.83, layout: 'duplex', cap: 'A double-height 25′5″ × 20′7″ living room with two lounges, opening to a 25′8″ deck.', meta: 'Living 7.75 × 6.28 m · Double-height · Deck 7.83 × 2.13 m' },
      bedroom: { W: 3.96, D: 5.49, master: true, deck: true, cap: 'A 13′ × 18′ master suite on the upper floor, with its own deck and a walk-in.', meta: 'Master bedroom 3.96 × 5.49 m · Deck 4.01 × 2.13 m · Walk-in 3.96 × 1.85 m' },
      kitchen: { W: 3.66, D: 3.05, layout: 'parallel', cap: 'A 12′ × 10′ kitchen that opens to the passage over a long counter, with a 4′9″ × 10′2″ utility.', meta: 'Kitchen 3.66 × 3.05 m · Utility 1.45 × 3.10 m' },
      bath:    { W: 3.96, D: 1.85, tub: true, long: true, cap: 'A 13′ × 6′ master bath upstairs: a tub along the window and a frameless shower.', meta: 'Master toilet 3.96 × 1.85 m · Bathtub · Shower cubicle' },
      lobby:   { W: 1.68, D: 3.20, duplex: true, cap: 'The arrival foyer and staircase, leading up to a family lounge and a 17′ × 10′ home theatre.', meta: 'Lobby 1.68 × 3.20 m · Family 3.35 × 4.45 m · Home theatre 5.23 × 3.05 m' } } }
];
/* the 3D plan stop: the whole flat, cut away at 1.45 m, built to the brochure unit plan */
UNITS.forEach(u => { u.rooms.plan = { cap: (u.name.includes('Duplex') ? 'Both floors of the ' + u.name + ' as cut-away models built to the brochure plans: the lower floor on the left, the upper floor on the right, with the double-height living open between them.' : 'The whole ' + u.name + ' as a cut-away model, built to the brochure unit plan: every wall, door, window and fitting where the plan draws it.'),
  meta: u.planTitle.replace(/^Tower [AB] · /, '') + ' · Drag to turn · Scroll or pinch to zoom' }; });


const FLOORPLATES = [{ img: 'plan27', title: 'Tower A · Typical floor plan' }, { img: 'plan40', title: 'Tower B · Typical floor plan' }];
