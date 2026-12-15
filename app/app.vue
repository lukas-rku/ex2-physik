<script lang="ts" setup>
const appName = useRuntimeConfig().public.appName

useHead({
  titleTemplate: (pageTitle?: string) => pageTitle ? `${pageTitle} | ${appName}` : appName,
  link: [
    { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
    { rel: "apple-touch-icon-precomposed", href: "/apple-touch-icon-precomposed.png", sizes: "180x180" },
  ],
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
