/**
 * Formats the roles of a user for display: "User", "Reviewer", "Editor", "Reviewer, Editor" or "Admin".
 */
export default function formatRoles(user: { role: string, isReviewer?: boolean | null }): string {
  if (user.role === "ADMIN") return "Admin"
  if (user.role === "EDITOR") return user.isReviewer ? "Reviewer, Editor" : "Editor"
  return user.isReviewer ? "Reviewer" : "User"
}
