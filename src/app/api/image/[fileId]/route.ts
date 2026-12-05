import { NextRequest, NextResponse } from "next/server";

const FILE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3/files";

const SIZE_WIDTH_MAP: Record<string, number> = {
  thumb: 600,
  medium: 1400,
  web: 1600,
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
  const requestedName =
    searchParams.get("name")?.replace(/[^\w.\- ]+/g, "_") || `${fileId}.jpg`;

  try {
    let mediaResponse: Response | null = null;

    // Use Drive's resized thumbnail CDN for grid/lightbox previews and Web-size downloads
    if ((!isDownload || size === "web") && size in SIZE_WIDTH_MAP) {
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
          const sizedUrl = meta.thumbnailLink.replace(
            /=s\d+$/,
            `=w${SIZE_WIDTH_MAP[size]}`
          );
          const thumbRes = await fetch(sizedUrl);
          if (thumbRes.ok) {
            mediaResponse = thumbRes;
          }
        }
      }
    }

    // Fallback or full-resolution download / video streaming via alt=media
    if (!mediaResponse) {
      const mediaUrl = `${DRIVE_API_BASE}/${fileId}?alt=media&key=${encodeURIComponent(apiKey)}&supportsAllDrives=true`;
      const upstreamHeaders: HeadersInit = {};
      const rangeHeader = request.headers.get("range");
      if (rangeHeader && !isDownload) {
        upstreamHeaders["Range"] = rangeHeader;
      }
      mediaResponse = await fetch(mediaUrl, { headers: upstreamHeaders });
    }

    if (!mediaResponse.ok || !mediaResponse.body) {
      return NextResponse.json(
        { error: "Unable to fetch media from Google Drive" },
        { status: mediaResponse.status || 502 }
      );
    }

    const headers = new Headers();
    headers.set(
      "Content-Type",
      mediaResponse.headers.get("content-type") || "application/octet-stream"
    );

    const contentLength = mediaResponse.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);

    const contentRange = mediaResponse.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);

    const acceptRanges = mediaResponse.headers.get("accept-ranges");
    if (acceptRanges) headers.set("Accept-Ranges", acceptRanges);

    headers.set(
      "Cache-Control",
      "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400"
    );

    if (isDownload) {
      headers.set("Content-Disposition", `attachment; filename="${requestedName}"`);
    }

    return new NextResponse(mediaResponse.body, {
      status: mediaResponse.status === 206 ? 206 : 200,
      headers,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to proxy media from Google Drive" },
      { status: 502 }
    );
  }
}
