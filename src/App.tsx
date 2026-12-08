import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Image as ImageIcon,
  Link2,
  Lock,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PIKA_CUTOUT_DATA_URL } from './assets/pikaCutout';
import { soundEngine } from './audio/soundEngine';
import {
  copyScoreCardPng,
  downloadScoreCardPng,
  renderScoreCardBlob,
} from './export/scoreCard';
import { CatRunEngine } from './game/engine';
import type { GameSnapshot } from './game/types';
import {
  claimPlayerName,
  fetchLeaderboard,
  fetchPlayerProfile,
  getOrCreateLocalPlayerId,
  NameTakenError,
  normalizePlayerName,
  readLocalBestScore,
  readLocalLeaderboard,
  readLocalPlayerName,
  resetLocalPlayerIdentity,
  updatePlayerBestScore,
  upsertLocalLeaderboard,
  validatePlayerName,
  writeLocalBestScore,
  writeLocalPlayerName,
  type LeaderboardEntry,
  type PlayerProfile,
} from './services/firebase';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CatRunEngine | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [playerId, setPlayerId] = useState<string>(() =>
    getOrCreateLocalPlayerId()
  );
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [guestName, setGuestName] = useState<string>(() => readLocalPlayerName());
  const [nameDraft, setNameDraft] = useState<string>(() => readLocalPlayerName());
  const [nameError, setNameError] = useState<string>('');
  const [claimingBusy, setClaimingBusy] = useState(false);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    readLocalLeaderboard(readLocalPlayerName())
  );
  const [muted, setMuted] = useState(false);

  const [customShareUrl, setCustomShareUrl] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem('catrun_share_url_v1');
      if (saved !== null) return saved;
    } catch {
      // Ignore storage errors
    }
    const envUrl = import.meta.env.VITE_PUBLIC_SHARE_URL;
    if (typeof envUrl === 'string' && envUrl.trim()) return envUrl.trim();
    if (
      typeof window !== 'undefined' &&
      (window.location.protocol === 'http:' ||
        window.location.protocol === 'https:')
    ) {
      return window.location.href;
    }
    return '';
  });
  const [editingShareUrl, setEditingShareUrl] = useState(false);
  const [cardStatus, setCardStatus] = useState<'idle' | 'copied' | 'saved'>('idle');
  const [shareHint, setShareHint] = useState<string>('');
  const cachedCardBlobRef = useRef<Blob | null>(null);

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => ({
    status: 'START',
    score: 0,
    fishCount: 0,
    bestScore: readLocalBestScore(),
    distance: 0,
    speed: 290,
    shieldActive: false,
    magnetTimeLeft: 0,
    isNewBest: false,
  }));

  const activePlayerName = useMemo(() => {
    if (profile?.name) return profile.name;
    if (guestName) return guestName;
    return '';
  }, [profile, guestName]);

  const isNameLocked = Boolean(activePlayerName);

  // Sync Refs for engine callbacks without recreating engine
  const playerIdRef = useRef<string>(playerId);
  const profileRef = useRef<PlayerProfile | null>(null);
  const guestNameRef = useRef<string>('');

  useEffect(() => {
    playerIdRef.current = playerId;
    profileRef.current = profile;
    guestNameRef.current = guestName;
  }, [playerId, profile, guestName]);

  const refreshLeaderboard = useCallback(
    async (uid?: string | null, fallbackName?: string) => {
      try {
        const entries = await fetchLeaderboard(uid);
        if (entries.length > 0) {
          setLeaderboard(entries);
          return;
        }
      } catch {
        // Fallback to local leaderboard if offline
      }
      setLeaderboard(readLocalLeaderboard(fallbackName));
    },
    []
  );

  // Load saved player profile & global leaderboard on startup
  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const loaded = await fetchPlayerProfile(playerId);
        if (!active) return;
        setProfile(loaded);
        if (loaded) {
          writeLocalPlayerName(loaded.name);
          setGuestName(loaded.name);
          const mergedBest = writeLocalBestScore(
            Math.max(loaded.bestScore, readLocalBestScore())
          );
          engineRef.current?.setBestScore(mergedBest);
          if (mergedBest > loaded.bestScore) {
            void updatePlayerBestScore(playerId, mergedBest).catch(() => {});
          }
        }
        await refreshLeaderboard(playerId, loaded?.name || readLocalPlayerName());
      } catch {
        if (!active) return;
        await refreshLeaderboard(playerId, readLocalPlayerName());
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, [playerId, refreshLeaderboard]);

  // Handle Game Over persistence
  const handleGameOverPersist = useCallback(
    async (finalSnap: GameSnapshot) => {
      soundEngine.stopMusic();
      soundEngine.playGameOver();

      const updatedBest = writeLocalBestScore(finalSnap.score);
      engineRef.current?.setBestScore(updatedBest);

      const pid = playerIdRef.current;
      const prof = profileRef.current;
      const gName = guestNameRef.current;

      if (prof) {
        if (finalSnap.score > prof.bestScore) {
          try {
            await updatePlayerBestScore(pid, finalSnap.score);
            setProfile((prev) =>
              prev ? { ...prev, bestScore: finalSnap.score } : prev
            );
          } catch {
            // Best score still saved locally
          }
        }
        upsertLocalLeaderboard(prof.name, finalSnap.score);
        await refreshLeaderboard(pid, prof.name);
      } else if (gName) {
        upsertLocalLeaderboard(gName, finalSnap.score);
        try {
          const claimed = await claimPlayerName(pid, gName, updatedBest);
          setProfile(claimed);
        } catch {
          // Keep local entry if offline or name already claimed
        }
        await refreshLeaderboard(pid, gName);
      } else {
        await refreshLeaderboard(pid, undefined);
      }
    },
    [refreshLeaderboard]
  );

  // Initialize Canvas 2D Game Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new CatRunEngine(
      canvas,
      {
        onSnapshot: (snap) => setSnapshot(snap),
        onGameOver: (finalSnap) => {
          void handleGameOverPersist(finalSnap);
        },
        onJumpSound: () => soundEngine.playJump(),
        onFishSound: (golden) =>
          golden ? soundEngine.playGoldenFish() : soundEngine.playFish(),
        onPowerUpSound: () => soundEngine.playPowerUp(),
        onShieldBreakSound: () => soundEngine.playShieldBreak(),
        onCrashSound: () => soundEngine.playCrash(),
      },
      readLocalBestScore()
    );
    engineRef.current = engine;
    engine.startLoop();

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        engine.resize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    ro.observe(canvas);

    return () => {
      ro.disconnect();
      engine.stopLoop();
      soundEngine.stopMusic();
    };
  }, [handleGameOverPersist]);

  const toggleMute = useCallback(() => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  }, []);

  const pauseIfPlaying = useCallback(() => {
    const engine = engineRef.current;
    if (engine && engine.getStatus() === 'PLAYING') {
      engine.pauseGame();
      soundEngine.stopMusic();
    }
  }, []);

  const handleResume = useCallback(() => {
    const engine = engineRef.current;
    if (engine && engine.getStatus() === 'PAUSED') {
      engine.resumeGame();
      soundEngine.startMusic();
    }
  }, []);

  const savePlayerName = useCallback(async (): Promise<boolean> => {
    setNameError('');
    const cleaned = normalizePlayerName(nameDraft);
    const err = validatePlayerName(cleaned);
    if (err) {
      setNameError(err);
      nameInputRef.current?.focus();
      return false;
    }

    setClaimingBusy(true);
    try {
      const claimed = await claimPlayerName(
        playerId,
        cleaned,
        readLocalBestScore()
      );
      setProfile(claimed);
      setGuestName(claimed.name);
      writeLocalPlayerName(claimed.name);
      upsertLocalLeaderboard(claimed.name, claimed.bestScore);
      await refreshLeaderboard(playerId, claimed.name);
      setClaimingBusy(false);
      return true;
    } catch (error) {
      setClaimingBusy(false);
      if (error instanceof NameTakenError) {
        setNameError('Name already taken - try another');
        nameInputRef.current?.focus();
        return false;
      }
      // Fallback to local save if Firestore is temporarily unreachable
      setGuestName(cleaned);
      writeLocalPlayerName(cleaned);
      const localTop = upsertLocalLeaderboard(cleaned, readLocalBestScore());
      setLeaderboard(localTop);
      return true;
    }
  }, [nameDraft, playerId, refreshLeaderboard]);

  const handleSwitchRunner = useCallback(() => {
    const nextId = resetLocalPlayerIdentity();
    setPlayerId(nextId);
    setProfile(null);
    setGuestName('');
    setNameDraft('');
    setNameError('');
    engineRef.current?.setBestScore(0);
    setSnapshot((prev) => ({ ...prev, bestScore: 0, isNewBest: false }));
    window.setTimeout(() => nameInputRef.current?.focus(), 0);
  }, []);

  const handlePlayStart = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;

    if (!isNameLocked) {
      const ok = await savePlayerName();
      if (!ok) return;
    }

    soundEngine.unlock();
    engine.startGame();
    soundEngine.startMusic();
  }, [isNameLocked, savePlayerName]);

  const handleRestart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundEngine.unlock();
    engine.restartGame();
    soundEngine.startMusic();
  }, []);

  // Keyboard shortcuts & auto-pause on tab blur
  useEffect(() => {
    const isTyping = () => {
      const el = document.activeElement;
      return (
        el !== null &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          (el as HTMLElement).isContentEditable)
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping()) return;
      const engine = engineRef.current;
      if (!engine) return;
      const st = engine.getStatus();

      if (e.code === 'Space' || e.code === 'ArrowUp') {
        if (st === 'PLAYING') {
          e.preventDefault();
          if (!e.repeat) {
            soundEngine.unlock();
            engine.pressJump();
          }
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (st === 'PLAYING') {
          e.preventDefault();
          pauseIfPlaying();
        } else if (st === 'PAUSED') {
          e.preventDefault();
          handleResume();
        }
      } else if (e.code === 'KeyR') {
        if (st === 'PLAYING' || st === 'PAUSED' || st === 'GAME_OVER') {
          e.preventDefault();
          handleRestart();
        }
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTyping()) return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        engineRef.current?.releaseJump();
      }
    };

    const onVisibility = () => {
      if (document.hidden) pauseIfPlaying();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', pauseIfPlaying);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', pauseIfPlaying);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pauseIfPlaying, handleResume, handleRestart, toggleMute]);

  const handleShareUrlChange = (val: string) => {
    setCustomShareUrl(val);
    try {
      window.localStorage.setItem('catrun_share_url_v1', val);
    } catch {
      // Ignore storage errors
    }
  };

  const shareText = useMemo(() => {
    const display = activePlayerName || 'Player';
    let text = `I just scored ${snapshot.score} in PUSSY RUN! 🐱💛 Can you beat my score? - ${display}`;
    const trimmedUrl = customShareUrl.trim();
    if (trimmedUrl) {
      text += ` ${trimmedUrl}`;
    }
    return text;
  }, [snapshot.score, activePlayerName, customShareUrl]);

  const shareOnXUrl = useMemo(() => {
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
  }, [shareText]);

  // Pre-render the personalized Score Card PNG as soon as Game Over appears
  useEffect(() => {
    if (snapshot.status !== 'GAME_OVER') {
      cachedCardBlobRef.current = null;
      setShareHint('');
      return;
    }
    let cancelled = false;
    void renderScoreCardBlob({
      playerName: activePlayerName || 'Player',
      score: snapshot.score,
      fishCount: snapshot.fishCount,
      bestScore: snapshot.bestScore,
      isNewBest: snapshot.isNewBest,
    })
      .then((blob) => {
        if (!cancelled) cachedCardBlobRef.current = blob;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    snapshot.status,
    snapshot.score,
    snapshot.fishCount,
    snapshot.bestScore,
    snapshot.isNewBest,
    activePlayerName,
  ]);

  const handleShareOnXClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const blob = cachedCardBlobRef.current;
    if (!blob) return;

    const cardFile = new File([blob], `pussy-run-score-${snapshot.score}.png`, {
      type: 'image/png',
    });

    // Mobile / supported browsers: open native Share Sheet with BOTH the PNG card & text
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [cardFile] })
    ) {
      e.preventDefault();
      void navigator
        .share({
          files: [cardFile],
          text: shareText,
        })
        .catch(() => {});
      return;
    }

    // Desktop browsers: copy card PNG to clipboard (or download) right as X opens
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof ClipboardItem !== 'undefined'
    ) {
      void navigator.clipboard
        .write([new ClipboardItem({ 'image/png': blob })])
        .then(() => {
          setShareHint('Score Card copied! Press Ctrl+V (or Cmd+V) in X to attach it.');
        })
        .catch(() => {
          const u = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = u;
          a.download = `pussy-run-score-${snapshot.score}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(u), 1000);
          setShareHint('Score Card downloaded — attach the PNG to your X post!');
        });
    } else {
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = `pussy-run-score-${snapshot.score}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(u), 1000);
      setShareHint('Score Card downloaded — attach the PNG to your X post!');
    }
  };

  const handleSaveScoreCard = async () => {
    await downloadScoreCardPng({
      playerName: activePlayerName || 'Player',
      score: snapshot.score,
      fishCount: snapshot.fishCount,
      bestScore: snapshot.bestScore,
      isNewBest: snapshot.isNewBest,
    });
    setCardStatus('saved');
    window.setTimeout(() => setCardStatus('idle'), 2200);
  };

  const handleCopyScoreCard = async () => {
    const res = await copyScoreCardPng({
      playerName: activePlayerName || 'Player',
      score: snapshot.score,
      fishCount: snapshot.fishCount,
      bestScore: snapshot.bestScore,
      isNewBest: snapshot.isNewBest,
    });
    setCardStatus(res === 'copied' ? 'copied' : 'saved');
    window.setTimeout(() => setCardStatus('idle'), 2400);
  };

  const stopCanvasPointer = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#1a0f40] text-white select-none">
      {/* Full-viewport interactive game canvas */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none cursor-pointer"
        onPointerDown={(e) => {
          if (snapshot.status === 'PLAYING') {
            e.preventDefault();
            soundEngine.unlock();
            engineRef.current?.pressJump();
          }
        }}
        onPointerUp={() => engineRef.current?.releaseJump()}
        onPointerCancel={() => engineRef.current?.releaseJump()}
      />

      {/* Top HUD */}
      <header
        className="safe-area-inset pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-4"
        onPointerDown={stopCanvasPointer}
      >
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border-2 border-[#FFD60A]/45 bg-[#1a0f40]/85 px-3.5 py-1.5 backdrop-blur-sm">
            <span className="text-xs font-bold text-indigo-200">Score</span>
            <span className="tabular-nums text-base font-extrabold text-[#FFD60A]">
              {snapshot.score}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border-2 border-sky-400/40 bg-[#1a0f40]/85 px-3.5 py-1.5 backdrop-blur-sm">
            <span aria-hidden="true">🐟</span>
            <span className="tabular-nums text-base font-extrabold text-sky-300">
              {snapshot.fishCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border-2 border-amber-300/35 bg-[#1a0f40]/85 px-3.5 py-1.5 backdrop-blur-sm">
            <Trophy className="h-3.5 w-3.5 text-[#FFD60A]" />
            <span className="text-xs font-bold text-indigo-200">Best</span>
            <span className="tabular-nums text-base font-extrabold text-amber-200">
              {snapshot.bestScore}
            </span>
          </div>

          {snapshot.shieldActive && (
            <div className="flex items-center gap-1.5 rounded-full border-2 border-sky-400 bg-sky-950/90 px-3 py-1.5 text-xs font-extrabold text-sky-300">
              <Shield className="h-3.5 w-3.5" />
              <span>Shield</span>
            </div>
          )}

          {snapshot.magnetTimeLeft > 0 && (
            <div className="flex items-center gap-1.5 rounded-full border-2 border-rose-400 bg-rose-950/90 px-3 py-1.5 text-xs font-extrabold text-rose-300">
              <Magnet className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {snapshot.magnetTimeLeft.toFixed(1)}s
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {(snapshot.status === 'PLAYING' || snapshot.status === 'PAUSED') && (
            <button
              type="button"
              onClick={
                snapshot.status === 'PLAYING' ? pauseIfPlaying : handleResume
              }
              aria-label={snapshot.status === 'PLAYING' ? 'Pause game' : 'Resume game'}
              className="btn-chunky flex h-11 min-w-11 items-center justify-center rounded-full border-2 border-[#FFD60A]/55 bg-[#2a1a5e]/95 px-3 text-white shadow-[0_3px_0_#140b33] cursor-pointer"
            >
              {snapshot.status === 'PLAYING' ? (
                <Pause className="h-5 w-5" />
              ) : (
                <Play className="h-5 w-5 text-[#FFD60A]" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="btn-chunky flex h-11 min-w-11 items-center justify-center rounded-full border-2 border-[#FFD60A]/55 bg-[#2a1a5e]/95 px-3 text-white shadow-[0_3px_0_#140b33] cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-5 w-5 text-red-400" />
            ) : (
              <Volume2 className="h-5 w-5 text-[#FFD60A]" />
            )}
          </button>
        </div>
      </header>

      {/* START SCREEN */}
      {snapshot.status === 'START' && (
        <div
          className="safe-area-inset absolute inset-0 z-30 flex items-center justify-center bg-[#140b33]/55 p-4"
          onPointerDown={stopCanvasPointer}
        >
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[28px] border-2 border-[#FFD60A]/55 bg-[#231454]/95 p-5 sm:p-6 text-center shadow-2xl">
            <img
              src={PIKA_CUTOUT_DATA_URL}
              alt="Pika"
              className="mx-auto mb-1 h-24 w-24 object-contain animate-bounce motion-reduce:animate-none"
            />
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FFD60A] drop-shadow-[0_4px_0_#b45309]">
              PUSSY RUN
            </h1>
            <p className="mt-1 text-sm italic text-indigo-100">
              The streets are yours. How far can you go?
            </p>

            {/* Concise Instructions */}
            <div className="mt-3 rounded-2xl bg-[#160b38]/80 px-3.5 py-2.5 text-left text-xs sm:text-sm leading-relaxed text-indigo-100">
              <p>
                <span className="font-extrabold text-[#FFD60A]">Jump:</span>{' '}
                Space, ↑, or Tap (hold longer for a higher jump)
              </p>
              <p className="mt-0.5">
                <span className="font-extrabold text-[#FFD60A]">Power-ups:</span>{' '}
                🛡️ Shield · 🧲 Magnet (8s) · ⭐ Golden Fish (+40)
              </p>
              <p className="mt-0.5">
                <span className="font-extrabold text-red-400">Watch out:</span>{' '}
                Red birds fly at head height after 1,200 — stay low!
              </p>
            </div>

            {/* Runner Name Section */}
            <div className="mt-3 rounded-2xl bg-[#160b38]/75 p-3 text-left">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-200">
                  Runner Name
                </span>
                {isNameLocked && (
                  <button
                    type="button"
                    onClick={handleSwitchRunner}
                    className="text-[11px] font-bold text-indigo-200 hover:text-[#FFD60A] cursor-pointer"
                  >
                    Change name
                  </button>
                )}
              </div>

              {isNameLocked ? (
                <div className="flex items-center justify-between rounded-full border border-[#FFD60A]/45 bg-[#FFD60A]/15 px-3.5 py-2">
                  <span className="text-base font-extrabold text-[#FFD60A]">
                    {activePlayerName}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-200">
                    {profile ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Lock className="h-3 w-3" />
                    )}
                    <span>{profile ? 'On Leaderboard' : 'Saved'}</span>
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <input
                      ref={nameInputRef}
                      type="text"
                      value={nameDraft}
                      maxLength={12}
                      placeholder="Enter name (2–12 chars)"
                      onChange={(e) => {
                        setNameDraft(e.target.value);
                        if (nameError) setNameError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void savePlayerName();
                        }
                      }}
                      className="min-w-0 flex-1 rounded-full border-2 border-[#FFD60A]/55 bg-[#1a0f40] px-4 py-2 text-base font-bold text-white placeholder-indigo-300/60 outline-none focus:border-[#FFD60A] select-text"
                    />
                    <button
                      type="button"
                      disabled={claimingBusy}
                      onClick={() => void savePlayerName()}
                      className="btn-chunky shrink-0 rounded-full border-2 border-[#FFD60A]/70 bg-[#2a1a5e] px-4 py-2 text-sm font-extrabold text-[#FFD60A] shadow-[0_3px_0_#140b33] hover:bg-indigo-800 disabled:opacity-60 cursor-pointer"
                    >
                      {claimingBusy ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-indigo-200/85">
                    Save your name to appear on the shared global leaderboard.
                  </p>
                </>
              )}

              {nameError && (
                <p className="mt-1.5 text-xs font-extrabold text-red-400">
                  {nameError}
                </p>
              )}
            </div>

            {/* Full Leaderboard */}
            <div className="mt-3 rounded-2xl bg-[#160b38]/80 px-3.5 py-2.5 text-left">
              <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#FFD60A]">
                <span>LEADERBOARD{leaderboard.length > 0 ? ` (${leaderboard.length})` : ''}</span>
                <span className="tabular-nums text-amber-200">
                  YOUR BEST: {snapshot.bestScore}
                </span>
              </div>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-indigo-200/80">
                  No runs recorded yet. Be the first!
                </p>
              ) : (
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between text-sm font-bold ${
                        entry.isCurrentUser ? 'text-[#FFD60A]' : 'text-white'
                      }`}
                    >
                      <span className="truncate pr-2">
                        {idx + 1}. {entry.name}
                      </span>
                      <span className="tabular-nums text-[#FFD60A]">
                        {entry.bestScore}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Primary Actions */}
            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={claimingBusy}
                onClick={() => void handlePlayStart()}
                className="btn-chunky w-full min-h-12 rounded-full bg-[#FFD60A] py-2.5 text-xl font-extrabold text-[#1a0f40] shadow-[0_5px_0_#b45309] hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                {claimingBusy ? 'SAVING NAME...' : 'PLAY'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE SCREEN */}
      {snapshot.status === 'PAUSED' && (
        <div
          className="safe-area-inset absolute inset-0 z-30 flex items-center justify-center bg-[#140b33]/65 p-4"
          onPointerDown={stopCanvasPointer}
        >
          <div className="w-full max-w-xs rounded-[28px] border-2 border-[#FFD60A]/55 bg-[#231454]/95 p-6 text-center shadow-2xl">
            <h2 className="text-3xl font-extrabold text-[#FFD60A]">PAUSED</h2>
            <p className="mt-1 text-xs font-bold text-indigo-200">
              Best Score:{' '}
              <span className="tabular-nums text-[#FFD60A]">
                {snapshot.bestScore}
              </span>
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleResume}
                className="btn-chunky w-full min-h-12 rounded-full bg-[#FFD60A] py-2.5 text-lg font-extrabold text-[#1a0f40] shadow-[0_5px_0_#b45309] cursor-pointer"
              >
                RESUME
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="btn-chunky inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-full border-2 border-indigo-400/40 bg-[#140b33] py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#09041a] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>RESTART</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SCREEN */}
      {snapshot.status === 'GAME_OVER' && (
        <div
          className="safe-area-inset absolute inset-0 z-30 flex items-center justify-center bg-[#140b33]/65 p-4"
          onPointerDown={stopCanvasPointer}
        >
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[28px] border-2 border-[#FFD60A]/55 bg-[#231454]/95 p-5 sm:p-6 text-center shadow-2xl">
            {snapshot.isNewBest && (
              <div className="mb-2 inline-block rounded-full bg-red-500 px-3.5 py-1 text-xs font-extrabold tracking-wide text-white shadow">
                NEW BEST!
              </div>
            )}

            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#FFD60A] drop-shadow-[0_3px_0_#b45309]">
              GAME OVER
            </h2>
            <p className="mt-0.5 text-base font-extrabold text-indigo-100">
              {activePlayerName || 'Player'}
            </p>

            {/* Score Summary */}
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[#160b38]/85 px-2 py-2.5">
                <div className="text-[11px] font-bold text-indigo-200">SCORE</div>
                <div className="tabular-nums text-2xl font-extrabold text-[#FFD60A]">
                  {snapshot.score}
                </div>
              </div>
              <div className="rounded-2xl bg-[#160b38]/85 px-2 py-2.5">
                <div className="text-[11px] font-bold text-indigo-200">FISH</div>
                <div className="tabular-nums text-2xl font-extrabold text-sky-300">
                  {snapshot.fishCount}
                </div>
              </div>
              <div className="rounded-2xl bg-[#160b38]/85 px-2 py-2.5">
                <div className="text-[11px] font-bold text-indigo-200">BEST</div>
                <div className="tabular-nums text-2xl font-extrabold text-amber-200">
                  {snapshot.bestScore}
                </div>
              </div>
            </div>

            {/* Full Leaderboard */}
            <div className="mt-3.5 rounded-2xl bg-[#160b38]/80 px-3.5 py-2.5 text-left">
              <div className="mb-1.5 text-xs font-extrabold text-[#FFD60A]">
                LEADERBOARD{leaderboard.length > 0 ? ` (${leaderboard.length})` : ''}
              </div>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-indigo-200/80">
                  No runs recorded yet.
                </p>
              ) : (
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between text-sm font-bold ${
                        entry.isCurrentUser ? 'text-[#FFD60A]' : 'text-white'
                      }`}
                    >
                      <span className="truncate pr-2">
                        {idx + 1}. {entry.name}
                      </span>
                      <span className="tabular-nums text-[#FFD60A]">
                        {entry.bestScore}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleRestart}
                className="btn-chunky w-full min-h-12 rounded-full bg-[#FFD60A] py-2.5 text-xl font-extrabold text-[#1a0f40] shadow-[0_5px_0_#b45309] hover:brightness-105 cursor-pointer"
              >
                PLAY AGAIN
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveScoreCard()}
                  className="btn-chunky inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 border-[#FFD60A]/50 bg-[#1a0f40] px-3 py-2 text-xs font-extrabold text-[#FFD60A] shadow-[0_3px_0_#09041a] hover:bg-[#241654] cursor-pointer"
                >
                  {cardStatus === 'saved' ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <ImageIcon className="h-4 w-4" />
                  )}
                  <span>{cardStatus === 'saved' ? 'Saved PNG!' : 'Save Card'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyScoreCard()}
                  className="btn-chunky inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 border-[#FFD60A]/50 bg-[#1a0f40] px-3 py-2 text-xs font-extrabold text-indigo-100 shadow-[0_3px_0_#09041a] hover:bg-[#241654] cursor-pointer"
                >
                  {cardStatus === 'copied' ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4 text-[#FFD60A]" />
                  )}
                  <span>
                    {cardStatus === 'copied' ? 'Copied Card!' : 'Copy Card'}
                  </span>
                </button>
              </div>

              <a
                href={shareOnXUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleShareOnXClick}
                className="btn-chunky inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-full border-2 border-white/25 bg-[#140b33] py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#09041a] hover:bg-[#1e124a]"
              >
                <Share2 className="h-4 w-4 text-[#FFD60A]" />
                <span>SHARE SCORE + CARD ON X</span>
              </a>

              {shareHint && (
                <p className="text-[11px] font-bold text-[#FFD60A] px-2">
                  {shareHint}
                </p>
              )}

              <div className="rounded-2xl bg-[#160b38]/75 px-3 py-2 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-200 truncate">
                    <Link2 className="h-3.5 w-3.5 shrink-0 text-[#FFD60A]" />
                    <span className="truncate">
                      {customShareUrl.trim() || 'No link attached'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingShareUrl((v) => !v)}
                    className="shrink-0 text-[11px] font-extrabold text-[#FFD60A] hover:underline cursor-pointer"
                  >
                    {editingShareUrl ? 'Done' : 'Edit link'}
                  </button>
                </div>

                {editingShareUrl && (
                  <div className="mt-2 space-y-1.5">
                    <input
                      type="url"
                      value={customShareUrl}
                      onChange={(e) => handleShareUrlChange(e.target.value)}
                      placeholder="Paste short URL (e.g. https://bit.ly/catrun)"
                      className="w-full rounded-full border border-[#FFD60A]/50 bg-[#1a0f40] px-3 py-1.5 text-xs font-bold text-white placeholder-indigo-300/60 outline-none focus:border-[#FFD60A] select-text"
                    />
                    <div className="flex items-center justify-between text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleShareUrlChange('')}
                        className="font-bold text-indigo-200 hover:text-white cursor-pointer"
                      >
                        Omit link
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleShareUrlChange(
                            typeof window !== 'undefined' &&
                              (window.location.protocol === 'http:' ||
                                window.location.protocol === 'https:')
                              ? window.location.href
                              : ''
                          )
                        }
                        className="font-bold text-[#FFD60A] hover:underline cursor-pointer"
                      >
                        Use current URL
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
