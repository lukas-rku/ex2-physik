import type { ExperimentList, UserDetail } from "~~/shared/types"

// selects the fields that should be able to influence the authorization
type User = Pick<UserDetail, "id" | "role" | "isReviewer" | "emailVerified">
type Experiment = Pick<ExperimentList, "userId" | "status">
type File = { createdById: string | null }
type ExperimentFile = { experimentSection: { experiment: Experiment } }
type UserFile = { userId: string | null }
type Comment = { userId: string | null, experiment: { userId: string | null } | null }

type CRUD<T> = {
  getAll?: Ability<[]> // warning: logic often is in db request instead
  post?: Ability<[]>
  get?: Ability<[T]>
  put?: Ability<[T]>
  delete?: Ability<[T]>
}

function notNull<T>(a: T | null) {
  return a !== null
}
const isAdmin = (user: UserDetail | null) => notNull(user) && user.role === "ADMIN"
const minEditor = (user: User | null) => notNull(user) && (user.role === "EDITOR" || user.role === "ADMIN")
const verified = (user: User | null) => notNull(user) && user.emailVerified
const everyone = defineAbility(_ => true)
function userId<T>(extractUserId: (t: T) => string | null) {
  return defineAbility((user, t: T) => user?.id === extractUserId(t))
}
function adminOrUserId<T>(extractUserId: (t: T) => string | null): Ability<[T]> {
  return defineAbility((user, t: T) => isAdmin(user) || user?.id === extractUserId(t))
}
function editorOrUserId<T>(extractUserId: (t: T) => string | null): Ability<[T]> {
  return defineAbility((user, t: T) => minEditor(user) || user?.id === extractUserId(t))
}

const isAdminCRUD = {
  getAll: isAdmin,
  get: isAdmin,
  put: isAdmin,
  delete: isAdmin,
  post: isAdmin,
} satisfies CRUD<never>

const everyoneSeeAdminEditCRUD = {
  getAll: everyone,
  get: everyone,
  put: isAdmin,
  delete: isAdmin,
  post: isAdmin,
} satisfies CRUD<never>

export const userAbilities = isAdminCRUD

/** Abilities for legal */
export const legalAbilities = everyoneSeeAdminEditCRUD

/** Abilities for startpage */
export const startpageAbilities = everyoneSeeAdminEditCRUD

/** Abilities for experimentAttributes */
export const experimentAttributeAbilities = everyoneSeeAdminEditCRUD

/** Abilities for experimentAttributeValues */
export const experimentAttributeValueAbilities = everyoneSeeAdminEditCRUD

/** Abilities for experimentComments */
export const experimentCommentAbilities = {
  getAll: everyone,
  // Verified admins can still post moderation notices in a locked discussion.
  post: ((user, experiment) => verified(user) && (isAdmin(user) || experiment.commentsEnabled)) satisfies Ability<[{ commentsEnabled: boolean }]>,
  vote: ((user, experiment) => verified(user) && experiment.commentsEnabled) satisfies Ability<[{ commentsEnabled: boolean }]>,
  delete: ((user, comment) =>
    notNull(user) && (
      minEditor(user)
      || user.id === comment.experiment?.userId
      || user.id === comment.userId
    )
  ) satisfies Ability<[Comment]>,
  enable: editorOrUserId(e => e.userId) satisfies Ability<[Experiment]>,
}

/** Abilities for experimentSections */
export const experimentSectionAbilities = everyoneSeeAdminEditCRUD

/** Abilities for editor applications */
export const editorApplicationAbilities = {
  getAll: isAdmin,
  put: isAdmin,
  // only verified users without an elevated role can apply as editor
  post: (user: User | null) => notNull(user) && user.emailVerified && user.role === "USER",
  // verified users who are not yet reviewer can apply as reviewer (editors too, as both roles can be combined)
  postReviewer: (user: User | null) => notNull(user) && user.emailVerified && !user.isReviewer && user.role !== "ADMIN",
  getOwn: notNull,
} satisfies CRUD<never>
& { postReviewer?: Ability<[]>, getOwn?: Ability<[]> }

/** Abilities for experiments */
const canEditExperiment = adminOrUserId<Experiment>(experiment => experiment.userId)
export const experimentAbilities = {
  get: (user, experiment) =>
    experiment.status === "PUBLISHED"
    || canEditExperiment(user, experiment)
    || (minEditor(user) && experiment.status === "IN_REVIEW"),
  put: canEditExperiment,
  post: verified,
  listOwn: notNull,
  review: minEditor,
  rate: verified,
  report: verified,
  delete: adminOrUserId(experiment => experiment.userId),
} satisfies CRUD<Experiment>
& { listOwn?: Ability<[]> }
& { review?: Ability<[]> }
& { rate?: Ability<[]> }
& { report?: Ability<[]> }

/** Abilities for files */
export const fileAbilities = {
  post: verified,
  delete: userId(file => file.createdById),
} satisfies CRUD<File>

/** Abilities for experimentFiles */
export const experimentFileAbilities = {
  post: (
    experimentAbilities.put
  ) satisfies Ability<[Experiment]>,
  put: (
    (user, expFile) => experimentAbilities.put(user, expFile.experimentSection.experiment)
  ) satisfies Ability<[ExperimentFile]>,
  get: (
    (user, expFile) => experimentAbilities.get(user, expFile.experimentSection.experiment)
  ) satisfies Ability<[ExperimentFile]>,
}

/** Abilities for userFiles */
export const userFileAbilities = {
  post: userId(file => file.createdById) satisfies Ability<[File]>,
  delete: userId(userFile => userFile.userId) satisfies Ability<[UserFile]>,
}
