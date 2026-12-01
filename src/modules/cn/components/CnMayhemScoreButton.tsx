import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";

import { Button, ExternalLink } from "@/components";
import { m } from "@/i18n";
import { api, unwrap } from "@/lib/tauri";

export function CnMayhemScoreButton() {
  const open = useMutation({
    mutationFn: async () => unwrap(await api.cn.openMayhemScore()),
    retry: false,
  });
  return (
    <>
      <Button
        size="xs"
        compact
        variant="ghost"
        disabled={open.isPending}
        onClick={() => open.mutate()}
      >
        <MagnifyingGlassIcon />
        {m.cn_mayhem_score()}
      </Button>
      {open.isError && (
        <ExternalLink className="text-fine" href="https://hexdata.com.cn/matchmaking-position">
          {m.cn_mayhem_browser()}
        </ExternalLink>
      )}
    </>
  );
}
