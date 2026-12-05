import { NextRequest, NextResponse } from "next/server";

const FILE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3/files";

const SIZE_WIDTH_MAP: Record<string, number> = {
  thumb: 900,
  medium: 1800,
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await context.params;
  if (!FILE_ID_PATTERN.test(fileId)) {
    return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
  }

  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Google Drive API key is not configured" },
      { status: 500 }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const size = searchParams.get("size") ?? "thumb";
  const isDownload = searchParams.get("download") === "1";
  const requestedName = searchParams.get("name")?.replace(/[^\w.\- ]+/g, "_") || `${fileId}.jpg`;

  try {
    let imageResponse: Response | null = null;

    // Use Drive's resized thumbnail CDN for grid/lightbox views to keep loading fast
    if (!isDownload && size in SIZE_WIDTH_MAP) {
      const metaRes = await fetch(
        `${DRIVE_API_BASE}/${fileId}?fields=thumbnailLink,mimeType&key=${encodeURIComponent(apiKey)}&supportsAllDrives=true`,
        { next: { revalidate: 3600 } }
      );

      if (metaRes.ok) {
        const meta = (await metaRes.json()) as {
          thumbnailLink?: string;
          mimeType?: string;
        };

        if (meta.thumbnailLink) {
          const sizedUrl = meta.thumbnailLink.replace(/=s\d+$/, `=w${SIZE_WIDTH_MAP[size]}`);
          const thumbRes = await fetch(sizedUrl);
          if (thumbRes.ok) {
            imageResponse = thumbRes;
          }
        }
      }
    }

    // Fallback or full-resolution download via alt=media
    if (!imageResponse) {
      const mediaUrl = `${DRIVE_API_BASE}/${fileId}?alt=media&key=${encodeURIComponent(apiKey)}&supportsAllDrives=true`;
      imageResponse = await fetch(mediaUrl);
    }

    if (!imageResponse.ok || !imageResponse.body) {
      return NextResponse.json(
        { error: "Unable to fetch image from Google Drive" },
        { status: imageResponse.status || 502 }
      );
    }

    const headers = new Headers();
    headers.set(
      "Content-Type",
      imageResponse.headers.get("content-type") || "image/jpeg"
    );
    headers.set(
      "Cache-Control",
      "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400"
    );

    if (isDownload) {
      headers.set("Content-Disposition", `attachment; filename="${requestedName}"`);
    }

    return new NextResponse(imageResponse.body, {
      status: 200,
      headers,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to proxy image from Google Drive" },
      { status: 502 }
    );
  }
}
