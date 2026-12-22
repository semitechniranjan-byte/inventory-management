import LoginForm from "./LoginForm";
import { getSettingsCached } from "@/lib/cache";

export default async function LoginPage() {
  const { shopName } = await getSettingsCached();
  return <LoginForm shop={shopName} />;
}
