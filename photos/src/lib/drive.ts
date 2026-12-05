export interface GalleryPhoto {
  id: string;
  name: string;
  mimeType: string;
  width: number;
  height: number;
  collection: string;
}

export interface GalleryData {
  configured: boolean;
  title: string;
  subtitle: string;
  collections: string[];
  photos: GalleryPhoto[];
  error?: string;
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3/files";
const FOLDER_MIME = "application/vnd.google-apps.folder";

async function listDriveFiles(
  query: string,
  apiKey: string,
  fields: string
): Promise<DriveFile[]> {
  const allFiles: DriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: query,
      key: apiKey,
      fields: `nextPageToken, files(${fields})`,
      pageSize: "1000",
      orderBy: "name",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });

    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const res = await fetch(`${DRIVE_API_BASE}?${params.toString()}`, {
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`Google Drive API error (${res.status}): ${detail}`);
    }

    const data = (await res.json()) as {
      nextPageToken?: string;
      files?: DriveFile[];
    };

    if (data.files) {
      allFiles.push(...data.files);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return allFiles;
}

export async function fetchGalleryFromDrive(): Promise<GalleryData> {
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  const title = process.env.GALLERY_TITLE?.trim() || "Wedding Gallery";
  const subtitle = process.env.GALLERY_SUBTITLE?.trim() || "Captured Moments";

  if (!apiKey || !folderId) {
    return {
      configured: false,
      title,
      subtitle,
      collections: [],
      photos: [],
    };
  }

  try {
    // 1. Fetch direct images in the root folder
    const rootImages = await listDriveFiles(
      `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
      apiKey,
      "id, name, mimeType, imageMediaMetadata(width, height)"
    );

    // 2. Fetch subfolders (each subfolder becomes a Pixieset-style collection tab)
    const subfolders = await listDriveFiles(
      `'${folderId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
      apiKey,
      "id, name, mimeType"
    );

    const photos: GalleryPhoto[] = rootImages.map((file) => ({
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      width: file.imageMediaMetadata?.width ?? 1600,
      height: file.imageMediaMetadata?.height ?? 1067,
      collection: subfolders.length > 0 ? "Highlights" : "All Photos",
    }));

    const collectionSet = new Set<string>();
    if (rootImages.length > 0 && subfolders.length > 0) {
      collectionSet.add("Highlights");
    }

    const subfolderResults = await Promise.all(
      subfolders.map(async (folder) => {
        const files = await listDriveFiles(
          `'${folder.id}' in parents and mimeType contains 'image/' and trashed = false`,
          apiKey,
          "id, name, mimeType, imageMediaMetadata(width, height)"
        );
        return { folderName: folder.name, files };
      })
    );

    for (const { folderName, files } of subfolderResults) {
      if (files.length > 0) {
        collectionSet.add(folderName);
      }
      for (const file of files) {
        photos.push({
          id: file.id,
          name: file.name,
          mimeType: file.mimeType,
          width: file.imageMediaMetadata?.width ?? 1600,
          height: file.imageMediaMetadata?.height ?? 1067,
          collection: folderName,
        });
      }
    }

    return {
      configured: true,
      title,
      subtitle,
      collections: Array.from(collectionSet),
      photos,
    };
  } catch (err) {
    return {
      configured: true,
      title,
      subtitle,
      collections: [],
      photos: [],
      error: err instanceof Error ? err.message : "Failed to load Google Drive gallery",
    };
  }
}
