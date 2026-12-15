/** URL of a product photo, or null. The version stops browsers showing an old photo. */
export function photoUrl(p: { id: number; photoUpdatedAt?: Date | string | null }) {
  return p.photoUpdatedAt ? `/api/products/${p.id}/photo?v=${new Date(p.photoUpdatedAt).getTime()}` : null;
}

/** Biggest photo we store (as a data URL), after the browser shrinks it. */
export const MAX_PHOTO_CHARS = 600_000;
