import { createFileRoute } from "@tanstack/react-router";

import { CnClientGuide } from "@/modules/cn";

export const Route = createFileRoute("/cn-guide")({
  component: CnClientGuide,
});
