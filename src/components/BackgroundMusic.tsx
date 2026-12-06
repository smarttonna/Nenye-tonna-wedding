"use client";

import { useEffect, useRef, useState } from "react";

interface BackgroundMusicProps {
  title: string;
  subtitle: string;
  pauseForVideo?: boolean;
}

const TARGET_VOLUME = 0.2;
const AUDIO_SRC = "/Savy%20Henry%20-%20The%20Best%20Part%20(Official%20Video).mp3";

export function BackgroundMusic({
  title,
  subtitle,
  pauseForVideo = false,
}: BackgroundMusicProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const manuallyPausedRef = useRef(false);
  const [hasEntered, setHasEntered] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  // Pause background music automatically while watching a video in the lightbox
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !hasEntered) return;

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
  }, [pauseForVideo, isPlaying, hasEntered]);

  function handleEnterGallery() {
    setHasEntered(true);
    const audio = audioRef.current;
    if (!audio) return;

    manuallyPausedRef.current = false;
    audio.volume = TARGET_VOLUME;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {});
  }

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
        preload="auto"
        loop
        onPlay={() => setIsPlaying(true)}
        onPause={() => {
          if (!pauseForVideo) setIsPlaying(false);
        }}
      />

      {!hasEntered && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 backdrop-blur-md px-6 text-center text-white">
          <div className="max-w-md space-y-6">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.3em] text-white/70">
                {subtitle}
              </p>
              <h2 className="font-serif text-4xl sm:text-5xl font-normal tracking-wide uppercase">
                {title}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleEnterGallery}
              className="px-9 py-3.5 border border-white/80 bg-white text-stone-900 text-xs uppercase tracking-[0.25em] font-medium hover:bg-stone-200 transition-colors cursor-pointer"
            >
              View Pictures
            </button>

            <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">
              Tap to enter with music
            </p>
          </div>
        </div>
      )}

      {hasEntered && (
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
      )}
    </>
  );
}
