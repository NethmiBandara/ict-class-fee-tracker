export function friendlyDbError(message: string, fallback: string): string {
  if (/jwt|api key|service_role|password authentication/i.test(message)) {
    return fallback;
  }
  if (/student_code|already registered/i.test(message)) {
    return "That student ID is already registered.";
  }
  if (/already exists|user already/i.test(message)) {
    return "An account with that email already exists.";
  }
  if (/payments_.*period|duplicate key/i.test(message) && /period|payments/i.test(message)) {
    return "That student already has a payment for this month.";
  }
  if (/row-level security|permission denied/i.test(message)) {
    return "You are not allowed to change that.";
  }
  if (/does not exist|schema cache|PGRST202|PGRST205/i.test(message)) {
    return "The tuition tables are missing. Run the Supabase migration, then reload.";
  }
  if (
    /Display name|student ID|holiday|email address|Password/i.test(message) &&
    message.length <= 180
  ) {
    return message;
  }
  return fallback;
}
