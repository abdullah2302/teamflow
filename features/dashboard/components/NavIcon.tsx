import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";

import { Icon } from "@/features/icons/Icon";

export function NavIcon({
  icon,
  className = "size-5",
}: {
  icon: IconDefinition;
  className?: string;
}) {
  return <Icon icon={icon} className={className} />;
}
