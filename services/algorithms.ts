
import { Point, Algorithm, AlgorithmStep } from '../types';
import { GRID_SIZE } from '../constants';

const getNeighbors = (p: Point, grid: boolean[][]): Point[] => {
  const neighbors: Point[] = [];
  const dirs = [{x:0,y:1}, {x:0,y:-1}, {x:1,y:0}, {x:-1,y:0}];
  for (const d of dirs) {
    const nx = p.x + d.x;
    const ny = p.y + d.y;
    // Check bounds and wall collision (true = wall)
    if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE && !grid[ny][nx]) {
      neighbors.push({ x: nx, y: ny });
    }
  }
  return neighbors;
};

const getDistance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export async function* solveMaze(
  start: Point,
  goal: Point,
  type: Algorithm,
  grid: boolean[][]
): AsyncGenerator<AlgorithmStep> {
  const visited = new Set<string>();
  const parent = new Map<string, string>();
  const queue: Point[] = [start];
  const stack: Point[] = [start];
  const dist = new Map<string, number>();
  // Priority Queue for A* (min-heap simulation)
  const priorityQueue: {p: Point, score: number}[] = [{ p: start, score: 0 }];

  const pointToString = (p: Point) => `${p.x},${p.y}`;
  const stringToPoint = (s: string): Point => {
    const [x, y] = s.split(',').map(Number);
    return { x, y };
  };

  visited.add(pointToString(start));
  dist.set(pointToString(start), 0);
  
  // Initialize generic variables to track loop state across algorithms
  let found = false;
  let finalNode = start;

  if (type === Algorithm.BFS || type === Algorithm.DIJKSTRA) {
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current.x === goal.x && current.y === goal.y) {
        found = true;
        finalNode = current;
        break;
      }

      const neighbors = getNeighbors(current, grid);
      for (const n of neighbors) {
        const s = pointToString(n);
        if (!visited.has(s)) {
          visited.add(s);
          parent.set(s, pointToString(current));
          queue.push(n);
        }
      }
      yield { 
        visited: Array.from(visited).map(stringToPoint), 
        frontier: [...queue],
        current 
      };
    }
  } else if (type === Algorithm.DFS) {
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current.x === goal.x && current.y === goal.y) {
        found = true;
        finalNode = current;
        break;
      }

      const neighbors = getNeighbors(current, grid);
      // Shuffle neighbors for more "random" DFS look or keep order? Keep order for determinism.
      for (const n of neighbors) {
        const s = pointToString(n);
        if (!visited.has(s)) {
          visited.add(s);
          parent.set(s, pointToString(current));
          stack.push(n);
        }
      }
      yield { 
        visited: Array.from(visited).map(stringToPoint), 
        frontier: [...stack],
        current 
      };
    }
  } else if (type === Algorithm.ASTAR) {
    while (priorityQueue.length > 0) {
      priorityQueue.sort((a, b) => a.score - b.score);
      const { p: current } = priorityQueue.shift()!;
      
      if (current.x === goal.x && current.y === goal.y) {
        found = true;
        finalNode = current;
        break;
      }

      const neighbors = getNeighbors(current, grid);
      for (const n of neighbors) {
        const s = pointToString(n);
        const newDist = (dist.get(pointToString(current)) || 0) + 1;
        
        if (!dist.has(s) || newDist < (dist.get(s) || Infinity)) {
          dist.set(s, newDist);
          parent.set(s, pointToString(current));
          const priority = newDist + getDistance(n, goal);
          priorityQueue.push({ p: n, score: priority });
          visited.add(s);
        }
      }
      yield { 
        visited: Array.from(visited).map(stringToPoint), 
        frontier: priorityQueue.map(i => i.p),
        current 
      };
    }
  }

  // If found, trace path back
  if (found) {
    // We yield one last step at the goal to show completion of search
    yield { visited: Array.from(visited).map(stringToPoint), frontier: [], current: finalNode };
  }
}
