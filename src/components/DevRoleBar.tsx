// Local development only: a small bar to switch between the MJ and the player accounts of the local base.
// Renders nothing off local development (isLocalDev), before any session or database read.
import { listDevAccounts } from "@/app/actions/dev-login";
import { isLocalDev } from "@/lib/local-dev";
import { getViewer } from "@/lib/viewer";
import { DevRoleSwitch } from "./DevRoleSwitch";

export async function DevRoleBar() {
  if (!isLocalDev()) return null;
  const [accounts, viewer] = await Promise.all([listDevAccounts(), getViewer()]);
  return <DevRoleSwitch accounts={accounts} current={viewer?.email ?? null} />;
}
