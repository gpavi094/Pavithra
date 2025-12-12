import { AtomType, MoleculeLevel } from './types';

// Updated H color to be distinct (Teal/Cyanish)
export const ATOM_COLORS = {
  [AtomType.H]: 'bg-cyan-100 border-cyan-300 text-cyan-900 shadow-cyan-500/20', 
  [AtomType.C]: 'bg-gray-800 border-gray-600 text-white shadow-gray-900/40',
  [AtomType.N]: 'bg-blue-500 border-blue-700 text-white shadow-blue-500/40',
  [AtomType.O]: 'bg-red-500 border-red-700 text-white shadow-red-500/40',
};

export const ATOM_RADIUS = 30;

// Scoring Constants
export const MAX_LEVEL_TIME = 120; // Seconds before score is 0 (soft limit)
export const BASE_SCORE_PER_LEVEL = 1000;
export const SCORE_DECAY_PER_SEC = 5;

// Expanded Pool for Random Generation
export const MOLECULE_POOL: MoleculeLevel[] = [
  // Easy (2-3 atoms)
  {
    id: 1,
    name: "Hydrogen Gas",
    formula: "H₂",
    description: "The lightest element.",
    requiredAtoms: { [AtomType.H]: 2 },
    hint: "Two Hydrogens just need to hold hands.",
    difficulty: 1
  },
  {
    id: 2,
    name: "Oxygen Gas",
    formula: "O₂",
    description: "The air we breathe.",
    requiredAtoms: { [AtomType.O]: 2 },
    hint: "Oxygen needs 2 bonds. Try a double bond!",
    difficulty: 1
  },
  {
    id: 3,
    name: "Water",
    formula: "H₂O",
    description: "Essential for all known forms of life.",
    requiredAtoms: { [AtomType.H]: 2, [AtomType.O]: 1 },
    hint: "Oxygen needs 2 bonds. Hydrogen needs 1.",
    difficulty: 1
  },
  
  // Medium (3-4 atoms)
  {
    id: 4,
    name: "Carbon Dioxide",
    formula: "CO₂",
    description: "What we exhale.",
    requiredAtoms: { [AtomType.C]: 1, [AtomType.O]: 2 },
    hint: "Carbon needs 4 bonds total. Try double bonds on both sides!",
    difficulty: 2
  },
  {
    id: 5,
    name: "Formaldehyde",
    formula: "CH₂O",
    description: "Used in building materials.",
    requiredAtoms: { [AtomType.C]: 1, [AtomType.H]: 2, [AtomType.O]: 1 },
    hint: "Carbon is the center. It needs a double bond to Oxygen.",
    difficulty: 2
  },
  {
    id: 6,
    name: "Ammonia",
    formula: "NH₃",
    description: "Common in cleaners.",
    requiredAtoms: { [AtomType.N]: 1, [AtomType.H]: 3 },
    hint: "Nitrogen needs 3 bonds.",
    difficulty: 2
  },

  // Hard (5+ atoms or complex bonds)
  {
    id: 7,
    name: "Methane",
    formula: "CH₄",
    description: "Natural gas.",
    requiredAtoms: { [AtomType.C]: 1, [AtomType.H]: 4 },
    hint: "Carbon connected to 4 distinct Hydrogens.",
    difficulty: 3
  },
  {
    id: 8,
    name: "Hydrogen Cyanide",
    formula: "HCN",
    description: "A very toxic gas.",
    requiredAtoms: { [AtomType.H]: 1, [AtomType.C]: 1, [AtomType.N]: 1 },
    hint: "Carbon needs 4 bonds. Try a triple bond with Nitrogen!",
    difficulty: 3
  },
  {
    id: 9,
    name: "Ethylene",
    formula: "C₂H₄",
    description: "A plant hormone that ripens fruit.",
    requiredAtoms: { [AtomType.C]: 2, [AtomType.H]: 4 },
    hint: "Connect Carbons with a double bond, then add Hydrogens.",
    difficulty: 3
  },
  {
    id: 10,
    name: "Hydrazine",
    formula: "N₂H₄",
    description: "Rocket fuel component.",
    requiredAtoms: { [AtomType.N]: 2, [AtomType.H]: 4 },
    hint: "Connect the two Nitrogens, then share the Hydrogens.",
    difficulty: 3
  }
];