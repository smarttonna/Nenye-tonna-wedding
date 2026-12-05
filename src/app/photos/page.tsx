import { Suspense } from "react";
import { cookies } from "next/headers";
import { fetchGalleryFromDrive } from "@/lib/drive";
import { GalleryClient } from "@/components/GalleryClient";
import { PinGate } from "@/components/PinGate";

function isPublicCollection(name: string): boolean {
  const trimmed = name.trim();
  return /^white\s*wedding$/i.test(trimmed) || /^videos?$/i.test(trimmed);
}

async function GalleryContent() {
  const cookieStore = await cookies();
  const requiredPin = process.env.GALLERY_PIN?.trim();
  if (requiredPin) {
    const unlockedCookie = cookieStore.get("gallery_unlocked")?.value;
    if (unlockedCookie !== requiredPin) {
      return (
        <PinGate
          title={process.env.GALLERY_TITLE?.trim() || "Wedding Gallery"}
          subtitle={process.env.GALLERY_SUBTITLE?.trim() || "Private Collection"}
        />
      );
    }
  }

  const gallery = await fetchGalleryFromDrive();

  if (!gallery.configured) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6 py-16 bg-[#faf9f6]">
        <div className="max-w-lg w-full border border-stone-200 bg-white p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.25em] text-stone-500">
              Setup Required
            </p>
            <h1 className="font-serif text-3xl text-stone-900">
              Connect Your Google Drive Folder
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              Your Next.js Pixieset gallery is ready. Add your Google Drive API
              key (from project <code className="text-stone-900">nth-clone-463908-d3</code>)
              and your Google Drive Folder ID to <code className="text-stone-900">.env.local</code>.
            </p>
          </div>

          <ol className="text-sm text-stone-700 space-y-2 list-decimal list-inside">
            <li>
              Enable <strong>Google Drive API</strong> in Google Cloud Console.
            </li>
            <li>
              Create an <strong>API Key</strong> under APIs &amp; Services → Credentials.
            </li>
            <li>
              Share your unzipped Google Drive photo folder as{" "}
              <strong>Anyone with the link can view</strong> and copy its Folder ID.
            </li>
            <li>
              Set <code className="text-stone-900">GOOGLE_DRIVE_API_KEY</code> and{" "}
              <code className="text-stone-900">GOOGLE_DRIVE_FOLDER_ID</code> in{" "}
              <code className="text-stone-900">.env.local</code> and restart the server.
            </li>
          </ol>
        </div>
      </main>
    );
  }

  if (gallery.error) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6 py-16 bg-[#faf9f6]">
        <div className="max-w-lg w-full border border-red-200 bg-white p-8 space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-red-600">
            Google Drive Error
          </p>
          <h1 className="font-serif text-2xl text-stone-900">
            Could not load photos
          </h1>
          <p className="text-sm text-stone-600 break-words">{gallery.error}</p>
        </div>
      </main>
    );
  }

  const collectionPin = process.env.COLLECTION_PIN?.trim() || "2014";
  const isCollectionUnlocked =
    cookieStore.get("collection_unlocked")?.value === collectionPin;

  const lockedCollections = isCollectionUnlocked
    ? []
    : gallery.collections.filter((name) => !isPublicCollection(name));

  const visiblePhotos = isCollectionUnlocked
    ? gallery.photos
    : gallery.photos.filter((photo) => isPublicCollection(photo.collection));

  return (
    <GalleryClient
      title={gallery.title}
      subtitle={gallery.subtitle}
      collections={gallery.collections}
      photos={visiblePhotos}
      lockedCollections={lockedCollections}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-[#faf9f6] text-xs uppercase tracking-[0.25em] text-stone-500">
          Loading Gallery...
        </main>
      }
    >
      <GalleryContent />
    </Suspense>
  );
}
