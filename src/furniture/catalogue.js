// The furniture shop's catalogue: ten flat-pack pieces, each described part by part in millimetres (x across, y up from
// the floor, z towards the viewer, centred on the piece), with the steps that assemble it. The same data builds the 3D
// model, the parts list, the step-by-step animation and the AR model at its real size. Sample data: names and prices
// are placeholders.

/** Wood finishes a shopper can choose; parts with mat 'wood' take the chosen colour. */
export const FINISHES = Object.freeze([
  { id: 'oak', n: 'Natural oak', c: '#c9a477' },
  { id: 'walnut', n: 'Walnut', c: '#6e4b33' },
  { id: 'white', n: 'Matt white', c: '#ece8e0' },
]);

/** Other materials (fixed colours). */
export const MATERIALS = Object.freeze({
  board: '#d8ccb6', // back panels and drawer bottoms (hardboard)
  metal: '#2f3133',
  steel: '#a3aab0',
  brass: '#b8924a',
});

/** Fittings used in the steps. */
export const FITTINGS = Object.freeze({
  bolt: 'Allen bolt',
  cam: 'Cam lock',
  dowel: 'Wooden dowel',
  screw: 'Wood screw',
  pin: 'Shelf pin',
  nail: 'Panel nail',
  hinge: 'Hinge',
  runner: 'Drawer runner',
  bracket: 'Wall bracket',
  glide: 'Floor glide',
});

const box = (id, name, size, at, mat = 'wood') => ({ id, name, shape: 'box', size, at, mat });
const rod = (id, name, r, len, at, axis, mat) => ({ id, name, shape: 'cyl', r, len, at, axis, mat });
/** Four legs at the corners of a w x d rectangle (centres), each s x h x s, standing at y0. */
const legs = (prefix, name, w, d, s, h, y0 = 0, mat = 'wood') =>
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([sx, sz], i) =>
    box(prefix + (i + 1), name + ' ' + (i + 1), [s, h, s], [(sx * w) / 2, y0 + h / 2, (sz * d) / 2], mat),
  );
const ids = (parts) => parts.map((p) => p.id);

/* ------------------------------------------------------------------ 1. side table */
const sideLegs = legs('leg', 'Leg', 380, 380, 35, 473);
const sideTable = {
  id: 'f01',
  name: 'Lund Side Table',
  category: 'Tables',
  price: 3490,
  dims: [450, 491, 450],
  blurb: 'A compact side table with a lower shelf. Solid legs, rounded-edge top.',
  time: 15,
  people: 1,
  tools: ['Allen key (included)'],
  parts: [
    ...sideLegs,
    box('shelf', 'Lower shelf', [380, 15, 380], [0, 150, 0]),
    box('top', 'Table top', [450, 18, 450], [0, 482, 0]),
  ],
  steps: [
    {
      title: 'Fix two legs to the shelf',
      text: 'Push a dowel into each hole on one edge of the shelf, then press two legs onto them and tighten the bolts.',
      parts: ['leg1', 'leg2', 'shelf'],
      fix: [
        { kind: 'dowel', n: 4 },
        { kind: 'bolt', n: 2 },
      ],
      from: [0, 0, -1],
    },
    {
      title: 'Add the other two legs',
      text: 'Fit the remaining legs on the opposite edge in the same way. Stand the frame upright on a flat floor.',
      parts: ['leg3', 'leg4'],
      fix: [
        { kind: 'dowel', n: 4 },
        { kind: 'bolt', n: 2 },
      ],
      from: [0, 0, 1],
    },
    {
      title: 'Put the top on',
      text: 'Lower the top onto the legs, line up the holes and fix it with the four bolts from below.',
      parts: ['top'],
      fix: [{ kind: 'bolt', n: 4 }],
      from: [0, 1, 0],
    },
  ],
};

