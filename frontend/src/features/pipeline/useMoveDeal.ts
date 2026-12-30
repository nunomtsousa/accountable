import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import { api } from "@/api/client";
import { refreshData } from "@/api/query";
import type { Deal } from "@/api/types";
import { notify } from "@/components/ui/Toaster";
import { dealsKey } from "@/features/deals/queries";
import { STAGE_STYLE } from "@/features/deals/stages";
import { applyMove, mergeDeals, type Move, type MoveRules } from "@/features/pipeline/move";

/** A card that goes back is drawn again in its old column, which drops its focus: give it back, so a keyboard user isn't sent to the top of the page. */
function keepFocus(id: number) {
  requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    document.querySelector<HTMLElement>(`[data-rfd-draggable-id="${id}"]`)?.focus();
  });
}

interface Queue {
  /** The board as the server last confirmed it, while moves are waiting. */
  confirmed: Deal[] | null;
  /** Moves dropped but not yet saved, oldest first. The first one is the one being sent. */
  waiting: Move[];
  sending: boolean;
}

/**
 * Drops a card (P-3, P-4). The cached deals list changes first, so every figure on the board moves at
 * once; then the move is sent. Moves go one at a time, so a late reply can't overwrite a newer drop:
 * the cache is always the server's last word with the moves still waiting played on top. A failed
 * move is dropped from the queue, which puts the card back, and a message says so.
 */
export function useMoveDeal(rules: MoveRules | null) {
  const queryClient = useQueryClient();
  const queue = useRef<Queue>({ confirmed: null, waiting: [], sending: false });
  const rulesRef = useRef(rules);
  useEffect(() => {
    rulesRef.current = rules;
  }, [rules]);

  const show = useCallback(() => {
    const { confirmed, waiting } = queue.current;
    const current = rulesRef.current;
    if (!confirmed || !current) return;
    queryClient.setQueryData<Deal[]>(dealsKey, waiting.reduce((deals, move) => applyMove(deals, move, current), confirmed));
  }, [queryClient]);

  const send = useCallback(async () => {
    const state = queue.current;
    if (state.sending) return;
    state.sending = true;
    while (state.waiting.length > 0) {
      const move = state.waiting[0];
      try {
        const reply = await api.post<Deal[]>(`/deals/${move.id}/move`, { stage: move.stage, index: move.index });
        state.confirmed = mergeDeals(state.confirmed ?? [], reply);
        state.waiting.shift();
        show();
      } catch {
        state.waiting.shift();
        show();
        const deal = state.confirmed?.find((d) => d.id === move.id);
        const name = deal?.name ?? "the deal";
        const back = deal ? ` It has gone back to ${STAGE_STYLE[deal.stage].label}.` : "";
        notify.error(`Couldn’t move ${name}.${back} Try again.`);
        keepFocus(move.id);
      }
    }
    state.sending = false;
    state.confirmed = null;
    // Stage changes write timeline entries and change the dashboard, so everything is fetched again.
    await refreshData(queryClient);
  }, [queryClient, show]);

  return useCallback(
    (move: Move) => {
      const current = rulesRef.current;
      const deals = queryClient.getQueryData<Deal[]>(dealsKey);
      if (!current || !deals) return;
      if (applyMove(deals, move, current) === deals) return;
      // A refetch already on its way would bring back the board without this drop.
      void queryClient.cancelQueries({ queryKey: dealsKey });
      const state = queue.current;
      if (!state.confirmed) state.confirmed = deals;
      state.waiting.push(move);
      show();
      void send();
    },
    [queryClient, send, show],
  );
}
