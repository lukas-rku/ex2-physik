<script setup lang="ts">
import { useToast } from "@/components/ui/toast/use-toast"
import { ROLE_REVOCATION_REASON_MAX } from "~~/shared/schemas/userRole.schema"

const { toast } = useToast()

const props = defineProps<{
  id: string
  name: string
  role: UserRole
  isReviewer: boolean
}>()

const emit = defineEmits<{
  (e: "changed", updated: { role: UserRole, isReviewer: boolean }): void
}>()

type RoleOption = "USER" | "REVIEWER" | "EDITOR" | "REVIEWER_EDITOR"

// A user can be reviewer, editor or both. Admin is not selectable and admin accounts cannot be changed.
const roleOptions: Record<RoleOption, { role: UserRole, isReviewer: boolean }> = {
  USER: { role: "USER", isReviewer: false },
  REVIEWER: { role: "USER", isReviewer: true },
  EDITOR: { role: "EDITOR", isReviewer: false },
  REVIEWER_EDITOR: { role: "EDITOR", isReviewer: true },
}

function toOption(role: UserRole, isReviewer: boolean): RoleOption {
  if (role === "EDITOR") return isReviewer ? "REVIEWER_EDITOR" : "EDITOR"
  return isReviewer ? "REVIEWER" : "USER"
}

const user = await useUser()
const canChangeRole = computed(() => user.value?.id !== props.id && props.role !== "ADMIN")

const current = ref<RoleOption>(toOption(props.role, props.isReviewer))

watch(() => [props.role, props.isReviewer] as const, ([role, isReviewer]) => {
  current.value = toOption(role, isReviewer)
})

const currentLabel = computed(() => props.role === "ADMIN" ? "Admin" : formatRoles(roleOptions[current.value]))

// Taking away the editor or reviewer role requires a reason, entered in a dialog
const pendingOption = ref<RoleOption | null>(null)
const reasonDialogOpen = computed({
  get: () => pendingOption.value !== null,
  set: (open: boolean) => {
    if (!open) pendingOption.value = null
  },
})
const reason = ref("")
const saving = ref(false)

/** The roles that are taken away when switching from the current option to the given one */
function revokedRoles(option: RoleOption): string[] {
  const from = roleOptions[current.value]
  const to = roleOptions[option]
  const revoked: string[] = []
  if (from.isReviewer && !to.isReviewer) revoked.push("Reviewer")
  if (from.role === "EDITOR" && to.role === "USER") revoked.push("Editor")
  return revoked
}

const pendingRevokedLabel = computed(() =>
  pendingOption.value ? revokedRoles(pendingOption.value).join("- und ") : "",
)

function onRoleSelected(newVal: string) {
  const option = newVal as RoleOption
  if (option === current.value) return

  if (revokedRoles(option).length > 0) {
    reason.value = ""
    pendingOption.value = option
    return
  }

  updateRole(option)
}

async function confirmRevocation() {
  const trimmed = reason.value.trim()
  if (!trimmed || !pendingOption.value) return
  const success = await updateRole(pendingOption.value, trimmed)
  if (success) {
    pendingOption.value = null
  }
}

async function updateRole(option: RoleOption, revocationReason?: string): Promise<boolean> {
  const { role, isReviewer } = roleOptions[option]
  saving.value = true
  try {
    await $fetch(`/api/users/${props.id}/role`, {
      method: "PUT",
      body: { role, isReviewer, reason: revocationReason },
    })

    current.value = option
    emit("changed", { role, isReviewer })

    toast({
      title: "Rolle geändert",
      description: `${props.name}'s Rolle wurde erfolgreich zu ${formatRoles({ role, isReviewer })} geändert.`,
      variant: "success",
    })
    return true
  } catch {
    toast({
      title: "Fehler beim Ändern der Rolle",
      description: "Die Rolle konnte nicht aktualisiert werden. Bitte versuche es erneut.",
      variant: "destructive",
    })
    return false
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="flex flex-row">
    <DropdownMenu v-if="canChangeRole">
      <DropdownMenuTrigger>
        <div class="flex flex-nowrap">
          <span>{{ currentLabel }}</span>
          <Icon
            size="1.2em"
            class="m-0.5 ml-1"
            name="heroicons:pencil"
          />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent class="w-56">
        <DropdownMenuRadioGroup
          :model-value="current"
          @update:model-value="onRoleSelected"
        >
          <DropdownMenuRadioItem
            v-for="(option, key) in roleOptions"
            :key="key"
            :value="key"
          >
            {{ formatRoles(option) }}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
    <span v-else>{{ currentLabel }}</span>

    <Dialog
      :open="reasonDialogOpen"
      @update:open="reasonDialogOpen = $event"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ pendingRevokedLabel }}-Rolle entziehen</DialogTitle>
          <DialogDescription class="text-muted-foreground">
            {{ props.name }} wird die {{ pendingRevokedLabel }}-Rolle entzogen.
            Die Begründung wird {{ props.name }} als Benachrichtigung geschickt.
          </DialogDescription>
        </DialogHeader>

        <form
          class="grid gap-4"
          @submit.prevent="confirmRevocation"
        >
          <div class="grid gap-2">
            <Label for="demotion-reason">Begründung</Label>
            <Textarea
              id="demotion-reason"
              v-model="reason"
              :placeholder="`Warum wird die ${pendingRevokedLabel}-Rolle entzogen?`"
              :maxlength="ROLE_REVOCATION_REASON_MAX"
              rows="5"
            />
            <p class="text-xs text-muted-foreground text-right">
              {{ reason.length }} / {{ ROLE_REVOCATION_REASON_MAX }}
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              :disabled="saving"
              @click="reasonDialogOpen = false"
            >
              Abbrechen
            </Button>
            <Button
              type="submit"
              variant="destructive"
              :disabled="saving || !reason.trim()"
            >
              Herabstufen
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>
