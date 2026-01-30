
import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { Algorithm, Point, Grid, Orientation } from './types';
import { GRID_SIZE, MAZE_LAYOUT, START_POINT, GOAL_POINT } from './constants';
import MazeCell from './components/MazeCell';
import { solveMaze } from './services/algorithms';

type EditorTool = 'WALL' | 'START' | 'GOAL';
type SimulationPhase = 'EXPLORE' | 'SOLVE';
type SimulationStatus = 'IDLE' | 'RUNNING' | 'SUCCESS' | 'FAILURE';

interface HistoryStep {
  pos: Point;
  dir: Orientation;
  phase: SimulationPhase;
  visitedSnapshot: Set<string>; // Set of "x,y" strings
  pathSnapshot: Set<string>;    // Set of "x,y" strings
}

const STORAGE_KEY = 'maze_runner_data_v1';

const App: React.FC = () => {
  // --- Schematic State ---
  const [isEditMode, setIsEditMode] = useState(false);
  const [editorTool, setEditorTool] = useState<EditorTool>('WALL');
  
  const [startPos, setStartPos] = useState<Point>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved).startPos;
    return START_POINT;
  });
  const [goalPos, setGoalPos] = useState<Point>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved).goalPos;
    return GOAL_POINT;
  });
  const [wallGrid, setWallGrid] = useState<boolean[][]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved).layout.map((row: number[]) => row.map((val: number) => val === 1));
    }
    return MAZE_LAYOUT.map(row => row.map(val => val === 1));
  });

  const [algorithm, setAlgorithm] = useState<Algorithm>(Algorithm.WALL_FOLLOWER_LEFT);

  // --- Simulation State ---
  const [history, setHistory] = useState<HistoryStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(60); 
  const [status, setStatus] = useState<SimulationStatus>('IDLE');

  // --- Helpers ---
  const pointToString = (p: Point) => `${p.x},${p.y}`;

  // --- Simulation Logic ---
  const generateSimulation = useCallback(async () => {
    const newHistory: HistoryStep[] = [];
    const visited = new Set<string>();
    const path = new Set<string>();
    let isGoalFound = false;

    // Helper for walls
    const isWall = (p: Point) => {
        if (p.x < 0 || p.x >= GRID_SIZE || p.y < 0 || p.y >= GRID_SIZE) return true;
        return wallGrid[p.y][p.x];
    };

    // Robot Navigation Logic (Wall Follower / Random)
    if (algorithm === Algorithm.WALL_FOLLOWER_LEFT || 
        algorithm === Algorithm.WALL_FOLLOWER_RIGHT || 
        algorithm === Algorithm.RANDOM_EXPLORER) {
            
        let currentPos = { ...startPos };
        let currentDir: Orientation = 'UP';
        
        const getRelativeTile = (pos: Point, dir: Orientation, offset: 'FRONT' | 'LEFT' | 'RIGHT' | 'BACK'): Point => {
            const directions: Record<Orientation, Point> = {
              UP: { x: 0, y: -2 }, DOWN: { x: 0, y: 2 }, LEFT: { x: -2, y: 0 }, RIGHT: { x: 2, y: 0 }
            };
            const leftTurn: Record<Orientation, Orientation> = { UP: 'LEFT', LEFT: 'DOWN', DOWN: 'RIGHT', RIGHT: 'UP' };
            const rightTurn: Record<Orientation, Orientation> = { UP: 'RIGHT', RIGHT: 'DOWN', DOWN: 'LEFT', LEFT: 'UP' };
            
            let targetDir = dir;
            if (offset === 'LEFT') targetDir = leftTurn[dir];
            if (offset === 'RIGHT') targetDir = rightTurn[dir];
            
            return { x: pos.x + directions[targetDir].x, y: pos.y + directions[targetDir].y };
        };

        const checkBlocked = (pos: Point, dir: Orientation, offset: 'FRONT' | 'LEFT' | 'RIGHT'): boolean => {
            const dirMap: Record<Orientation, Point> = { UP: { x: 0, y: -1 }, DOWN: { x: 0, y: 1 }, LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 } };
            const leftTurn: Record<Orientation, Orientation> = { UP: 'LEFT', LEFT: 'DOWN', DOWN: 'RIGHT', RIGHT: 'UP' };
            const rightTurn: Record<Orientation, Orientation> = { UP: 'RIGHT', RIGHT: 'DOWN', DOWN: 'LEFT', LEFT: 'UP' };
            
            let targetDir = dir;
            if (offset === 'LEFT') targetDir = leftTurn[dir];
            if (offset === 'RIGHT') targetDir = rightTurn[dir];
            
            const wallX = pos.x + dirMap[targetDir].x;
            const wallY = pos.y + dirMap[targetDir].y;
            return isWall({ x: wallX, y: wallY });
        };

        let safety = 0;
        // Increased battery life for robot
        while (!isGoalFound && safety < 2000) {
            safety++;
            visited.add(pointToString(currentPos));
            
            newHistory.push({
                pos: { ...currentPos },
                dir: currentDir,
                phase: 'EXPLORE',
                visitedSnapshot: new Set(visited),
                pathSnapshot: new Set(path)
            });

            if (currentPos.x === goalPos.x && currentPos.y === goalPos.y) {
                isGoalFound = true;
                break;
            }

            // Move Logic
            let nextDir = currentDir;
            let nextPos = currentPos;
            let moved = false;

            if (algorithm === Algorithm.WALL_FOLLOWER_LEFT) {
                if (!checkBlocked(currentPos, currentDir, 'LEFT')) {
                    nextDir = currentDir === 'UP' ? 'LEFT' : currentDir === 'LEFT' ? 'DOWN' : currentDir === 'DOWN' ? 'RIGHT' : 'UP';
                    nextPos = getRelativeTile(currentPos, nextDir, 'FRONT');
                    moved = true;
                } else if (!checkBlocked(currentPos, currentDir, 'FRONT')) {
                    nextPos = getRelativeTile(currentPos, currentDir, 'FRONT');
                    moved = true;
                } else {
                    nextDir = currentDir === 'UP' ? 'RIGHT' : currentDir === 'RIGHT' ? 'DOWN' : currentDir === 'DOWN' ? 'LEFT' : 'UP';
                }
            } else if (algorithm === Algorithm.WALL_FOLLOWER_RIGHT) {
                if (!checkBlocked(currentPos, currentDir, 'RIGHT')) {
                    nextDir = currentDir === 'UP' ? 'RIGHT' : currentDir === 'RIGHT' ? 'DOWN' : currentDir === 'DOWN' ? 'LEFT' : 'UP';
                    nextPos = getRelativeTile(currentPos, nextDir, 'FRONT');
                    moved = true;
                } else if (!checkBlocked(currentPos, currentDir, 'FRONT')) {
                    nextPos = getRelativeTile(currentPos, currentDir, 'FRONT');
                    moved = true;
                } else {
                    nextDir = currentDir === 'UP' ? 'LEFT' : currentDir === 'LEFT' ? 'DOWN' : currentDir === 'DOWN' ? 'RIGHT' : 'UP';
                }
            } else {
                 const options = (['FRONT', 'LEFT', 'RIGHT'] as const).filter(s => !checkBlocked(currentPos, currentDir, s));
                 if (options.length > 0) {
                   const move = options[Math.floor(Math.random() * options.length)];
                   if (move === 'LEFT') nextDir = currentDir === 'UP' ? 'LEFT' : currentDir === 'LEFT' ? 'DOWN' : currentDir === 'DOWN' ? 'RIGHT' : 'UP';
                   else if (move === 'RIGHT') nextDir = currentDir === 'UP' ? 'RIGHT' : currentDir === 'RIGHT' ? 'DOWN' : currentDir === 'DOWN' ? 'LEFT' : 'UP';
                   nextPos = getRelativeTile(currentPos, nextDir, 'FRONT');
                   moved = true;
                 } else {
                    nextDir = currentDir === 'UP' ? 'DOWN' : currentDir === 'DOWN' ? 'UP' : currentDir === 'LEFT' ? 'RIGHT' : 'LEFT';
                 }
            }

            currentDir = nextDir;
            if (moved) currentPos = nextPos;
        }
    } 
    // Graph Search Logic (BFS / DFS / A*)
    else {
        const generator = solveMaze(startPos, goalPos, algorithm, wallGrid);
        let result = await generator.next();
        let lastPos = startPos;
        
        while (!result.done) {
            const step = result.value;
            // Update visited set
            step.visited.forEach(p => visited.add(pointToString(p)));
            
            // Determine direction for the "car" (head of search)
            let dir: Orientation = 'UP';
            if (step.current.x > lastPos.x) dir = 'RIGHT';
            else if (step.current.x < lastPos.x) dir = 'LEFT';
            else if (step.current.y > lastPos.y) dir = 'DOWN';
            else if (step.current.y < lastPos.y) dir = 'UP';

            newHistory.push({
                pos: step.current,
                dir: dir,
                phase: 'EXPLORE',
                visitedSnapshot: new Set(visited),
                pathSnapshot: new Set(path)
            });

            if (step.current.x === goalPos.x && step.current.y === goalPos.y) {
                isGoalFound = true;
            }
            lastPos = step.current;
            result = await generator.next();
        }
    }

    // Solve Phase - If Goal Found, trace back path (Common for all)
    if (isGoalFound) {
        setStatus('SUCCESS');
        
        // Simple BFS to find shortest path from start to goal for visualization
        const q: {p: Point, path: Point[]}[] = [{ p: startPos, path: [startPos] }];
        const bfsVisited = new Set([pointToString(startPos)]);
        let shortestPath: Point[] = [];

        while(q.length > 0) {
            const { p, path: currPath } = q.shift()!;
            if (p.x === goalPos.x && p.y === goalPos.y) {
                shortestPath = currPath;
                break;
            }
            const dirs: Orientation[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
            for(const d of dirs) {
                const wallMap: Record<Orientation, Point> = { UP:{x:0,y:-1}, DOWN:{x:0,y:1}, LEFT:{x:-1,y:0}, RIGHT:{x:1,y:0} };
                const moveMap: Record<Orientation, Point> = { UP:{x:0,y:-2}, DOWN:{x:0,y:2}, LEFT:{x:-2,y:0}, RIGHT:{x:2,y:0} };
                
                const wx = p.x + wallMap[d].x;
                const wy = p.y + wallMap[d].y;
                const nx = p.x + moveMap[d].x;
                const ny = p.y + moveMap[d].y;
                
                if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE && !wallGrid[wy][wx]) {
                    const ns = pointToString({x: nx, y: ny});
                    if (!bfsVisited.has(ns)) {
                        bfsVisited.add(ns);
                        q.push({ p: {x:nx, y:ny}, path: [...currPath, {x:nx, y:ny}] });
                    }
                }
            }
        }

        // Animate the solution path
        let currentDir: Orientation = 'UP';
        for (let i = 0; i < shortestPath.length; i++) {
             const p = shortestPath[i];
             path.add(pointToString(p));
             
             if (i > 0) {
                const prev = shortestPath[i-1];
                if (p.x > prev.x) currentDir = 'RIGHT';
                else if (p.x < prev.x) currentDir = 'LEFT';
                else if (p.y > prev.y) currentDir = 'DOWN';
                else if (p.y < prev.y) currentDir = 'UP';
             }

             newHistory.push({
                 pos: { ...p },
                 dir: currentDir,
                 phase: 'SOLVE',
                 visitedSnapshot: new Set(visited),
                 pathSnapshot: new Set(path)
             });
        }
    } else {
        setStatus('FAILURE');
        // Add one last frame to show we gave up
        if (newHistory.length > 0) {
            const last = newHistory[newHistory.length - 1];
            newHistory.push({ ...last });
        }
    }

    setHistory(newHistory);
    setStepIndex(0);
    setIsPlaying(true);
  }, [startPos, goalPos, wallGrid, algorithm]);


  // --- Playback Effect ---
  useEffect(() => {
    let interval: number;
    if (isPlaying) {
      interval = window.setInterval(() => {
        setStepIndex(prev => {
          if (prev >= history.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, playbackSpeed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, history.length, playbackSpeed]);


  // --- Event Handlers ---
  const handleModeToggle = () => {
    if (isEditMode) {
      // Save
      const layout = wallGrid.map(row => row.map(cell => cell ? 1 : 0));
      const data = { layout, startPos, goalPos };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setIsEditMode(false);
      setHistory([]);
      setStatus('IDLE');
      setStepIndex(0);
    } else {
      setIsPlaying(false);
      setIsEditMode(true);
      setHistory([]);
      setStatus('IDLE');
      setStepIndex(0);
    }
  };

  const handleReset = () => {
    // 1. Clear Storage
    localStorage.removeItem(STORAGE_KEY);

    // 2. Explicitly revert state to constants.ts values
    // This ignores whatever was in state or storage and forces the factory default
    setWallGrid(MAZE_LAYOUT.map(row => row.map(val => val === 1)));
    setStartPos(START_POINT);
    setGoalPos(GOAL_POINT);

    // 3. Reset Simulation State
    setHistory([]);
    setStatus('IDLE');
    setStepIndex(0);
    setIsPlaying(false);
    setIsEditMode(false);
  };

  const handleCellClick = (p: Point) => {
    if (!isEditMode) {
        if (p.x % 2 !== 0 && p.y % 2 !== 0) {
            setGoalPos(p);
            setHistory([]); 
            setStatus('IDLE');
            setStepIndex(0);
        }
        return;
    }

    const isEdge = (p.x % 2 === 0 && p.y % 2 !== 0) || (p.x % 2 !== 0 && p.y % 2 === 0);
    const isBlock = p.x % 2 !== 0 && p.y % 2 !== 0;

    const getBoundaryWall = (cell: Point): Point | null => {
        if (cell.y === 1) return { x: cell.x, y: 0 };
        if (cell.y === GRID_SIZE - 2) return { x: cell.x, y: GRID_SIZE - 1 };
        if (cell.x === 1) return { x: 0, y: cell.y };
        if (cell.x === GRID_SIZE - 2) return { x: GRID_SIZE - 1, y: cell.y };
        return null;
    };

    if (editorTool === 'WALL' && isEdge) {
      // Sanity Check: Prevent closing the start entrance
      const startBoundary = getBoundaryWall(startPos);
      if (startBoundary && startBoundary.x === p.x && startBoundary.y === p.y) {
         if (!wallGrid[p.y][p.x]) { // If it is currently open, don't allow closing
            return; 
         }
      }

      setWallGrid(prev => {
        const newGrid = prev.map(r => [...r]);
        newGrid[p.y][p.x] = !newGrid[p.y][p.x];
        return newGrid;
      });
    } else if (isBlock) {
      if (editorTool === 'START') {
        const isRim = p.x === 1 || p.x === GRID_SIZE - 2 || p.y === 1 || p.y === GRID_SIZE - 2;
        if (isRim) {
            setStartPos(p);
            // Enforce opening
            const boundaryWall = getBoundaryWall(p);
            if (boundaryWall) {
                setWallGrid(prev => {
                    const newGrid = prev.map(r => [...r]);
                    newGrid[boundaryWall.y][boundaryWall.x] = false; 
                    return newGrid;
                });
            }
        }
      } else if (editorTool === 'GOAL') {
        setGoalPos(p);
      }
    }
  };

  // --- Render Helpers ---
  const currentStep = history[stepIndex] || {
      pos: startPos,
      dir: 'UP',
      phase: 'EXPLORE',
      visitedSnapshot: new Set(),
      pathSnapshot: new Set()
  };

  const carRotation = { UP: 0, RIGHT: 90, DOWN: 180, LEFT: 270 }[currentStep.dir];
  const gridTemplate = "10px 1fr ".repeat(8) + "10px";

  const displayGrid = useMemo(() => {
    return wallGrid.map((row, y) => row.map((isWall, x) => {
        const s = pointToString({x, y});
        return {
            isWall,
            isVisited: currentStep.visitedSnapshot.has(s),
            isPath: currentStep.pathSnapshot.has(s),
            isDiscovered: true,
            isGoal: goalPos.x === x && goalPos.y === y,
            isStart: startPos.x === x && startPos.y === y,
        };
    }));
  }, [wallGrid, currentStep, goalPos, startPos]);

  return (
    <div className="min-h-screen flex flex-col items-center schematic-paper py-12 px-6">
      <div className="w-full max-w-5xl flex flex-col lg:flex-row gap-16 items-start">
        
        <aside className="w-full lg:w-72 space-y-10">
          <div className="border-l-4 border-black pl-4">
            <h1 className="text-2xl font-bold tracking-tight mb-1">MAZERUNNER.SIM</h1>
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.2em]">
                {isEditMode ? 'Schematic Construction Mode' : 'Simulation Mode'}
            </p>
          </div>

          <div className="space-y-6">
            <div className="flex flex-col gap-2">
                <button 
                onClick={handleModeToggle}
                className={`w-full py-4 text-xs font-bold border-2 tracking-widest transition-all ${isEditMode ? 'bg-black text-white border-black' : 'bg-white text-black border-black hover:bg-slate-50'}`}
                >
                {isEditMode ? 'SAVE MAP' : 'MODIFY MAP'}
                </button>
                {isEditMode && (
                  <div className="flex flex-col gap-3 p-3 bg-slate-50 border border-slate-100 mt-2">
                    <span className="text-[9px] font-black uppercase text-slate-500 mb-1">Editor Tools</span>
                    <div className="flex flex-col gap-1">
                      <button onClick={() => setEditorTool('WALL')} className={`text-[9px] font-bold py-2 px-3 border transition-all text-left flex items-center justify-between ${editorTool === 'WALL' ? 'bg-black text-white border-black' : 'bg-white text-slate-400 border-slate-200 hover:border-black hover:text-black'}`}>Walls <span>L</span></button>
                      <button onClick={() => setEditorTool('START')} className={`text-[9px] font-bold py-2 px-3 border transition-all text-left flex items-center justify-between ${editorTool === 'START' ? 'bg-black text-white border-black' : 'bg-white text-slate-400 border-slate-200 hover:border-black hover:text-black'}`}>Start <span>X</span></button>
                      <button onClick={() => setEditorTool('GOAL')} className={`text-[9px] font-bold py-2 px-3 border transition-all text-left flex items-center justify-between ${editorTool === 'GOAL' ? 'bg-black text-white border-black' : 'bg-white text-slate-400 border-slate-200 hover:border-black hover:text-black'}`}>Goal <span>O</span></button>
                    </div>
                  </div>
                )}
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[9px] font-black uppercase text-slate-500 tracking-wider">Nav Protocol</label>
                <select 
                  value={algorithm}
                  onChange={(e) => setAlgorithm(e.target.value as Algorithm)}
                  disabled={isEditMode || (history.length > 0 && isPlaying)}
                  className="w-full bg-white border border-slate-200 rounded-none px-4 py-3 text-xs font-bold appearance-none outline-none focus:border-black disabled:opacity-50"
                >
                  <optgroup label="Robot Simulation">
                    <option value={Algorithm.WALL_FOLLOWER_LEFT}>Left Wall Logic</option>
                    <option value={Algorithm.WALL_FOLLOWER_RIGHT}>Right Wall Logic</option>
                    <option value={Algorithm.RANDOM_EXPLORER}>Stochastic Probe</option>
                  </optgroup>
                  <optgroup label="Graph Search">
                    <option value={Algorithm.BFS}>Breadth-First Search (BFS)</option>
                    <option value={Algorithm.DFS}>Depth-First Search (DFS)</option>
                    <option value={Algorithm.ASTAR}>A* Algorithm</option>
                  </optgroup>
                </select>
              </div>
            </div>

            <div className="pt-8">
              {history.length === 0 ? (
                <button
                    onClick={generateSimulation}
                    disabled={isEditMode}
                    className="w-full py-5 bg-black text-white font-bold text-sm tracking-widest hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-300 transition-all shadow-[8px_8px_0_rgba(0,0,0,0.1)] active:shadow-none active:translate-x-1 active:translate-y-1"
                >
                    DEPLOY PROBE
                </button>
              ) : (
                <div className={`w-full ${status === 'FAILURE' ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-200'} border p-4 flex flex-col gap-4`}>
                    <div className="flex justify-between items-center text-[10px] font-bold uppercase text-slate-400">
                        <span>Step {stepIndex} / {history.length - 1}</span>
                        <span>{currentStep.phase}</span>
                    </div>
                    
                    {status === 'FAILURE' && (
                        <div className="text-center py-2 text-xs font-black text-red-500 tracking-widest border border-red-200 bg-red-100/50">
                            UNREACHABLE
                        </div>
                    )}

                    <input 
                        type="range" 
                        min="0" 
                        max={history.length - 1} 
                        value={stepIndex}
                        onChange={(e) => { setIsPlaying(false); setStepIndex(Number(e.target.value)); }}
                        className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-black"
                    />

                    <div className="flex gap-2 justify-center pt-2">
                        <button onClick={() => { setIsPlaying(false); setStepIndex(Math.max(0, stepIndex - 1)); }} className="p-3 bg-white border border-slate-200 hover:border-black transition-colors">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        <button onClick={() => setIsPlaying(!isPlaying)} className={`p-3 ${status === 'FAILURE' ? 'bg-red-500 border-red-500' : 'bg-black border-black'} text-white hover:opacity-90 transition-colors w-12 flex items-center justify-center`}>
                            {isPlaying ? (
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                            ) : (
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M5 3l14 9-14 9V3z"/></svg>
                            )}
                        </button>
                        <button onClick={() => { setIsPlaying(false); setStepIndex(Math.min(history.length - 1, stepIndex + 1)); }} className="p-3 bg-white border border-slate-200 hover:border-black transition-colors">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                        </button>
                    </div>

                    <button onClick={() => { setHistory([]); setStatus('IDLE'); setStepIndex(0); setIsPlaying(false); }} className="text-[9px] font-bold text-slate-400 uppercase mt-2 hover:text-black">
                        Reset Simulation
                    </button>
                </div>
              )}
              
              <button
                onClick={handleReset}
                className="w-full mt-6 py-2 text-slate-400 font-bold text-[9px] uppercase hover:text-black transition-colors"
              >
                RESET
              </button>
            </div>
          </div>
        </aside>

        <main className="flex-1 w-full bg-white border border-black/10 p-4 md:p-12 shadow-[40px_40px_80px_rgba(0,0,0,0.03)] relative overflow-hidden">
          <div 
            className="grid relative z-10 mx-auto max-w-md border border-black/10 bg-white" 
            style={{ 
              display: 'grid', 
              gridTemplateColumns: gridTemplate,
              gridTemplateRows: gridTemplate,
              aspectRatio: '1/1',
              position: 'relative'
            }}
          >
            {displayGrid.map((row, y) => 
              row.map((cell, x) => (
                <MazeCell 
                  key={`${x}-${y}`}
                  x={x} y={y}
                  isWall={cell.isWall}
                  isVisited={cell.isVisited}
                  isPath={cell.isPath}
                  isDiscovered={cell.isDiscovered}
                  isGoal={cell.isGoal}
                  isStart={cell.isStart}
                  isEditMode={isEditMode}
                  onClick={handleCellClick}
                />
              ))
            )}
            
            {!isEditMode && (
              <div 
                className="pointer-events-none z-50 flex items-center justify-center"
                style={{
                  position: 'absolute',
                  gridColumnStart: currentStep.pos.x + 1,
                  gridColumnEnd: 'span 1',
                  gridRowStart: currentStep.pos.y + 1,
                  gridRowEnd: 'span 1',
                  width: '100%',
                  height: '100%',
                }}
              >
                <div 
                   className="flex items-center justify-center"
                   style={{
                     width: '85%', 
                     aspectRatio: '1/1',
                     backgroundColor: status === 'FAILURE' ? '#ef4444' : '#4f46e5', // Red if failed
                     borderRadius: '50%',
                     transform: `rotate(${carRotation}deg)`,
                     boxShadow: status === 'FAILURE' ? '0 0 10px rgba(239, 68, 68, 0.5)' : '0 4px 6px -1px rgba(79, 70, 229, 0.3)',
                     position: 'relative'
                   }}
                >
                   <div 
                     style={{
                       width: 0,
                       height: 0,
                       borderLeft: '4px solid transparent',
                       borderRight: '4px solid transparent',
                       borderBottom: '7px solid white',
                       position: 'absolute',
                       top: '20%',
                       transform: 'translateY(-50%)'
                     }}
                   />
                </div>
              </div>
            )}
          </div>

          <div className="absolute top-4 left-6 text-[7px] font-bold text-slate-300 uppercase tracking-widest select-none text-center lg:text-left">
            Isometric Layer 0 // {isEditMode ? 'WRITE_ACCESS_GRANTED' : 'READ_ONLY_MODE'}
          </div>
          <div className={`absolute bottom-4 right-6 text-[7px] font-bold ${status === 'FAILURE' ? 'text-red-400' : 'text-slate-300'} uppercase tracking-widest select-none`}>
            IEEE.Std // {status !== 'IDLE' ? status : 'READY'}
          </div>
        </main>
      </div>

      <footer className="mt-20 flex flex-wrap justify-center gap-12 text-[9px] font-black text-slate-300 uppercase tracking-[0.3em] opacity-80">
        <div className="flex items-center gap-3">
            <div className="w-6 h-[1.5px] bg-black"></div>
            <span>Barrier</span>
        </div>
        <div className="flex items-center gap-3">
            <span className="text-black text-xs">X</span>
            <span>Origin</span>
        </div>
        <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full border border-black/20"></div>
            <span>Goal Node</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
