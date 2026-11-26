/**
 * Shared contract for every server action in the app.
 *
 * WHY THIS EXISTS
 * ---------------
 * A server action that throws while a `revalidatePath` is pending makes
 * Next.js swallow the real cause and hand the client an opaque
 * "An error occurred in the Server Components render" digest. The user
 * sees a generic crash screen and we get nothing actionable in the logs.
 *
 * So: actions NEVER throw. They return a discriminated result and the
 * calling component surfaces `error` directly.
 *
 * `step` marks how far the action got ("auth", "validate", "insert", …)
 * which is what makes a production bug report usable.
 */

export type ActionErr = {
  ok: false;
  error: string;
  step?: string;
  details?: Record<string, unknown>;
};

/**
 * `ActionResult` is `{ ok: true } | ActionErr`.
 * `ActionResult<{ code: string }>` adds the payload to the success branch.
 */
export type ActionResult<T = void> =
  | (T extends void ? { ok: true } : { ok: true } & T)
  | ActionErr;

export function actionError(
  error: string,
  step?: string,
  details?: Record<string, unknown>,
): ActionErr {
  return { ok: false, error, step, details };
}

/**
 * Normalises anything thrown (Supabase error, TypeError, string, …) into
 * an ActionErr. Re-throws Next.js control-flow signals (redirect /
 * notFound), which are implemented as exceptions and MUST propagate.
 */
export function actionCatch(err: unknown, step = "unexpected"): ActionErr {
  const digest = (err as { digest?: string } | null)?.digest;
  if (typeof digest === "string" && digest.startsWith("NEXT_")) {
    throw err;
  }
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "Erreur inattendue";
  console.error(`[action:${step}]`, err);
  return actionError(message, step);
}
