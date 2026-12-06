"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GalleryPhoto } from "@/lib/drive";
import { BackgroundMusic } from "@/components/BackgroundMusic";

interface GalleryClientProps {
  title: string;
  subtitle: string;
  collections: string[];
  photos: GalleryPhoto[];
  lockedCollections?: string[];
}

const FAVORITES_STORAGE_KEY = "wedding_gallery_favorites_v1";

export function GalleryClient({
  title,
  subtitle,
  collections,
  photos,
  lockedCollections = [],
}: GalleryClientProps) {
  const [allPhotos, setAllPhotos] = useState<GalleryPhoto[]>(photos);
  const [activeLockedCollections, setActiveLockedCollections] =
    useState<string[]>(lockedCollections);
  const [collectionPin, setCollectionPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const orderedCollections = useMemo(() => {
    const isWhiteWedding = (name: string) => /^white\s*wedding$/i.test(name.trim());
    const isVideos = (name: string) => /^videos?$/i.test(name.trim());

    const first = collections.filter(isWhiteWedding);
    const last = collections.filter(isVideos);
    const middle = collections.filter(
      (name) => !isWhiteWedding(name) && !isVideos(name)
    );

    return [...first, ...middle, ...last];
  }, [collections]);

  const [activeCollection, setActiveCollection] = useState<string>(
    () => orderedCollections[0] ?? "All"
  );
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      const saved = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      return saved ? new Set(JSON.parse(saved) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [downloadPhoto, setDownloadPhoto] = useState<GalleryPhoto | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const downloadDialogRef = useRef<HTMLDialogElement>(null);

  const openDownloadPicker = useCallback((photo: GalleryPhoto) => {
    setDownloadPhoto(photo);
    const dialog = downloadDialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const closeDownloadPicker = useCallback(() => {
    const dialog = downloadDialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    setDownloadPhoto(null);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FAVORITES_STORAGE_KEY,
        JSON.stringify(Array.from(favorites))
      );
    } catch {
      // Ignore storage errors
    }
  }, [favorites]);

  const filteredPhotos = useMemo(() => {
    return allPhotos.filter((photo) => {
      if (showFavoritesOnly && !favorites.has(photo.id)) return false;
      if (activeCollection !== "All" && photo.collection !== activeCollection) {
        return false;
      }
      return true;
    });
  }, [allPhotos, activeCollection, showFavoritesOnly, favorites]);

  const heroPhoto = useMemo(() => {
    const images = allPhotos.filter((photo) => photo.kind === "image");
    return (
      images.find((photo) => /^cover(\.[^.]+)?$/i.test(photo.name.trim())) ??
      images[0]
    );
  }, [allPhotos]);
  const activePhoto =
    selectedIndex !== null ? filteredPhotos[selectedIndex] ?? null : null;

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const openLightbox = useCallback((index: number) => {
    setSelectedIndex(index);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const closeLightbox = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    setSelectedIndex(null);
  }, []);

  const showPrev = useCallback(() => {
    setSelectedIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return prev;
      return (prev - 1 + filteredPhotos.length) % filteredPhotos.length;
    });
  }, [filteredPhotos.length]);

  const showNext = useCallback(() => {
    setSelectedIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return prev;
      return (prev + 1) % filteredPhotos.length;
    });
  }, [filteredPhotos.length]);

  // Keyboard navigation while lightbox is open
  useEffect(() => {
    if (selectedIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        showPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        showNext();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIndex, showPrev, showNext]);

  // Fallback light-dismiss for browsers without native dialog closedby="any" (e.g. Safari)
  useEffect(() => {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const dialogs = [dialogRef.current, downloadDialogRef.current].filter(
      (d): d is HTMLDialogElement => d !== null
    );
    const cleanups = dialogs.map((dialog) => {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      return () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    });
    return () => cleanups.forEach((fn) => fn());
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Pixieset-style Hero Cover */}
      {heroPhoto && (
        <header className="relative h-[85vh] min-h-[520px] w-full overflow-hidden bg-stone-900">
          <img
            src={`/api/image/${heroPhoto.id}?size=medium`}
            alt={title}
            fetchPriority="high"
            className="h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/30" />

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white px-6">
            <p className="text-xs uppercase tracking-[0.3em] text-white/80 mb-3">
              {subtitle}
            </p>
            <h1 className="font-serif text-5xl sm:text-7xl font-normal tracking-wide uppercase mb-8">
              {title}
            </h1>
            <a
              href="#gallery"
              className="px-8 py-3 border border-white/80 text-xs uppercase tracking-[0.25em] text-white hover:bg-white hover:text-stone-900 transition-colors"
            >
              View Gallery
            </a>
          </div>
        </header>
      )}

      {/* Sticky Gallery Toolbar */}
      <nav
        id="gallery"
        aria-label="Gallery filters"
        className="sticky top-0 z-20 bg-[#faf9f6]/95 backdrop-blur border-b border-stone-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {orderedCollections.map((collection, idx) => {
              const isActive =
                activeCollection === collection && !showFavoritesOnly;
              const lower = collection.trim().toLowerCase();

              let palette =
                idx % 2 === 0
                  ? isActive
                    ? "bg-emerald-800 text-white border-emerald-800 shadow-sm"
                    : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                  : isActive
                    ? "bg-indigo-800 text-white border-indigo-800 shadow-sm"
                    : "bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100";

              if (/^white\s*wedding$/.test(lower)) {
                palette = isActive
                  ? "bg-amber-800 text-white border-amber-800 shadow-sm"
                  : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100";
              } else if (/^videos?$/.test(lower)) {
                palette = isActive
                  ? "bg-rose-800 text-white border-rose-800 shadow-sm"
                  : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100";
              }

              return (
                <button
                  key={collection}
                  type="button"
                  onClick={() => {
                    setActiveCollection(collection);
                    setShowFavoritesOnly(false);
                    setPinError("");
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs uppercase tracking-[0.18em] font-medium border transition-all cursor-pointer ${palette}`}
                >
                  {collection}
                  {activeLockedCollections.includes(collection) ? " 🔒" : ""}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setActiveCollection("All");
                setShowFavoritesOnly(false);
              }}
              className={`rounded-full px-4 py-1.5 text-xs uppercase tracking-[0.18em] font-medium border transition-all cursor-pointer ${
                activeCollection === "All" && !showFavoritesOnly
                  ? "bg-stone-900 text-white border-stone-900 shadow-sm"
                  : "bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200"
              }`}
            >
              All ({allPhotos.length})
            </button>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowFavoritesOnly((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-full text-xs uppercase tracking-[0.18em] font-medium px-4 py-1.5 border transition-all cursor-pointer ${
                showFavoritesOnly
                  ? "border-pink-700 bg-pink-700 text-white shadow-sm"
                  : "border-pink-200 bg-pink-50 text-pink-800 hover:bg-pink-100"
              }`}
            >
              <span aria-hidden="true">{showFavoritesOnly ? "♥" : "♡"}</span>
              Favorites ({favorites.size})
            </button>
          </div>
        </div>
      </nav>

      {/* Masonry Photo Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-10">
        {!showFavoritesOnly && activeLockedCollections.includes(activeCollection) ? (
          <div className="py-16 flex justify-center">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPinError("");
                setUnlocking(true);
                try {
                  const res = await fetch("/api/unlock", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      pin: collectionPin,
                      scope: "collection",
                    }),
                  });
                  if (!res.ok) {
                    setPinError("Incorrect password. Please try again.");
                    setUnlocking(false);
                    return;
                  }
                  const data = (await res.json()) as {
                    unlocked?: boolean;
                    photos?: GalleryPhoto[];
                  };
                  if (data.photos && data.photos.length > 0) {
                    setAllPhotos((prev) => {
                      const existingIds = new Set(prev.map((p) => p.id));
                      const merged = [...prev];
                      for (const item of data.photos ?? []) {
                        if (!existingIds.has(item.id)) {
                          merged.push(item);
                        }
                      }
                      return merged;
                    });
                  }
                  setActiveLockedCollections([]);
                  setCollectionPin("");
                  setUnlocking(false);
                } catch {
                  setPinError("Something went wrong. Please try again.");
                  setUnlocking(false);
                }
              }}
              className="w-full max-w-sm border border-stone-200 bg-white p-8 text-center space-y-5 shadow-sm"
            >
              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-[0.25em] text-stone-400">
                  Private Collection
                </p>
                <h2 className="font-serif text-3xl text-stone-900">
                  {activeCollection}
                </h2>
                <p className="text-xs text-stone-500">
                  Enter the password to view this folder.
                </p>
              </div>

              <input
                type="password"
                inputMode="numeric"
                placeholder="Enter Password"
                value={collectionPin}
                onChange={(e) => setCollectionPin(e.target.value)}
                required
                className="w-full px-4 py-3 text-center tracking-[0.3em] border border-stone-300 bg-[#faf9f6] text-stone-900 placeholder:tracking-normal placeholder:text-stone-400 focus:outline-none focus:border-stone-900"
              />

              {pinError && (
                <p role="alert" className="text-xs text-red-600">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                disabled={unlocking}
                className="w-full py-3 px-6 bg-stone-900 text-white text-xs uppercase tracking-[0.2em] hover:bg-stone-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {unlocking ? "Unlocking..." : "Unlock Folder"}
              </button>
            </form>
          </div>
        ) : filteredPhotos.length === 0 ? (
          <div className="py-24 text-center text-stone-500">
            <p className="text-sm uppercase tracking-[0.2em]">
              No photos match this filter yet.
            </p>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
            {filteredPhotos.map((photo, index) => {
              const isFav = favorites.has(photo.id);
              return (
                <figure
                  key={photo.id}
                  className="group relative break-inside-avoid overflow-hidden bg-stone-200"
                >
                  <button
                    type="button"
                    onClick={() => openLightbox(index)}
                    className="relative block w-full text-left cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900"
                    aria-label={`View ${photo.name}`}
                  >
                    <img
                      src={`/api/image/${photo.id}?size=thumb`}
                      alt={photo.name}
                      width={photo.width}
                      height={photo.height}
                      loading="lazy"
                      className="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                    {photo.kind === "video" && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center justify-center bg-black/20"
                      >
                        <span className="h-12 w-12 rounded-full bg-white/90 text-stone-900 flex items-center justify-center text-base pl-0.5 shadow-md">
                          ▶
                        </span>
                      </span>
                    )}
                  </button>

                  {/* Hover Action Overlay */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 flex items-center justify-end gap-2 bg-gradient-to-t from-black/60 via-black/20 to-transparent opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(photo.id);
                      }}
                      aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
                      className="pointer-events-auto h-9 w-9 flex items-center justify-center rounded-full bg-white/90 text-stone-900 hover:bg-white transition-colors cursor-pointer"
                    >
                      <span aria-hidden="true">{isFav ? "♥" : "♡"}</span>
                    </button>

                    {photo.kind === "video" ? (
                      <a
                        href={`https://drive.google.com/uc?export=download&id=${photo.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Download ${photo.name}`}
                        className="pointer-events-auto h-9 px-3 flex items-center justify-center rounded-full bg-white/90 text-stone-900 text-xs uppercase tracking-wider hover:bg-white transition-colors"
                      >
                        ↓
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDownloadPicker(photo);
                        }}
                        aria-label={`Download ${photo.name}`}
                        className="pointer-events-auto h-9 px-3 flex items-center justify-center rounded-full bg-white/90 text-stone-900 text-xs uppercase tracking-wider hover:bg-white transition-colors cursor-pointer"
                      >
                        ↓
                      </button>
                    )}
                  </div>
                </figure>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-stone-200 py-8 text-center text-xs uppercase tracking-[0.2em] text-stone-400">
        {title} • Powered by Google Drive &amp; Vercel
      </footer>

      {/* Native Lightbox Modal */}
      <dialog
        ref={dialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-label="Photo lightbox"
        onClose={() => setSelectedIndex(null)}
        className="m-auto w-[95vw] max-w-5xl max-h-[92vh] bg-transparent p-0 border-0 text-white focus:outline-none"
      >
        {activePhoto && (
          <div className="relative w-full flex flex-col items-center">
            {/* Top Bar */}
            <div className="w-full shrink-0 flex items-center justify-between gap-2 pb-3 px-1">
              <span className="text-xs tracking-wider text-white/75 truncate min-w-0">
                {activePhoto.name} ({(selectedIndex ?? 0) + 1} / {filteredPhotos.length})
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleFavorite(activePhoto.id)}
                  className="whitespace-nowrap px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {favorites.has(activePhoto.id) ? "♥ Saved" : "♡ Save"}
                </button>
                {activePhoto.kind === "video" ? (
                  <a
                    href={`https://drive.google.com/uc?export=download&id=${activePhoto.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whitespace-nowrap px-3 py-1.5 rounded-full bg-white text-stone-900 hover:bg-stone-200 text-xs uppercase tracking-wider font-medium transition-colors"
                  >
                    Download
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => openDownloadPicker(activePhoto)}
                    className="whitespace-nowrap px-3 py-1.5 rounded-full bg-white text-stone-900 hover:bg-stone-200 text-xs uppercase tracking-wider font-medium transition-colors cursor-pointer"
                  >
                    Download
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeLightbox}
                  aria-label="Close lightbox"
                  className="shrink-0 h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-sm transition-colors cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Image / Video + Prev/Next Controls */}
            <div className="relative w-full min-h-[50vh] max-h-[78vh] flex items-center justify-center">
              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label="Previous photo"
                  className="absolute left-2 sm:left-4 z-10 h-10 w-10 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  ‹
                </button>
              )}

              {activePhoto.kind === "video" ? (
                <iframe
                  key={activePhoto.id}
                  src={`https://drive.google.com/file/d/${activePhoto.id}/preview`}
                  title={activePhoto.name}
                  allow="autoplay; fullscreen"
                  allowFullScreen
                  className="w-full aspect-video max-h-[78vh] border-0 bg-black rounded-sm"
                />
              ) : (
                <img
                  key={activePhoto.id}
                  src={`/api/image/${activePhoto.id}?size=medium`}
                  alt={activePhoto.name}
                  width={activePhoto.width}
                  height={activePhoto.height}
                  className="max-h-[78vh] max-w-full w-auto h-auto object-contain select-none rounded-sm"
                />
              )}

              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={showNext}
                  aria-label="Next photo"
                  className="absolute right-2 sm:right-4 z-10 h-10 w-10 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  ›
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>

      {/* Pixieset-style Download Quality Picker Dialog */}
      <dialog
        ref={downloadDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-labelledby="download-dialog-title"
        onClose={() => setDownloadPhoto(null)}
        className="m-auto w-full max-w-sm bg-white text-stone-900 p-6 border border-stone-200 shadow-2xl focus:outline-none"
      >
        {downloadPhoto && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-stone-400">
                  Download Photo
                </p>
                <h2
                  id="download-dialog-title"
                  className="font-serif text-2xl text-stone-900 mt-0.5 truncate max-w-[260px]"
                >
                  {downloadPhoto.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDownloadPicker}
                aria-label="Close download options"
                className="h-8 w-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-xs text-stone-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <a
                href={`/api/image/${downloadPhoto.id}?size=web&download=1&name=${encodeURIComponent(downloadPhoto.name)}`}
                download={downloadPhoto.name}
                onClick={closeDownloadPicker}
                className="block w-full p-4 border border-stone-200 hover:border-stone-900 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.18em] font-medium text-stone-900">
                    Web Size
                  </span>
                  <span className="text-xs text-stone-400 group-hover:text-stone-900">
                    1600px ↓
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  Fast download, ideal for sharing &amp; social media.
                </p>
              </a>

              <a
                href={`https://drive.google.com/uc?export=download&id=${downloadPhoto.id}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeDownloadPicker}
                className="block w-full p-4 border border-stone-900 bg-stone-900 text-white hover:bg-stone-800 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.18em] font-medium">
                    High Quality (Original)
                  </span>
                  <span className="text-xs text-white/75">Full Res ↓</span>
                </div>
                <p className="text-xs text-white/75 mt-1">
                  Full camera resolution, best for printing &amp; archiving.
                </p>
              </a>
            </div>
          </div>
        )}
      </dialog>

      <BackgroundMusic
        title={title}
        subtitle={subtitle}
        pauseForVideo={activePhoto?.kind === "video"}
      />
    </div>
  );
}