/* ------------------------------------------------------------------ 2. bookshelf */
const shelves = [460, 860, 1260].map((y, i) => box('shelf' + (i + 1), 'Shelf ' + (i + 1), [764, 18, 282], [0, y, 6]));
const bookshelf = {
  id: 'f02',
  name: 'Oslo Bookshelf',
  category: 'Storage',
  price: 7990,
  dims: [800, 1800, 300],
  blurb: 'Five open shelves, 1.8 m tall, with a recessed plinth. Comes with a wall bracket.',
  time: 45,
  people: 2,
  tools: ['Allen key (included)', 'Phillips screwdriver', 'Hammer'],
  parts: [
    box('sideL', 'Left side', [18, 1800, 300], [-391, 900, 0]),
    box('sideR', 'Right side', [18, 1800, 300], [391, 900, 0]),
    box('bottom', 'Bottom shelf', [764, 18, 282], [0, 69, 6]),
    box('plinth', 'Plinth', [764, 60, 18], [0, 30, 120]),
    ...shelves,
    box('top', 'Top', [764, 18, 282], [0, 1771, 6]),
    box('back', 'Back panel', [796, 1760, 3], [0, 900, -148], 'board'),
  ],
  steps: [
    {
      title: 'Bottom and plinth to the left side',
      text: 'Lay the left side flat, inside facing up. Turn the cam locks in the bottom shelf and the plinth into the side until they click.',
      parts: ['sideL', 'bottom', 'plinth'],
      fix: [
        { kind: 'cam', n: 4 },
        { kind: 'dowel', n: 4 },
      ],
      from: [-1, 0, 0],
    },
    {
      title: 'Add the right side',
      text: 'Fit the right side onto the dowels and tighten its cam locks. Ask someone to hold the sides upright.',
      parts: ['sideR'],
      fix: [
        { kind: 'cam', n: 2 },
        { kind: 'dowel', n: 2 },
      ],
      from: [1, 0, 0],
    },
    {
      title: 'Slide in the shelves',
      text: 'Push four shelf pins into the side holes at the heights you want, then rest each shelf on its pins.',
      parts: ids(shelves),
      fix: [{ kind: 'pin', n: 12 }],
      from: [0, 0, 1],
    },
    {
      title: 'Fix the top',
      text: 'Fit the top between the sides and lock it with four cam locks.',
      parts: ['top'],
      fix: [
        { kind: 'cam', n: 4 },
        { kind: 'dowel', n: 4 },
      ],
      from: [0, 1, 0],
    },
    {
      title: 'Nail on the back panel',
      text: 'Lay the shelf face down. Place the back panel in its groove and nail it to every shelf, 10 cm apart. It keeps the shelf square.',
      parts: ['back'],
      fix: [{ kind: 'nail', n: 24 }],
      from: [0, 0, -1],
    },
    {
      title: 'Fix it to the wall',
      text: 'Stand the shelf against the wall and fix the bracket under the top to the wall with a plug and screw suited to your wall. Tall furniture can tip over if it is not fixed.',
      parts: [],
      fix: [
        { kind: 'bracket', n: 1 },
        { kind: 'screw', n: 2 },
      ],
    },
  ],
};

