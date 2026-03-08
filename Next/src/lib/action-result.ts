import type { ZodError } from "zod";

export type ActionResult<T = undefined> = {
  status: "success" | "error";
  message: string;
  data?: T;
  fieldErrors?: Record<string, string[]>;
};

export function fromZodError<T = undefined>(error: ZodError): ActionResult<T> {
  return {
    status: "error",
    message: "Please correct the highlighted fields and try again.",
    fieldErrors: error.flatten().fieldErrors,
  };
}

export function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
