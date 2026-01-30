
export enum Algorithm {
  WALL_FOLLOWER_LEFT = 'Wall Follower (Left)',
  WALL_FOLLOWER_RIGHT = 'Wall Follower (Right)',
  RANDOM_EXPLORER = 'Random Explorer',
  OPTIMAL_SOLVE = 'Solve Discovered (BFS)',
  // Added missing algorithm types used in services/algorithms.ts
  BFS = 'BFS',
  DFS = 'DFS',
  DIJKSTRA = 'Dijkstra',
  ASTAR = 'A*'
}

export type Point = {
  x: number;
  y: number;
};

// Added AlgorithmStep interface required by services/algorithms.ts
export interface AlgorithmStep {
  visited: Point[];
  frontier: Point[];
  current: Point;
}

export type Orientation = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface CellData {
  isWall: boolean;
  isVisited: boolean;
  isPath: boolean;
  isDiscovered: boolean;
  isGoal: boolean;
}

export type Grid = CellData[][];
