import React, { useCallback, useRef } from 'react';
import { AtomData, AtomType } from '../types';
import { ATOM_COLORS, ATOM_RADIUS } from '../constants';

interface AtomNodeProps {
  atom: AtomData;
  isSelected: boolean;
  onMouseDown: (id: string, e: React.MouseEvent) => void;
}

export const AtomNode: React.FC<AtomNodeProps> = ({ atom, isSelected, onMouseDown }) => {
  
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent canvas drag
    onMouseDown(atom.id, e);
  }, [atom.id, onMouseDown]);

  return (
    <div
      className={`absolute flex items-center justify-center rounded-full shadow-lg cursor-grab active:cursor-grabbing select-none transition-transform duration-75 ${
        ATOM_COLORS[atom.type]
      } ${isSelected ? 'ring-4 ring-yellow-400 scale-110 z-20' : 'ring-1 ring-black/20 z-10'}`}
      style={{
        width: ATOM_RADIUS * 2,
        height: ATOM_RADIUS * 2,
        left: atom.x - ATOM_RADIUS,
        top: atom.y - ATOM_RADIUS,
        boxShadow: isSelected ? '0 0 15px rgba(250, 204, 21, 0.6)' : '0 4px 6px -1px rgba(0, 0, 0, 0.3)',
      }}
      onMouseDown={handleMouseDown}
      onTouchStart={(e) => {
          // Rudimentary touch support mapping to mouse events for simplicity in this demo
          const touch = e.touches[0];
          const mouseEvent = new MouseEvent('mousedown', {
              bubbles: true,
              cancelable: true,
              clientX: touch.clientX,
              clientY: touch.clientY
          });
          // We call the handler directly because dispatching might be flaky with mixed events
          // In a prod app, we'd have dedicated touch handlers
          onMouseDown(atom.id, mouseEvent as any);
      }}
    >
      <span className="text-xl font-bold font-mono">{atom.type}</span>
    </div>
  );
};