/* ------------------------------------------------------------------ 3. coffee table */
const coffeeLegs = legs('leg', 'Leg', 1000, 500, 50, 395);
const coffeeTable = {
  id: 'f03',
  name: 'Halden Coffee Table',
  category: 'Tables',
  price: 8490,
  dims: [1100, 420, 600],
  blurb: 'A long, low table with a full-size shelf for books and baskets.',
  time: 30,
  people: 1,
  tools: ['Allen key (included)'],
  parts: [
    ...coffeeLegs,
    box('endL', 'Short rail (left)', [20, 80, 450], [-500, 345, 0]),
    box('endR', 'Short rail (right)', [20, 80, 450], [500, 345, 0]),
    box('sideF', 'Long rail (front)', [950, 80, 20], [0, 345, 250]),
    box('sideB', 'Long rail (back)', [950, 80, 20], [0, 345, -250]),
    box('shelf', 'Shelf', [950, 15, 450], [0, 120, 0]),
    box('top', 'Table top', [1100, 25, 600], [0, 407, 0]),
  ],
  steps: [
    {
      title: 'Build the two end frames',
      text: 'Join two legs with a short rail at each end. Push in the dowels first, then tighten the bolts.',
      parts: ['leg1', 'leg3', 'endL', 'leg2', 'leg4', 'endR'],
      fix: [
        { kind: 'dowel', n: 8 },
        { kind: 'bolt', n: 4 },
      ],
      from: [0, 1, 0],
    },
    {
      title: 'Join the frames with the long rails',
      text: 'Stand the end frames up and connect them with the front and back rails.',
      parts: ['sideF', 'sideB'],
      fix: [
        { kind: 'dowel', n: 8 },
        { kind: 'bolt', n: 4 },
      ],
      from: [0, 0, 1],
    },
    {
      title: 'Fit the shelf',
      text: 'Rest the shelf on its supports between the legs and screw it in from below.',
      parts: ['shelf'],
      fix: [{ kind: 'screw', n: 8 }],
      from: [0, -1, 0],
    },
    {
      title: 'Fix the top',
      text: 'Lay the top on the rails, centre it and screw it on through the rail brackets.',
      parts: ['top'],
      fix: [{ kind: 'screw', n: 8 }],
      from: [0, 1, 0],
    },
  ],
};

/* ------------------------------------------------------------------ 4. dining chair */
const chair = {
  id: 'f04',
  name: 'Ruta Dining Chair',
  category: 'Seating',
  price: 4290,
  dims: [440, 880, 440],
  blurb: 'A solid wood dining chair with a curved two-rail back. Stackable in pairs.',
  time: 20,
  people: 1,
  tools: ['Allen key (included)'],
  parts: [
    box('legBL', 'Back leg (left)', [35, 880, 35], [-190, 440, -190]),
    box('legBR', 'Back leg (right)', [35, 880, 35], [190, 440, -190]),
    box('railTop', 'Top back rail', [345, 80, 22], [0, 820, -190]),
    box('railMid', 'Middle back rail', [345, 50, 22], [0, 650, -190]),
    box('legFL', 'Front leg (left)', [35, 440, 35], [-190, 220, 190]),
    box('legFR', 'Front leg (right)', [35, 440, 35], [190, 220, 190]),
    box('strF', 'Front stretcher', [345, 30, 20], [0, 150, 190]),
    box('strL', 'Side stretcher (left)', [20, 30, 345], [-190, 150, 0]),
    box('strR', 'Side stretcher (right)', [20, 30, 345], [190, 150, 0]),
    box('seat', 'Seat', [440, 30, 440], [0, 455, 0]),
  ],
  steps: [
    {
      title: 'Build the back frame',
      text: 'Join the two back legs with the top and middle back rails. The curved side of the rails faces forward.',
      parts: ['legBL', 'legBR', 'railTop', 'railMid'],
      fix: [
        { kind: 'dowel', n: 4 },
        { kind: 'bolt', n: 4 },
      ],
      from: [0, 0, -1],
    },
    {
      title: 'Build the front frame',
      text: 'Join the two front legs with the front stretcher.',
      parts: ['legFL', 'legFR', 'strF'],
      fix: [
        { kind: 'dowel', n: 2 },
        { kind: 'bolt', n: 2 },
      ],
      from: [0, 0, 1],
    },
    {
      title: 'Connect the frames',
      text: 'Fit the side stretchers between the front and back frames. Tighten all bolts only when the chair stands level.',
      parts: ['strL', 'strR'],
      fix: [
        { kind: 'dowel', n: 4 },
        { kind: 'bolt', n: 4 },
      ],
      from: [0, -1, 0],
    },
    {
      title: 'Screw on the seat',
      text: 'Place the seat on the frame and screw it on from below through the corner blocks.',
      parts: ['seat'],
      fix: [{ kind: 'screw', n: 4 }],
      from: [0, 1, 0],
    },
  ],
};

