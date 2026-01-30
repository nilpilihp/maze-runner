
import React from 'react';
import { Point } from '../types';

interface MazeCellProps {
  x: number;
  y: number;
  isWall: boolean;
  isVisited: boolean;
  isPath: boolean;
  isDiscovered: boolean;
  isGoal: boolean;
  isStart: boolean;
  isEditMode: boolean;
  onClick: (p: Point) => void;
}

const MazeCell: React.FC<MazeCellProps> = ({ 
  x, y, isWall, isVisited, isPath, isDiscovered, isGoal, isStart, isEditMode, onClick 
}) => {
  const isBlock = x % 2 !== 0 && y % 2 !== 0;
  const isPillar = x % 2 === 0 && y % 2 === 0;
  const isEdge = (x % 2 === 0 && y % 2 !== 0) || (x % 2 !== 0 && y % 2 === 0);
  
  const isVisible = isDiscovered || isEditMode;

  let bgColor = "transparent";
  let opacity = isVisible ? "opacity-100" : "opacity-0";
  let transitionClass = "transition-all duration-300";

  if (isEditMode) {
    if (isEdge) {
      bgColor = "hover:bg-black/[0.04]";
    } else if (isBlock) {
      bgColor = "hover:bg-black/[0.02]";
    }
  }

  // Visualization of the track
  if (!isEditMode && isBlock) {
    if (isPath) bgColor = "bg-amber-400/10";
    else if (isVisited) bgColor = "bg-slate-50/30";
  }

  return (
    <div 
      onClick={() => onClick({x, y})}
      className={`relative w-full h-full ${bgColor} ${opacity} ${transitionClass} ${isEditMode ? 'cursor-pointer' : ''} flex items-center justify-center`}
    >
      {/* Pillars are structural junctions */}
      {isPillar && isVisible && (
        <div className={`absolute ${isWall ? 'w-[1.5px] h-[1.5px] bg-black' : 'w-[1px] h-[1px] bg-black/20'}`}></div>
      )}

      {/* Centerline for blocks (The "Track") */}
      {isBlock && isVisible && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="absolute w-[0.5px] h-full bg-black/[0.03]"></div>
          <div className="absolute h-[0.5px] w-full bg-black/[0.03]"></div>
        </div>
      )}

      {/* Edge walls */}
      {isEdge && isVisible && isWall && (
        <div className={`absolute bg-black ${x % 2 === 0 ? 'w-[1.5px] h-full' : 'h-[1.5px] w-full'}`}></div>
      )}

      {/* Edge ghosts for editor */}
      {isEdge && isEditMode && !isWall && (
        <div className={`absolute bg-black/5 ${x % 2 === 0 ? 'w-[0.5px] h-full' : 'h-[0.5px] w-full'}`}></div>
      )}
      
      {isBlock && isVisible && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          {isStart && <span className="text-[12px] font-bold text-black select-none tracking-tighter">X</span>}
          {isGoal && (
            <div className="w-2 h-2 rounded-full border-2 border-black/80"></div>
          )}
          
          {/* Exploration Trail aligned to center - consistent dot size */}
          {isVisited && !isPath && !isGoal && !isStart && (
             <div className="w-[3px] h-[3px] bg-black/10 rounded-full"></div>
          )}

          {/* Final Shortest Path - Clearer trail */}
          {isPath && !isGoal && !isStart && (
            <div className="w-[5px] h-[5px] bg-amber-500/80 rounded-full shadow-[0_0_8px_rgba(245,158,11,0.4)]"></div>
          )}
        </div>
      )}
    </div>
  );
};

export default MazeCell;
