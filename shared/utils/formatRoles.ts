/**
 * Formats the roles of a user for display, e.g. "Editor, Reviewer".
 * The reviewer role is independent of the user role, a plain user who is reviewer is shown as "Reviewer".
 */
export default function formatRoles(user: { role: string, isReviewer?: boolean | null }): string {
  const roles: string[] = []
  if (user.role !== "USER" || !user.isReviewer) {
    roles.push(capitalizeFirstLetter(user.role))
  }
  if (user.isReviewer) {
    roles.push("Reviewer")
  }
  return roles.join(", ")
}
