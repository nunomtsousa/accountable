import type { Deal } from "@/api/types";
import { stageLabel, type Stage } from "@/features/deals/stages";

/** DL-3: the box matches name, organization, main contact and stage. */
export function dealSearchText(d: Deal) {
  return [d.name, d.organization?.name, d.main_contact?.name, stageLabel(d.stage as Stage)];
}
