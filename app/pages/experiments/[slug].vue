<script lang="ts" setup>
definePageMeta({
  layout: "wide",
})

const { data: experiment, error } = await useFetch<ExperimentDetail>(`/api/experiments/${getSlug()}`)

if (error.value?.statusCode === 401) {
  // Private experiments share this page with public ones. Resume this URL after login.
  await navigateTo(loginRoute(useRoute().fullPath), { replace: true })
} else if (error.value) {
  throw createError(error.value)
} else if (!experiment.value) {
  throw showError({ statusCode: 404, statusMessage: "Versuch nicht gefunden" })
}

useSchemaOrg([
  defineArticle({
    title: experiment.value?.name,
    description: experiment.value?.sections?.[0]?.text,
  }),
])
</script>

<template>
  <ExperimentDetail
    :experiment="experiment"
  />
</template>
