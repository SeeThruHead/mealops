import type { ReactNode } from "react"
import * as AsyncResult from "effect/unstable/reactivity/AsyncResult"
import { ErrorState, LoadingState } from "@mealops/ui"

/**
 * Result boundary: every screen renders through this so loading and failure
 * look identical everywhere. Success renders children with the value; waiting
 * renders skeletons; failure renders ErrorState with retry.
 */
export function Query<A, E>({
  result,
  onRetry,
  rows,
  children
}: {
  result: AsyncResult.AsyncResult<A, E>
  onRetry?: () => void
  rows?: number
  children: (value: A) => ReactNode
}) {
  if (AsyncResult.isSuccess(result)) return <>{children(result.value)}</>
  if (AsyncResult.isFailure(result)) {
    return (
      <ErrorState
        detail={String(result.cause).slice(0, 200)}
        onRetry={onRetry}
      />
    )
  }
  return <LoadingState rows={rows} />
}