/* ------------------------------------------------------------------ 5. bedside cabinet */
const cabLegs = legs('leg', 'Leg', 400, 340, 30, 50, 0, 'metal');
const bedside = {
  id: 'f05',
  name: 'Mira Bedside Cabinet',
  category: 'Bedroom',
  price: 5990,
  dims: [450, 568, 412], // the handle stands 12 mm proud
  blurb: 'A drawer for small things and an open shelf for books, on slim metal legs.',
  time: 35,
  people: 1,
  tools: ['Allen key (included)', 'Phillips screwdriver'],
  parts: [
    ...cabLegs,
    box('bottom', 'Bottom', [414, 18, 382], [0, 59, 9]),
    box('sideL', 'Left side', [18, 500, 400], [-216, 300, 0]),
    box('sideR', 'Right side', [18, 500, 400], [216, 300, 0]),
    box('shelf', 'Shelf', [414, 18, 382], [0, 250, 9]),
    box('top', 'Top', [450, 18, 400], [0, 559, 0]),
    box('back', 'Back panel', [432, 500, 3], [0, 300, -198], 'board'),
    box('dSideL', 'Drawer side (left)', [12, 120, 340], [-190, 455, 15]),
    box('dSideR', 'Drawer side (right)', [12, 120, 340], [190, 455, 15]),
    box('dBack', 'Drawer back', [368, 120, 12], [0, 455, -149]),
    box('dBottom', 'Drawer bottom', [368, 4, 334], [0, 397, 18], 'board'),
    box('dFront', 'Drawer front', [410, 150, 18], [0, 462, 191]),
    rod('handle', 'Handle', 6, 120, [0, 462, 206], 'x', 'brass'),
  ],
  steps: [
    {
      title: 'Screw the legs to the bottom',
      text: 'Turn the bottom panel upside down and screw a leg into each corner plate.',
      parts: [...ids(cabLegs), 'bottom'],
      fix: [{ kind: 'screw', n: 16 }],
      from: [0, -1, 0],
    },
    {
      title: 'Fit the sides',
      text: 'Stand the bottom on its legs and lock the two sides onto it with cam locks.',
      parts: ['sideL', 'sideR'],
      fix: [
        { kind: 'cam', n: 4 },
        { kind: 'dowel', n: 4 },
      ],
      from: [1, 0, 0],
    },
    {
      title: 'Add the shelf and the top',
      text: 'Fit the fixed shelf, then the top, each with two cam locks per side.',
      parts: ['shelf', 'top'],
      fix: [
        { kind: 'cam', n: 8 },
        { kind: 'dowel', n: 8 },
      ],
      from: [0, 1, 0],
    },
    {
      title: 'Nail on the back panel',
      text: 'Place the cabinet face down and nail the back panel on all round.',
      parts: ['back'],
      fix: [{ kind: 'nail', n: 14 }],
      from: [0, 0, -1],
    },
    {
      title: 'Build the drawer box',
      text: 'Screw the drawer sides to the drawer back, then slide the bottom into the grooves. Screw the runners to the drawer sides.',
      parts: ['dSideL', 'dSideR', 'dBack', 'dBottom'],
      fix: [
        { kind: 'screw', n: 4 },
        { kind: 'runner', n: 2 },
      ],
      from: [0, 0, 1],
    },
    {
      title: 'Fit the front and slide it in',
      text: 'Screw the front and the handle to the drawer box, then slide the drawer onto its runners until it clicks.',
      parts: ['dFront', 'handle'],
      fix: [{ kind: 'screw', n: 6 }],
      from: [0, 0, 1],
    },
  ],
};

