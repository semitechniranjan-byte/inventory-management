import { revalidateTag, unstable_cache } from "next/cache";
import { getAlertCount } from "./inventory";
import { getSettings } from "./settings";

/** Cached for the menu badge / shop name – refreshed whenever data changes. */
export const getAlertCountCached = unstable_cache(getAlertCount, ["alert-count"], { revalidate: 60, tags: ["inventory"] });
export const getSettingsCached = unstable_cache(getSettings, ["settings"], { revalidate: 3600, tags: ["settings"] });

/** Call after any change to products, stock, sales or orders. */
export function refreshData() {
  // Pages are dynamic (they read the login cookie), so invalidating the cache tag is
  // enough: Next re-renders the current page in the same response.
  revalidateTag("inventory");
}

/** For forms that refresh the page themselves (router.refresh()): no server-side
 *  revalidation, so the action returns immediately. The menu badge refreshes within 60 s. */
export function refreshCachesOnly() {}
