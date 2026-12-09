<script setup lang="ts">
import { useToast } from "@/components/ui/toast/use-toast"

const { toast } = useToast()

const props = defineProps<{
  id: string
  name: string
  role: UserRole
  isReviewer: boolean
}>()

const emit = defineEmits<{
  (e: "changed", updated: { role?: UserRole, isReviewer?: boolean }): void
}>()

const user = await useUser()
const canChangeRole = computed(() => user.value?.id !== props.id)

const position = ref<UserRole>(props.role)
const reviewer = ref<boolean>(props.isReviewer)

watch(() => props.role, (newVal) => {
  position.value = newVal
})
watch(() => props.isReviewer, (newVal) => {
  reviewer.value = newVal
})

const rolesLabel = computed(() => formatRoles({ role: position.value, isReviewer: reviewer.value }))

// Demoting an editor to a user or revoking the reviewer role requires a reason, entered in a dialog
const revocation = ref<"EDITOR" | "REVIEWER" | null>(null)
const reasonDialogOpen = computed({
  get: () => revocation.value !== null,
  set: (open: boolean) => {
    if (!open) revocation.value = null
  },
})
const revokedLabel = computed(() => revocation.value === "REVIEWER" ? "Reviewer" : "Editor")
const reason = ref("")
const saving = ref(false)

function onRoleSelected(newVal: string) {
  const role = newVal as UserRole
  if (role === position.value) return

  if (position.value === "EDITOR" && role === "USER") {
    reason.value = ""
    revocation.value = "EDITOR"
    return
  }

  updateRole(role)
}

function onReviewerToggled(checked: boolean) {
  if (checked === reviewer.value) return

  if (!checked) {
    reason.value = ""
    revocation.value = "REVIEWER"
    return
  }

  updateReviewer(true)
}

async function confirmRevocation() {
  const trimmed = reason.value.trim()
  if (!trimmed) return
  const success = revocation.value === "REVIEWER"
    ? await updateReviewer(false, trimmed)
    : await updateRole("USER", trimmed)
  if (success) {
    revocation.value = null
  }
}

function showError() {
  toast({
    title: "Fehler beim Ändern der Rolle",
    description: "Die Rolle konnte nicht aktualisiert werden. Bitte versuche es erneut.",
    variant: "destructive",
  })
}

async function updateRole(role: UserRole, demotionReason?: string): Promise<boolean> {
  saving.value = true
  try {
    await $fetch(`/api/users/${props.id}/role`, {
      method: "PUT",
      body: { role, reason: demotionReason },
    })

    position.value = role
    emit("changed", { role })

    toast({
      title: "Rolle geändert",
      description: `${props.name}'s Rolle wurde erfolgreich zu ${capitalizeFirstLetter(role)} geändert.`,
      variant: "success",
    })
    return true
  } catch {
    showError()
    return false
  } finally {
    saving.value = false
  }
}

async function updateReviewer(isReviewer: boolean, revocationReason?: string): Promise<boolean> {
  saving.value = true
  try {
    await $fetch(`/api/users/${props.id}/reviewer`, {
      method: "PUT",
      body: { isReviewer, reason: revocationReason },
    })

    reviewer.value = isReviewer
    emit("changed", { isReviewer })

    toast({
      title: "Rolle geändert",
      description: isReviewer
        ? `${props.name} ist jetzt Reviewer.`
        : `${props.name} ist kein Reviewer mehr.`,
      variant: "success",
    })
    return true
  } catch {
    showError()
    return false
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="flex flex-row">
    <DropdownMenu>
      <DropdownMenuTrigger>
        <div class="flex flex-nowrap">
          <span>{{ rolesLabel }}</span>
          <Icon
            v-if="canChangeRole"
            size="1.2em"
            class="m-0.5 ml-1"
            name="heroicons:pencil"
          />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        v-if="canChangeRole"
        class="w-56"
      >
        <DropdownMenuRadioGroup
          :model-value="position"
          @update:model-value="onRoleSelected"
        >
          <DropdownMenuRadioItem value="USER">
            User
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="EDITOR">
            Editor
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="ADMIN">
            Admin
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          :checked="reviewer"
          @update:checked="onReviewerToggled"
        >
          Reviewer
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>

    <Dialog
      :open="reasonDialogOpen"
      @update:open="reasonDialogOpen = $event"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ revokedLabel }}-Rolle entziehen</DialogTitle>
          <DialogDescription class="text-muted-foreground">
            <template v-if="revocation === 'REVIEWER'">
              {{ props.name }} wird die Reviewer-Rolle entzogen.
            </template>
            <template v-else>
              {{ props.name }} wird von Editor zu User herabgestuft.
            </template>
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
              :placeholder="`Warum wird die ${revokedLabel}-Rolle entzogen?`"
              rows="5"
            />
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
              {{ revocation === 'REVIEWER' ? 'Entziehen' : 'Herabstufen' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>