/* ------------------------------------------------------------------ 6. study desk */
const desk = {
  id: 'f06',
  name: 'Arlo Study Desk',
  category: 'Tables',
  price: 9990,
  dims: [1200, 750, 600],
  blurb: 'A 1.2 m desk with panel legs, a modesty panel and a metal tray that keeps cables off the floor.',
  time: 40,
  people: 2,
  tools: ['Allen key (included)', 'Phillips screwdriver'],
  parts: [
    box('sideL', 'Left panel leg', [18, 725, 560], [-580, 362.5, 0]),
    box('sideR', 'Right panel leg', [18, 725, 560], [580, 362.5, 0]),
    box('modesty', 'Modesty panel', [1142, 350, 15], [0, 530, -250]),
    box('top', 'Desk top', [1200, 25, 600], [0, 737, 0]),
    box('tray', 'Cable tray', [600, 60, 110], [0, 680, -180], 'metal'),
  ],
  steps: [
    {
      title: 'Join the legs with the modesty panel',
      text: 'Fit the modesty panel between the two panel legs and tighten the cam locks.',
      parts: ['sideL', 'sideR', 'modesty'],
      fix: [
        { kind: 'cam', n: 4 },
        { kind: 'dowel', n: 4 },
      ],
      from: [0, 0, -1],
    },
    {
      title: 'Put the top on',
      text: 'With a second person, lower the top onto the legs and lock it with cam locks.',
      parts: ['top'],
      fix: [
        { kind: 'cam', n: 4 },
        { kind: 'dowel', n: 4 },
      ],
      from: [0, 1, 0],
    },
    {
      title: 'Hang the cable tray',
      text: 'Screw the cable tray under the back of the top. Put the power strip in it.',
      parts: ['tray'],
      fix: [{ kind: 'screw', n: 4 }],
      from: [0, -1, 0],
    },
  ],
};

/* ------------------------------------------------------------------ 7. bar stool */
const stoolLegs = legs('leg', 'Leg', 300, 300, 30, 730);
const stool = {
  id: 'f07',
  name: 'Bento Bar Stool',
  category: 'Seating',
  price: 2990,
  dims: [380, 760, 380],
  blurb: 'A counter-height stool with a round seat and a footrest on all four sides.',
  time: 15,
  people: 1,
  tools: ['Allen key (included)'],
  parts: [
    ...stoolLegs,
    box('railF', 'Footrest (front)', [270, 25, 25], [0, 260, 150]),
    box('railB', 'Footrest (back)', [270, 25, 25], [0, 260, -150]),
    box('railL', 'Footrest (left)', [25, 25, 270], [-150, 260, 0]),
    box('railR', 'Footrest (right)', [25, 25, 270], [150, 260, 0]),
    rod('seat', 'Seat', 190, 30, [0, 745, 0], 'y', 'wood'),
  ],
  steps: [
    {
      title: 'Build the front and back frames',
      text: 'Join two legs with a footrest rail, twice. Dowels first, then bolts.',
      parts: ['leg3', 'leg4', 'railF', 'leg1', 'leg2', 'railB'],
      fix: [
        { kind: 'dowel', n: 4 },
        { kind: 'bolt', n: 4 },
      ],
      from: [0, 1, 0],
    },
    {
      title: 'Join them with the side rails',
      text: 'Connect the two frames with the left and right footrest rails.',
      parts: ['railL', 'railR'],
      fix: [
        { kind: 'dowel', n: 4 },
        { kind: 'bolt', n: 4 },
      ],
      from: [1, 0, 0],
    },
    {
      title: 'Screw on the seat',
      text: 'Turn the seat upside down, stand the frame on it, centre it and screw through the leg plates.',
      parts: ['seat'],
      fix: [{ kind: 'screw', n: 4 }],
      from: [0, 1, 0],
    },
  ],
};

