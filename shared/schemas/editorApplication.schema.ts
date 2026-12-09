import { z } from "zod"

export const EDITOR_APPLICATION_MOTIVATION_MIN = 20
export const EDITOR_APPLICATION_MOTIVATION_MAX = 2000

export const applicationTypes = ["EDITOR", "REVIEWER"] as const

export const applicationTypeLabels: Record<typeof applicationTypes[number], string> = {
  EDITOR: "Editor",
  REVIEWER: "Reviewer",
}

export const editorApplicationSchema = z.object({
  type: z.enum(applicationTypes).default("EDITOR"),
  motivation: z.string()
    .trim()
    .min(EDITOR_APPLICATION_MOTIVATION_MIN, `Die Begründung muss mindestens ${EDITOR_APPLICATION_MOTIVATION_MIN} Zeichen lang sein`)
    .max(EDITOR_APPLICATION_MOTIVATION_MAX, `Die Begründung darf höchstens ${EDITOR_APPLICATION_MOTIVATION_MAX} Zeichen lang sein`),
})

export const editorApplicationDecisionSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
})
