export interface DbErrorLike {
  code?: string;
  message?: string;
}

export const NO_PERMISSION = "You do not have permission to do that.";

/**
 * Turns database errors into safe, human messages. Raw database text is NEVER shown to users
 * (it can reveal table names and internals).
 */
export function mapDbError(err: DbErrorLike | null | undefined, context?: "slug" | "tax_rate_delete"): string {
  switch (err?.code) {
    case "23505":
      return context === "slug" ? "That web address is already taken. Try another." : "That value already exists.";
    case "23503":
      return context === "tax_rate_delete"
        ? "This rate is in use (by menu items or as the default). Deactivate it instead of deleting."
        : "That choice is not valid for this restaurant.";
    case "23514":
      return "Some values are not allowed. Please check the form.";
    case "42501":
      return NO_PERMISSION;
    case "54000":
      return "You have reached the limit of restaurants for this account.";
    case "22P02":
      return "Invalid value.";
    default:
      return "Something went wrong. Please try again.";
  }
}
