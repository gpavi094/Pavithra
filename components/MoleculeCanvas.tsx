import React, { useRef, useEffect, useState } from 'react';
import { AtomData, BondData, AtomType } from '../types';
import { AtomNode } from './AtomNode';
import { ATOM_RADIUS } from '../constants';

interface MoleculeCanvasProps {
  atoms: AtomData[];
  bonds: BondData[];
  onAtomMove: (id: string, x: number, y: number) => void;
  onAtomClick: (id: string) => void;
  selectedAtomId: string | null;
  onDragStart: () => void;
  onDragEnd: () => void;
}

export const MoleculeCanvas: React.FC<MoleculeCanvasProps> = ({
  atoms,
  bonds,
  onAtomMove,
  onAtomClick,
  selectedAtomId,
  onDragStart,
  onDragEnd,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingAtomId, setDraggingAtomId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const handleMouseDownAtom = (id: string, e: React.MouseEvent) => {
    // Notify parent that an interaction started (for history snapshot)
    onDragStart();
    
    // Calculate offset from the atom's center
    const atom = atoms.find((a) => a.id === id);
    if (!atom || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    setDragOffset({
      x: mouseX - atom.x,
      y: mouseY - atom.y,
    });
    setDraggingAtomId(id);
    onAtomClick(id); // Select it immediately
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingAtomId || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - dragOffset.x;
    const y = e.clientY - rect.top - dragOffset.y;

    // Boundary checks (roughly)
    const padding = ATOM_RADIUS;
    const boundedX = Math.max(padding, Math.min(rect.width - padding, x));
    const boundedY = Math.max(padding, Math.min(rect.height - padding, y));

    onAtomMove(draggingAtomId, boundedX, boundedY);
  };

  const handleMouseUp = () => {
    if (draggingAtomId) {
      setDraggingAtomId(null);
      onDragEnd();
    }
  };

  // Global mouse up to catch drops outside the atom
  useEffect(() => {
    const handleGlobalMouseUp = () => {
        if (draggingAtomId) {
            setDraggingAtomId(null);
            onDragEnd(); // Ensure history is committed even if dropped outside
        }
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, [draggingAtomId, onDragEnd]);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 bg-slate-900 overflow-hidden border border-slate-700 rounded-xl shadow-inner m-4 cursor-crosshair"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      // Mobile touch handlers for canvas-wide moves would go here, 
      // but standard event bubbling from atoms often suffices for a simple prototype.
    >
        {/* Grid Background */}
        <div className="absolute inset-0 opacity-20 pointer-events-none" 
             style={{ 
                 backgroundImage: 'radial-gradient(#64748b 1px, transparent 1px)', 
                 backgroundSize: '20px 20px' 
             }}>
        </div>

      {/* SVG Layer for Bonds */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
        {bonds.map((bond) => {
          const start = atoms.find((a) => a.id === bond.sourceId);
          const end = atoms.find((a) => a.id === bond.targetId);
          if (!start || !end) return null;

          // Calculate center points
          const sx = start.x;
          const sy = start.y;
          const ex = end.x;
          const ey = end.y;

          // For double/triple bonds, we draw multiple lines with offsets
          const angle = Math.atan2(ey - sy, ex - sx);
          const offset = 4;
          
          return (
            <g key={bond.id}>
              {/* Main Bond Line (or middle for single/triple) */}
              {(bond.order === 1 || bond.order === 3) && (
                <line
                  x1={sx} y1={sy} x2={ex} y2={ey}
                  stroke="#94a3b8"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              )}
              {/* Double Bond Lines */}
              {bond.order === 2 && (
                <>
                   <line
                    x1={sx + offset * Math.sin(angle)} y1={sy - offset * Math.cos(angle)}
                    x2={ex + offset * Math.sin(angle)} y2={ey - offset * Math.cos(angle)}
                    stroke="#94a3b8" strokeWidth="3" strokeLinecap="round"
                  />
                  <line
                    x1={sx - offset * Math.sin(angle)} y1={sy + offset * Math.cos(angle)}
                    x2={ex - offset * Math.sin(angle)} y2={ey + offset * Math.cos(angle)}
                    stroke="#94a3b8" strokeWidth="3" strokeLinecap="round"
                  />
                </>
              )}
               {/* Triple Bond Lines (Add side lines to the middle one) */}
               {bond.order === 3 && (
                <>
                   <line
                    x1={sx + offset * 1.5 * Math.sin(angle)} y1={sy - offset * 1.5 * Math.cos(angle)}
                    x2={ex + offset * 1.5 * Math.sin(angle)} y2={ey - offset * 1.5 * Math.cos(angle)}
                    stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"
                  />
                  <line
                    x1={sx - offset * 1.5 * Math.sin(angle)} y1={sy + offset * 1.5 * Math.cos(angle)}
                    x2={ex - offset * 1.5 * Math.sin(angle)} y2={ey + offset * 1.5 * Math.cos(angle)}
                    stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Atoms Layer */}
      {atoms.map((atom) => (
        <AtomNode
          key={atom.id}
          atom={atom}
          isSelected={selectedAtomId === atom.id}
          onMouseDown={handleMouseDownAtom}
        />
      ))}
    </div>
  );
};