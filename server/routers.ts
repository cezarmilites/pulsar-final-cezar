import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { getPulsaState, savePulsaState } from "./db";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // Pulsa 2.0 — backup em nuvem do estado por dispositivo. Públicos de
  // propósito: o app precisa funcionar offline e sincronizar quando der;
  // o cliente nunca trava se o servidor falhar.
  pulsa: router({
    getState: publicProcedure
      .input(z.object({ deviceId: z.string().min(1).max(64) }))
      .query(async ({ input }) => {
        const row = await getPulsaState(input.deviceId);
        if (!row) return null;
        return {
          data: row.data,
          updatedAt: row.updatedAt instanceof Date ? row.updatedAt.getTime() : Number(row.updatedAt) || 0,
        };
      }),
    saveState: publicProcedure
      .input(
        z.object({
          deviceId: z.string().min(1).max(64),
          data: z.string().min(1).max(2 * 1024 * 1024),
        }),
      )
      .mutation(async ({ input }) => {
        await savePulsaState({ deviceId: input.deviceId, data: input.data });
        return { success: true } as const;
      }),
  }),
});

export type AppRouter = typeof appRouter;
