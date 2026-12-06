<script lang="ts" setup>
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
  <div v-if="startpage">
    <div
      v-if="startpage?.files[0]?.path"
    >
      <NuxtPicture
        format="webp,avif"
        width="100vw"
        fit="cover"
        :src="startpage!.files[0]!.path"
        alt="Hintergrundbild"
        :img-attrs="{ class: 'absolute top-[65px] left-0 w-full h-96 object-cover' }"
      />
      <div class="h-96" />
    </div>
    <div class="py-8 text-center">
      <h3 class="mb-4 text-3xl font-semibold md:mb-5 md:text-4xl">
        <span class="font-bold">EX</span><span class="text-accent">2</span><span class="font-bold">Physik</span>
      </h3>
      <p class="text-lg text-muted-foreground md:text-xl">
        {{ startpage?.description }}
      </p>
      <div class="mt-8 flex w-full flex-col-reverse justify-center gap-3 md:w-auto md:flex-row">
        <NuxtLink to="/experiments/mine">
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
