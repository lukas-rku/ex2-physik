<script lang="ts" setup>
import DOMPurify from "dompurify"
import { toTypedSchema } from "@vee-validate/zod"
import { useForm } from "vee-validate"

definePageMeta({
  layout: "landing",
})

const canEdit = await allows(startpageAbilities.put)

const loading = ref(false)
const open = ref(false)
const aboutOpen = ref(false)
const formSchema = toTypedSchema(startpageSchema)

const query = useRoute().query
const { data: startpage } = await useFetch("/api/startpage", { query })
const sanitizedStartpageText = computed(() => {
  const text = startpage.value?.text ?? ""
  return import.meta.client ? DOMPurify.sanitize(text) : text
})
const form = useForm({ validationSchema: formSchema, initialValues: {
  text: startpage.value?.text,
  description: startpage.value?.description,
  files: startpage.value?.files.map(file => file.id) ?? [],
} })

const openForm = (event: boolean) => {
  open.value = event
  if (event) {
    form.resetForm({
      values: {
        text: startpage.value?.text,
        description: startpage.value?.description,
        files: startpage.value?.files.map(file => file.id) ?? [],
      },
    })
  }
}

function openEditFromAbout() {
  aboutOpen.value = false
  openForm(true)
}

watch (() => startpage.value, (newStartpage) => {
  if (!open.value) {
    form.setValues({
      text: newStartpage?.text,
      description: newStartpage?.description,
      files: newStartpage?.files.map(file => file.id) ?? [],
    })
  }
})

const onSubmit = form.handleSubmit(async (values) => {
  if (loading.value) return
  loading.value = true

  startpage.value = await $fetch<Startpage>(`/api/startpage`, {
    method: "PUT",
    body: values,
    query,
  })

  open.value = false
  loading.value = false
})
</script>

<template>
  <div class="flex-grow flex flex-col">
    <OrbitHero @open-about="aboutOpen = true" />

    <Dialog v-model:open="aboutOpen">
      <DialogContent class="max-w-[700px] max-h-[85vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>
            Über diese Webseite
          </DialogTitle>
          <DialogDescription class="sr-only">
            Informationen über diese Webseite
          </DialogDescription>
        </DialogHeader>
        <div
          v-if="startpage?.text"
          class="prose dark:prose-invert max-w-none w-full"
          :innerHTML="sanitizedStartpageText"
        />
        <DialogFooter v-if="startpage && canEdit">
          <Button
            type="button"
            @click="openEditFromAbout"
          >
            Startseite Bearbeiten
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog
      v-if="startpage && canEdit"
      :open="open"
      @update:open="openForm"
    >
      <DialogContent class="max-w-[800px] max-h-full overflow-auto">
        <DialogHeader>
          <DialogTitle>
            Ändern des Dokuments
          </DialogTitle>
          <DialogDescription>
            Hier können Sie die Startseite bearbeiten.
          </DialogDescription>
        </DialogHeader>
        <form
          class="grid gap-4"
          @submit="onSubmit"
        >
          <FormField
            v-slot="{ componentField }"
            name="description"
          >
            <FormItem>
              <FormLabel>Beschreibung</FormLabel>
              <FormControl>
                <Input
                  id="description"
                  v-bind="componentField"
                  type="text"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField
            v-slot="{ componentField }"
            name="text"
          >
            <FormItem>
              <FormLabel>Inhalt</FormLabel>
              <FormControl>
                <TipTapEditor
                  id="text"
                  v-bind="componentField"
                  :show-headings="true"
                  @click.prevent
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </form>
        <DialogFooter>
          <Button
            type="submit"
            @click="onSubmit"
          >
            Speichern
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
