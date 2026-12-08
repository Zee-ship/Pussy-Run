export type GameStatus = 'START' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type ObstacleKind = 'box' | 'tallCrate' | 'cone' | 'barrier' | 'roadblock';

export type CollectibleKind = 'fish' | 'goldenFish' | 'shield' | 'magnet';

export interface GameSnapshot {
  status: GameStatus;
  score: number;
  fishCount: number;
  bestScore: number;
  distance: number;
  speed: number;
  shieldActive: boolean;
  magnetTimeLeft: number;
  isNewBest: boolean;
}

export interface GameCallbacks {
  onSnapshot: (snapshot: GameSnapshot) => void;
  onGameOver: (finalSnapshot: GameSnapshot) => void;
  onJumpSound: () => void;
  onFishSound: (golden: boolean) => void;
  onPowerUpSound: () => void;
  onShieldBreakSound: () => void;
  onCrashSound: () => void;
}