/* ------------------------------------------------------------------ 8. TV unit */
const tvLegs = legs('leg', 'Leg', 1520, 320, 40, 100, 0, 'metal');
const tvUnit = {
  id: 'f08',
  name: 'Tero TV Unit',
  category: 'Storage',
  price: 12490,
  dims: [1600, 500, 418], // the doors sit on the front
  blurb: 'A 1.6 m TV unit: an open bay for a set-top box and a closed bay with two doors.',
  time: 60,
  people: 2,
  tools: ['Allen key (included)', 'Phillips screwdriver', 'Hammer'],
  parts: [
    ...tvLegs,
    box('bottom', 'Bottom', [1564, 18, 382], [0, 109, 9]),
    box('sideL', 'Left side', [18, 400, 400], [-791, 300, 0]),
    box('sideR', 'Right side', [18, 400, 400], [791, 300, 0]),
    box('divider', 'Divider', [18, 364, 382], [0, 300, 9]),
    box('top', 'Top', [1600, 18, 400], [0, 491, 0]),
    box('back', 'Back panel', [1582, 382, 3], [0, 300, -198], 'board'),
    box('doorL', 'Door (left)', [388, 360, 18], [198, 300, 209]),
    box('doorR', 'Door (right)', [388, 360, 18], [590, 300, 209]),
  ],
  steps: [
    {
      title: 'Screw the legs to the bottom',
      text: 'Lay the bottom upside down on a blanket and screw on the four legs.',
      parts: [...ids(tvLegs), 'bottom'],
      fix: [{ kind: 'screw', n: 16 }],
      from: [0, -1, 0],
    },
    {
      title: 'Fit the sides and the divider',
      text: 'Stand the bottom on its legs. Lock the two sides and the centre divider onto it.',
      parts: ['sideL', 'sideR', 'divider'],
      fix: [
        { kind: 'cam', n: 6 },
        { kind: 'dowel', n: 6 },
      ],
      from: [0, 1, 0],
    },
    {
      title: 'Put the top on',
      text: 'Lower the top onto the sides and divider and lock it with cam locks.',
      parts: ['top'],
      fix: [
        { kind: 'cam', n: 6 },
        { kind: 'dowel', n: 6 },
      ],
      from: [0, 1, 0],
    },
    {
      title: 'Nail on the back panel',
      text: 'Turn the unit face down and nail on the back panel, leaving the cable cut-out at the bottom left.',
      parts: ['back'],
      fix: [{ kind: 'nail', n: 22 }],
      from: [0, 0, -1],
    },
    {
      title: 'Hang the doors',
      text: 'Clip the hinges onto their plates and adjust the screws until the gap between the doors is even.',
      parts: ['doorL', 'doorR'],
      fix: [{ kind: 'hinge', n: 4 }],
      from: [0, 0, 1],
    },
  ],
};

/* ------------------------------------------------------------------ 9. shoe rack */
const rackShelves = [110, 310, 510, 710].map((y, i) =>
  box('shelf' + (i + 1), 'Shelf ' + (i + 1), [764, 15, 300], [0, y, 0]),
);
const shoeRack = {
  id: 'f09',
  name: 'Step Shoe Rack',
  category: 'Storage',
  price: 3290,
  dims: [800, 918, 320],
  blurb: 'Four open shelves for up to 16 pairs, with a top for keys and bags.',
  time: 20,
  people: 1,
  tools: ['Allen key (included)'],
  parts: [
    box('sideL', 'Left side', [18, 900, 320], [-391, 450, 0]),
    ...rackShelves,
    box('sideR', 'Right side', [18, 900, 320], [391, 450, 0]),
    box('top', 'Top', [800, 18, 320], [0, 909, 0]),
  ],
  steps: [
    {
      title: 'Shelves to the left side',
      text: 'Lay the left side flat and fit the four shelves onto it with dowels and cam locks.',
      parts: ['sideL', ...ids(rackShelves)],
      fix: [
        { kind: 'cam', n: 4 },
        { kind: 'dowel', n: 8 },
      ],
      from: [-1, 0, 0],
    },
    {
      title: 'Close with the right side',
      text: 'Press the right side onto the shelves and lock its cam locks.',
      parts: ['sideR'],
      fix: [
        { kind: 'cam', n: 4 },
        { kind: 'dowel', n: 8 },
      ],
      from: [1, 0, 0],
    },
    {
      title: 'Fix the top',
      text: 'Screw the top on from inside, through the top shelf corners. Fit the floor glides.',
      parts: ['top'],
      fix: [
        { kind: 'screw', n: 4 },
        { kind: 'glide', n: 4 },
      ],
      from: [0, 1, 0],
    },
  ],
};

