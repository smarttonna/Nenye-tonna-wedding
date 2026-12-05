import { NextRequest, NextResponse } from "next/server";
import { fetchGalleryFromDrive } from "@/lib/drive";

function isPublicCollection(name: string): boolean {
  const trimmed = name.trim();
  return /^white\s*wedding$/i.test(trimmed) || /^videos?$/i.test(trimmed);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { pin?: string; scope?: string };
    const submittedPin = body.pin?.trim();

    if (body.scope === "collection") {
      const expectedCollectionPin = process.env.COLLECTION_PIN?.trim() || "2014";
      if (submittedPin !== expectedCollectionPin) {
        return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
      }

      const gallery = await fetchGalleryFromDrive();
      const lockedPhotos = gallery.photos.filter(
        (photo) => !isPublicCollection(photo.collection)
      );

      // Return photos in-memory only (no cookie) so page refresh always requires the password again
      return NextResponse.json({ unlocked: true, photos: lockedPhotos });
    }

    const expectedPin = process.env.GALLERY_PIN?.trim();
    if (!expectedPin) {
      return NextResponse.json({ unlocked: true });
    }

    if (submittedPin !== expectedPin) {
      return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
    }

    const response = NextResponse.json({ unlocked: true });
    response.cookies.set("gallery_unlocked", expectedPin, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
