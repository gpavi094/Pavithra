export enum AtomType {
  H = 'H',
  C = 'C',
  N = 'N',
  O = 'O',
}

export interface AtomData {
  id: string;
  type: AtomType;
  x: number;
  y: number;
}

export interface BondData {
  id: string;
  sourceId: string;
  targetId: string;
  order: number; // 1 = single, 2 = double, 3 = triple
}

export interface MoleculeLevel {
  id: number; // ID in the pool
  name: string;
  formula: string;
  description: string;
  requiredAtoms: { [key in AtomType]?: number };
  hint: string;
  difficulty: 1 | 2 | 3; // 1 = Easy, 2 = Medium, 3 = Hard
}

export type AtomColorMap = {
  [key in AtomType]: string;
};

export interface SessionRecord {
  level: MoleculeLevel;
  atoms: AtomData[];
  bonds: BondData[];
  time: number;
  score: number;
  stars: number;
}

export const VALENCE_ELECTRONS: { [key in AtomType]: number } = {
  [AtomType.H]: 1,
  [AtomType.O]: 2,
  [AtomType.N]: 3,
  [AtomType.C]: 4,
};