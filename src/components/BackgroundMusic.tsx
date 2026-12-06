"use client";

import { useEffect, useRef, useState } from "react";

interface BackgroundMusicProps {
  pauseForVideo?: boolean;
}

const TARGET_VOLUME = 0.2;
const AUDIO_SRC = "/Savy%20Henry%20-%20The%20Best%20Part%20(Official%20Video).mp3";

export function BackgroundMusic({ pauseForVideo = false }: BackgroundMusicProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const manuallyPausedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  // Attempt autoplay immediately and on any user gesture until playback succeeds
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = TARGET_VOLUME;

    let unlocked = false;
    const events = [
      "click",
      "touchstart",
      "touchend",
      "pointerdown",
      "keydown",
    ] as const;

    const cleanup = () => {
      for (const evt of events) {
        window.removeEventListener(evt, tryPlay);
      }
      audio.removeEventListener("canplay", tryPlay);
    };

    const tryPlay = () => {
      if (unlocked || manuallyPausedRef.current || pauseForVideo) return;
      audio.volume = TARGET_VOLUME;
      audio
        .play()
        .then(() => {
          unlocked = true;
          setIsPlaying(true);
          cleanup();
        })
        .catch(() => {
          // Browser blocked unmuted autoplay until a qualifying user gesture
        });
    };

    tryPlay();
    audio.addEventListener("canplay", tryPlay);
    for (const evt of events) {
      window.addEventListener(evt, tryPlay, { passive: true });
    }

    return cleanup;
  }, [pauseForVideo]);

  // Pause background music automatically while watching a video in the lightbox
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (pauseForVideo && !audio.paused) {
      audio.pause();
    } else if (
      !pauseForVideo &&
      !manuallyPausedRef.current &&
      audio.paused &&
      isPlaying
    ) {
      audio.play().catch(() => {});
    }
  }, [pauseForVideo, isPlaying]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      manuallyPausedRef.current = false;
      audio.volume = TARGET_VOLUME;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      manuallyPausedRef.current = true;
      audio.pause();
      setIsPlaying(false);
    }
  }

  return (
    <>
      <audio
        ref={audioRef}
        src={AUDIO_SRC}
        autoPlay
        preload="auto"
        loop
        onPlay={() => setIsPlaying(true)}
        onPause={() => {
          if (!pauseForVideo) setIsPlaying(false);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={
          isPlaying
            ? "Pause Music: Savy Henry - The Best Part"
            : "Play Music: Savy Henry - The Best Part"
        }
        title={isPlaying ? "Pause Music" : "Play: Savy Henry – The Best Part"}
        className="fixed bottom-5 right-5 z-30 h-12 px-4 rounded-full bg-stone-900/90 text-white shadow-lg backdrop-blur border border-white/15 flex items-center gap-2.5 text-xs uppercase tracking-[0.16em] hover:bg-stone-800 transition-all cursor-pointer"
      >
        <span aria-hidden="true" className="text-sm leading-none">
          {isPlaying ? "❚❚" : "▶"}
        </span>
        <span className="hidden sm:inline">
          {isPlaying ? "Music On" : "Play Music"}
        </span>
      </button>
    </>
  );
}
