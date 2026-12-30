import { Chip } from "@/components/ui/Chip";
import { STAGE_STYLE, type Stage } from "@/features/deals/stages";

export function StageChip({ stage }: { stage: Stage }) {
  const style = STAGE_STYLE[stage];
  return (
    <Chip color={style.text} background={style.tint} dot={style.fill}>
      {style.label}
    </Chip>
  );
}
