"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { ActionResult } from "@/lib/errors";

type Action<T> = (prev: ActionResult<T> | null, formData: FormData) => Promise<ActionResult<T> | null>;

/**
 * Wraps useActionState but submits through onSubmit, so React does not reset
 * the form when the server returns a validation error.
 */
export function useFormAction<T>(action: Action<T>) {
  const [state, dispatch, pending] = useActionState(action, null);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  };

  return { state, pending, onSubmit };
}
