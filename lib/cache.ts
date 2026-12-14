import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { getAlertCount } from "./inventory";
import { getSettings } from "./settings";

/** Cached for the menu badge / shop name – refreshed whenever data changes. */
export const getAlertCountCached = unstable_cache(getAlertCount, ["alert-count"], { revalidate: 60, tags: ["inventory"] });
export const getSettingsCached = unstable_cache(getSettings, ["settings"], { revalidate: 3600, tags: ["settings"] });

/** Call after any change to products, stock, sales or orders. */
export function refreshData() {
  revalidateTag("inventory");
  revalidatePath("/", "layout");
}
