export function avatarUrlFor(userId: string, updatedAt: Date) {
  return `/api/avatars/${userId}?v=${updatedAt.getTime()}`;
}

// Reads the first bytes of the file, because a file name or type can be faked.
export function detectImageType(photo: Buffer) {
  const start = photo.toString("hex", 0, 8);
  if (start === "89504e470d0a1a0a") return "image/png";
  if (start.startsWith("ffd8ff")) return "image/jpeg";
  return null;
}
