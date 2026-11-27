import { useEffect, useRef, useState, useCallback } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          host?: string;
          width?: string | number;
          height?: string | number;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (event: { target: YTPlayerInstance }) => void;
            onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  getCurrentTime: () => number;
  getDuration: () => number;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  destroy: () => void;
}

let ytApiPromise: Promise<NonNullable<Window["YT"]>> | null = null;

function loadYouTubeAPI(): Promise<NonNullable<Window["YT"]>> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window not available"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT) {
        resolve(window.YT);
      }
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

interface CustomVideoPlayerProps {
  videoId: string;
  title: string;
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  badgeText?: string;
}

type PlayerStatus = "idle" | "buffering" | "playing" | "paused" | "ended";

export function CustomVideoPlayer({
  videoId,
  title,
  playbackRate = 1,
  onPlaybackRateChange,
  badgeText = "DBS IT SECURE",
}: CustomVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const hideControlsTimerRef = useRef<number | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  const scheduleHideControls = useCallback(() => {
    if (hideControlsTimerRef.current) {
      window.clearTimeout(hideControlsTimerRef.current);
    }
    setShowControls(true);
    hideControlsTimerRef.current = window.setTimeout(() => {
      setShowControls(false);
      setShowSpeedMenu(false);
    }, 2800);
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadYouTubeAPI().then((YT) => {
      if (cancelled || !targetRef.current) return;

      const player = new YT.Player(targetRef.current, {
        videoId,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 0,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          showinfo: 0,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            if (cancelled) return;
            playerRef.current = event.target;
            setIsReady(true);
            setDuration(event.target.getDuration() || 0);
            setVolume(event.target.getVolume() ?? 100);
            setIsMuted(event.target.isMuted());
          },
          onStateChange: (event) => {
            if (cancelled) return;
            const state = event.data;
            const PS = YT.PlayerState;
            if (state === PS.PLAYING) {
              setHasStarted(true);
              setStatus("playing");
              setDuration(event.target.getDuration() || 0);
              scheduleHideControls();
            } else if (state === PS.PAUSED) {
              setStatus("paused");
              setShowControls(true);
            } else if (state === PS.BUFFERING) {
              setStatus("buffering");
            } else if (state === PS.ENDED) {
              setStatus("ended");
              setShowControls(true);
            } else if (state === PS.UNSTARTED || state === PS.CUED) {
              setStatus("idle");
            }
          },
        },
      });

      playerRef.current = player;
    });

    return () => {
      cancelled = true;
      if (hideControlsTimerRef.current) {
        window.clearTimeout(hideControlsTimerRef.current);
      }
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors if iframe already removed
      }
      playerRef.current = null;
    };
  }, [videoId, scheduleHideControls]);

  useEffect(() => {
    if (isReady && playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // Ignore if player not yet ready for rate change
      }
    }
  }, [playbackRate, isReady]);

  useEffect(() => {
    if (status !== "playing" || isScrubbing) return;
    const interval = window.setInterval(() => {
      if (playerRef.current) {
        const t = playerRef.current.getCurrentTime();
        const d = playerRef.current.getDuration();
        if (Number.isFinite(t)) setCurrentTime(t);
        if (Number.isFinite(d) && d > 0) setDuration(d);
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [status, isScrubbing]);

  useEffect(() => {
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement;
      if (!fsEl) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  const togglePlay = () => {
    const player = playerRef.current;
    if (!player || !isReady) return;
    if (status === "playing") {
      player.pauseVideo();
    } else {
      if (status === "ended") {
        player.seekTo(0, true);
      }
      player.playVideo();
      scheduleHideControls();
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const player = playerRef.current;
    if (!player || !isReady) return;
    if (isMuted) {
      player.unMute();
      setIsMuted(false);
      if (volume === 0) {
        player.setVolume(80);
        setVolume(80);
      }
    } else {
      player.mute();
      setIsMuted(true);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    const player = playerRef.current;
    if (!player || !isReady) return;
    player.setVolume(nextVol);
    if (nextVol === 0) {
      player.mute();
      setIsMuted(true);
    } else if (isMuted) {
      player.unMute();
      setIsMuted(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    if (playerRef.current && isReady) {
      playerRef.current.seekTo(nextTime, true);
    }
  };

  const toggleFullscreen = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const el = containerRef.current;
    if (!el) return;

    if (isFullscreen) {
      const fsEl =
        document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement;
      if (fsEl) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else {
          (document as unknown as { webkitExitFullscreen?: () => void }).webkitExitFullscreen?.();
        }
      }
      setIsFullscreen(false);
      return;
    }

    if (el.requestFullscreen) {
      el.requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => setIsFullscreen(true));
    } else if ((el as unknown as { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen) {
      (el as unknown as { webkitRequestFullscreen: () => void }).webkitRequestFullscreen();
      setIsFullscreen(true);
    } else {
      setIsFullscreen(true);
    }
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      className={cn(
        "aspect-video bg-slate-950 relative overflow-hidden group select-none",
        isFullscreen && "fixed inset-0 z-[9999] w-screen h-screen aspect-auto flex items-center justify-center bg-black"
      )}
      onContextMenu={(e) => e.preventDefault()}
      onMouseMove={() => {
        if (status === "playing") {
          scheduleHideControls();
        }
      }}
      onMouseLeave={() => {
        if (status === "playing") {
          setShowControls(false);
          setShowSpeedMenu(false);
        }
      }}
      style={{ WebkitTouchCallout: "none", userSelect: "none" }}
    >
      {/* Underlying player locked against direct pointer interaction and letterbox-clipped to hide top/bottom YouTube chrome & logo */}
      <div
        className={cn(
          "relative w-full aspect-video overflow-hidden pointer-events-none",
          isFullscreen && "max-h-full max-w-full"
        )}
      >
        <div
          className="absolute left-0 w-full pointer-events-none"
          style={{ top: "-60px", height: "calc(100% + 120px)" }}
        >
          <div ref={targetRef} className="w-full h-full" />
        </div>
      </div>

      {/* Top branded header bar (masks top edge during playback transitions) */}
      <div
        className={cn(
          "absolute top-0 left-0 right-0 z-20 px-3 pt-2.5 pb-8 bg-gradient-to-b from-black/95 via-black/70 to-transparent pointer-events-none transition-opacity duration-300 flex items-center justify-between gap-2",
          !hasStarted || status !== "playing" || showControls ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Badge variant="outline" className="bg-black/60 text-[10px] text-white border-white/20 shrink-0">
            {badgeText}
          </Badge>
          {hasStarted && (
            <span className="text-xs font-medium text-white/90 truncate">{title}</span>
          )}
        </div>
      </div>

      {/* Interactive click/cover layer */}
      <div
        onClick={togglePlay}
        onDoubleClick={() => toggleFullscreen()}
        className={cn(
          "absolute inset-0 z-10 cursor-pointer flex items-center justify-center transition-all duration-300",
          !hasStarted
            ? "bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950"
            : status === "paused"
            ? "bg-slate-950/90 backdrop-blur-md"
            : status === "ended"
            ? "bg-slate-950/95 backdrop-blur-md"
            : "bg-transparent"
        )}
      >
        {!hasStarted && status !== "buffering" && (
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <div className="h-14 w-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg ring-4 ring-primary/25 transition-transform group-hover:scale-105">
              <Play className="h-6 w-6 fill-current ml-0.5" />
            </div>
            <div className="space-y-0.5 max-w-[260px]">
              <p className="text-sm font-semibold text-white line-clamp-2">{title}</p>
              <p className="text-[11px] text-slate-400">
                {isReady ? (duration > 0 ? formatTime(duration) : "Click to play") : "Loading player..."}
              </p>
            </div>
          </div>
        )}

        {status === "buffering" && (
          <div className="h-12 w-12 rounded-full bg-black/60 text-white flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}

        {hasStarted && status === "paused" && (
          <div className="flex flex-col items-center gap-2">
            <div className="h-14 w-14 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-sm border border-white/20 transition-transform hover:scale-105">
              <Play className="h-6 w-6 fill-current ml-0.5" />
            </div>
            <span className="text-xs font-medium text-white/80">Paused</span>
          </div>
        )}

        {status === "ended" && (
          <div className="flex flex-col items-center gap-2">
            <div className="h-14 w-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg transition-transform hover:scale-105">
              <RotateCcw className="h-6 w-6" />
            </div>
            <span className="text-xs font-medium text-white/90">Replay recording</span>
          </div>
        )}
      </div>

      {/* Custom bottom controls bar */}
      {hasStarted && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute bottom-0 left-0 right-0 z-30 px-3 pb-2.5 pt-8 bg-gradient-to-t from-black/95 via-black/75 to-transparent transition-opacity duration-300",
            status !== "playing" || showControls ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        >
          {/* Progress / Seek Bar */}
          <div className="relative flex items-center mb-2 group/seek">
            <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-100"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={currentTime}
              onMouseDown={() => setIsScrubbing(true)}
              onMouseUp={() => setIsScrubbing(false)}
              onTouchStart={() => setIsScrubbing(true)}
              onTouchEnd={() => setIsScrubbing(false)}
              onChange={handleSeek}
              aria-label="Seek video"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="p-1.5 rounded hover:bg-white/15 transition-colors"
                aria-label={status === "playing" ? "Pause" : "Play"}
              >
                {status === "playing" ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="p-1.5 rounded hover:bg-white/15 transition-colors"
                  aria-label={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  aria-label="Volume"
                  className="w-14 h-1 accent-primary cursor-pointer hidden sm:block"
                />
              </div>

              <span className="text-[11px] font-mono text-white/85 tabular-nums ml-1">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 relative">
              {showSpeedMenu && (
                <div className="absolute bottom-9 right-8 bg-slate-900/95 border border-white/15 rounded-md p-1 flex flex-col gap-0.5 shadow-xl z-40">
                  {SPEED_OPTIONS.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => {
                        onPlaybackRateChange?.(rate);
                        setShowSpeedMenu(false);
                      }}
                      className={cn(
                        "px-2.5 py-1 text-[11px] rounded text-left hover:bg-white/15 transition-colors",
                        playbackRate === rate ? "bg-primary text-primary-foreground font-semibold" : "text-white"
                      )}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowSpeedMenu((prev) => !prev)}
                className="px-2 py-1 rounded text-[11px] font-medium hover:bg-white/15 transition-colors"
                title="Playback speed"
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 rounded hover:bg-white/15 transition-colors"
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize className="h-4 w-4" />
                ) : (
                  <Maximize className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
