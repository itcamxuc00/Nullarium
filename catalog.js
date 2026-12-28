// Multi-discipline catalog for Nullarium Interactive 3D Science Lab.
// Adding any future Physics, Chemistry, Biology, or Game Theory lab only requires adding one entry to EXPERIMENTS.

export const DISCIPLINES = [
  {
    id: 'all',
    label: 'All Labs',
    shortLabel: 'All',
    accent: '#3ee4ff',
    desc: 'Every interactive 3D experiment and upcoming simulation.',
  },
  {
    id: 'biology',
    label: 'Biology & Evolution',
    shortLabel: 'Biology',
    accent: '#44dfa3',
    desc: 'Natural selection, spatial population dynamics, altruism, and ecological collapse.',
  },
  {
    id: 'gametheory',
    label: 'Game Theory & Society',
    shortLabel: 'Game Theory',
    accent: '#f7c948',
    desc: 'Free-riders, reputation, institutions, and emergent inequality from simple rules.',
  },
  {
    id: 'physics',
    label: 'Physics & Mechanics',
    shortLabel: 'Physics',
    accent: '#3ee4ff',
    desc: 'Coupled pendulums, n-body orbits, granular collisions, and wave interference.',
  },
  {
    id: 'chemistry',
    label: 'Chemistry & Reactions',
    shortLabel: 'Chemistry',
    accent: '#a78bfa',
    desc: 'Reaction–diffusion Turing patterns, chemical oscillators, and particle kinetics.',
  },
];

export const EXPERIMENTS = [
  {
    id: 'ep04',
    featured: true,
    status: 'live',
    disciplines: ['gametheory'],
    code: 'LAB 04 · GAME THEORY',
    title: 'The Fair Coin Experiment',
    summary:
      'Blue and Orange are just 81 cents apart. Who would you back? Follow 1,000 Lums through a million coin flips, then replay the same flips with a shared pot.',
    highlights: ['1,000 Lums', '$100 each', '1,000,000 flips'],
    cover: './ep04/cover.jpg',
    coverAlt: 'One Lum sits on a mountain of coins while another holds a single coin.',
    labUrl: './ep04/',
    videoUrl: 'https://youtu.be/1WLI8bfVn1M',
    videoLabel: 'Watch the video',
    tags: ['Yard-Sale Model', 'Wealth inequality'],
  },
  {
    id: 'ep03',
    status: 'live',
    disciplines: ['biology', 'gametheory'],
    code: 'LAB 03 · EPISODE 03',
    title: 'Reputation, Gossip & The Witch-Hunt Trap',
    summary:
      'Gossip saves 50/50 worlds with zero police — until a 3% chance of an honest mistake turns Watchful protectors into a self-destructing witch hunt. Test Image Scoring vs Stern Judging and all 4 safeguards live.',
    highlights: [
      '50/50 Clean Gossip',
      '0/50 at 3% Error',
      '4 Safeguard Fixes',
    ],
    cover: './ep03-cover.png',
    coverAlt: 'Episode 3: Watchful Lums shunning an innocent golden Lum wearing a red halo while a Greedy Lum smirks behind.',
    labUrl: './ep03/',
    videoUrl: 'https://youtu.be/3Vciev4uxpA',
    videoLabel: 'Watch Episode 3',
    tags: ['Indirect Reciprocity', '3% Error Cliff', 'Three.js 3D'],
  },
  {
    id: 'ep02',
    status: 'live',
    disciplines: ['biology', 'gametheory'],
    code: 'LAB 02 · EPISODE 02',
    title: 'Altruistic Punishment & Free-Riders',
    summary:
      '1,000 creatures across three factions: Enforcers, Bystanders, and Greedy. Peer punishment saves only 7/50 worlds — test Shared Council, Metanorms, and Law + 15% Mixing live.',
    cover: './ep02-cover.png',
    coverAlt: 'Episode 2: Blue Enforcer Lums on green grass vs lone fading Enforcer on dark barren tiles (759 -> 0).',
    labUrl: './ep02/',
    videoUrl: 'https://youtu.be/i2vlS3XkxGA',
    videoLabel: 'Watch Episode 2',
    tags: ['Free-Riders', 'Metanorms', 'Three.js 3D'],
  },
  {
    id: 'ep01',
    status: 'live',
    disciplines: ['biology', 'gametheory'],
    code: 'LAB 01 · EPISODE 01',
    title: 'The Tragedy of the Commons',
    summary:
      '1,000 creatures on a 16×16 board. Change one dispersal rule: 50/50 worlds survive when offspring stay near home, and 0/50 survive when they scatter.',
    cover: './og-cover.png',
    coverAlt: 'Episode 1: A lone red creature on the last patch of grass in a dying simulated world.',
    labUrl: './ep01/',
    videoUrl: 'https://youtu.be/_N5RfmfXams',
    videoLabel: 'Watch Episode 1',
    tags: ['Dispersal & Kinship', 'Agent-Based', 'Three.js 3D'],
  },
  {
    id: 'phys-sandbox',
    status: 'upcoming',
    disciplines: ['physics'],
    code: 'PHYSICS LAB · 01',
    title: 'Chaos, Collisions & Emergent Mechanics',
    summary:
      'Real-time 3D physics experiments built from first principles: coupled double pendulums, n-body orbital resonances, granular cascades, and wave interference.',
    artType: 'physics',
    tags: ['Classical Mechanics', 'Chaos', 'WebGL Physics'],
  },
  {
    id: 'chem-sandbox',
    status: 'upcoming',
    disciplines: ['chemistry'],
    code: 'CHEMISTRY LAB · 01',
    title: 'Reaction–Diffusion & Molecular Kinetics',
    summary:
      'Interactive chemical simulations: Gray–Scott Turing morphogenesis, oscillating reactions, Boltzmann collisions, and catalytic lattice networks.',
    artType: 'chemistry',
    tags: ['Kinetics', 'Turing Patterns', 'Thermodynamics'],
  },
];