/* ------------------------------------------------------------------ 10. single bed */
const slats = Array.from({ length: 8 }, (_, i) =>
  box('slat' + (i + 1), 'Slat ' + (i + 1), [900, 15, 70], [0, 318, -875 + i * 250]),
);
const bed = {
  id: 'f10',
  name: 'Nidra Single Bed',
  category: 'Bedroom',
  price: 15990,
  dims: [950, 900, 2050],
  blurb: 'A single bed for a 90 x 200 cm mattress, with a panel headboard and a sprung slatted base.',
  time: 50,
  people: 2,
  tools: ['Allen key (included)', 'Phillips screwdriver'],
  parts: [
    box('head', 'Headboard', [950, 900, 25], [0, 450, -1012.5]),
    box('railL', 'Side rail (left)', [25, 200, 2000], [-462, 260, 0]),
    box('railR', 'Side rail (right)', [25, 200, 2000], [462, 260, 0]),
    box('foot', 'Footboard', [950, 400, 25], [0, 200, 1012.5]),
    box('beam', 'Centre beam', [50, 80, 2000], [0, 270, 0]),
    box('beamLeg1', 'Beam leg 1', [40, 230, 40], [0, 115, -500], 'metal'),
    box('beamLeg2', 'Beam leg 2', [40, 230, 40], [0, 115, 500], 'metal'),
    ...slats,
  ],
  steps: [
    {
      title: 'Side rails to the headboard',
      text: 'Stand the headboard against the wall. Bolt the two side rails into its metal brackets.',
      parts: ['head', 'railL', 'railR'],
      fix: [{ kind: 'bolt', n: 4 }],
      from: [0, 0, 1],
    },
    {
      title: 'Fix the footboard',
      text: 'Bolt the footboard to the other end of the rails. Check the frame is square before tightening.',
      parts: ['foot'],
      fix: [{ kind: 'bolt', n: 4 }],
      from: [0, 0, 1],
    },
    {
      title: 'Fit the centre beam and its legs',
      text: 'Hook the centre beam into the headboard and footboard, then screw its two legs on and adjust them to touch the floor.',
      parts: ['beam', 'beamLeg1', 'beamLeg2'],
      fix: [{ kind: 'screw', n: 8 }],
      from: [0, 1, 0],
    },
    {
      title: 'Lay the slats',
      text: 'Click the eight slats into their holders on the rails and the beam, curved side up.',
      parts: ids(slats),
      fix: [],
      from: [0, 1, 0],
    },
  ],
};

export const PRODUCTS = Object.freeze([
  sideTable,
  bookshelf,
  coffeeTable,
  chair,
  bedside,
  desk,
  stool,
  tvUnit,
  shoeRack,
  bed,
]);
export const byId = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
export const CATEGORIES = ['All', ...new Set(PRODUCTS.map((p) => p.category))];

/** "450 x 491 x 450 cm"-style label in centimetres (W x H x D). */
export const dimsLabel = (p) => p.dims.map((v) => Math.round(v / 10)).join(' × ') + ' cm';
/** Fittings for the whole piece, summed over the steps. */
export function fittingsTotal(p) {
  const out = {};
  for (const s of p.steps) for (const f of s.fix) out[f.kind] = (out[f.kind] || 0) + f.n;
  return out;
}
/** Parts grouped by name without the trailing number ("Leg 1".."Leg 4" -> Leg x 4). */
export function partsList(p) {
  const out = new Map();
  for (const part of p.parts) {
    const n = part.name.replace(/\s+\d+$/, '');
    out.set(n, (out.get(n) || 0) + 1);
  }
  return [...out].map(([name, n]) => ({ name, n }));
}
export const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
