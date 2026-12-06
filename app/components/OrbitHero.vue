<script setup lang="ts">
interface ElectronConfig {
  duration: string
  delay: string
  sizeClass: string
}

const emit = defineEmits<{
  openAbout: []
}>()

const ELECTRONS: readonly ElectronConfig[] = [
  { duration: "34s", delay: "-17s", sizeClass: "h-[11px] w-[11px]" },
  { duration: "34s", delay: "-33.66s", sizeClass: "h-[11px] w-[11px]" },
  { duration: "44s", delay: "-36.96s", sizeClass: "h-[7.5px] w-[7.5px]" },
  { duration: "44s", delay: "-14.96s", sizeClass: "h-[7.5px] w-[7.5px]" },
]
</script>

<template>
  <section class="relative w-full flex-grow min-h-[420px] overflow-hidden bg-background flex flex-col items-center justify-center">
    <!-- Dot-grid background layer -->
    <div
      class="pointer-events-none absolute inset-0 orbit-dot-grid"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-background via-background/70 to-transparent"
      aria-hidden="true"
    />

    <!-- Static Rings SVG layer (painted once, never repainted during animation) -->
    <div
      class="pointer-events-none absolute left-1/2 top-1/2 h-[1000px] w-[1200px] -translate-x-1/2 -translate-y-1/2 origin-center scale-[0.82] sm:scale-[0.92] md:scale-100"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1200 1000"
        class="h-full w-full"
      >
        <defs>
          <radialGradient
            id="title-cutout-gradient"
            cx="50%"
            cy="50%"
            r="50%"
          >
            <stop
              offset="0%"
              stop-color="black"
            />
            <stop
              offset="80%"
              stop-color="black"
            />
            <stop
              offset="100%"
              stop-color="white"
            />
          </radialGradient>

          <linearGradient
            id="top-fade-gradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              stop-color="black"
            />
            <stop
              offset="100%"
              stop-color="white"
            />
          </linearGradient>

          <linearGradient
            id="bottom-fade-gradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              stop-color="white"
            />
            <stop
              offset="100%"
              stop-color="black"
            />
          </linearGradient>

          <mask id="orbit-mask">
            <rect
              x="0"
              y="0"
              width="1200"
              height="1000"
              fill="white"
            />
            <rect
              x="0"
              y="0"
              width="1200"
              height="220"
              fill="url(#top-fade-gradient)"
            />
            <rect
              x="0"
              y="780"
              width="1200"
              height="220"
              fill="url(#bottom-fade-gradient)"
            />
            <ellipse
              cx="600"
              cy="446"
              rx="196"
              ry="68"
              fill="url(#title-cutout-gradient)"
            />
          </mask>
        </defs>

        <!-- 3 Elliptical Orbital Rings -->
        <g
          mask="url(#orbit-mask)"
          fill="none"
          stroke-width="2.6"
        >
          <!-- Orbit 3: tall nearly-vertical ellipse -->
          <ellipse
            cx="600"
            cy="500"
            rx="102"
            ry="440"
            transform="rotate(-15.5 600 500)"
            stroke="hsl(var(--orbit-stroke-secondary))"
          />
          <!-- Orbit 2: diagonal top-left to bottom-right -->
          <ellipse
            cx="600"
            cy="500"
            rx="440"
            ry="110"
            transform="rotate(33.5 600 500)"
            stroke="hsl(var(--orbit-stroke-secondary))"
          />
          <!-- Orbit 1: wide horizontal-tilted ellipse -->
          <ellipse
            cx="600"
            cy="500"
            rx="420"
            ry="144"
            transform="rotate(-16 600 500)"
            stroke="hsl(var(--orbit-stroke))"
          />
        </g>
      </svg>
    </div>

    <!-- Pure-CSS GPU-composited Electrons Overlay -->
    <div
      class="pointer-events-none absolute left-1/2 top-1/2 h-[1000px] w-[1200px] -translate-x-1/2 -translate-y-1/2 origin-center scale-[0.82] sm:scale-[0.92] md:scale-100"
      aria-hidden="true"
    >
      <div class="orbit-plane">
        <div
          v-for="(electron, index) in ELECTRONS"
          :key="index"
          class="orbit-electron"
          :class="electron.sizeClass"
          :style="{
            animationDuration: electron.duration,
            animationDelay: electron.delay,
          }"
        />
      </div>
    </div>

    <!-- Foreground Hero Content -->
    <div class="relative z-10 mx-auto w-full flex flex-col items-center justify-center text-center px-4 pt-6 sm:pt-0">
      <h1 class="text-5xl sm:text-6xl md:text-[4.5rem] font-bold tracking-tight leading-none text-foreground select-none">
        EX<sup class="relative -top-[0.42em] mx-[0.03em] text-[0.58em] font-bold text-[hsl(var(--brand-accent))]">2</sup>Physik
      </h1>

      <div class="mt-8 sm:mt-14 md:mt-16 flex w-full max-w-md flex-col items-center justify-center gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:gap-3.5">
        <NuxtLink
          to="/experiments/mine"
          class="w-full sm:w-auto"
        >
          <Button
            variant="outline"
            size="lg"
            class="h-11 w-full sm:w-[186px] md:w-[196px] rounded-lg border-neutral-400/80 bg-background px-5 text-sm font-medium text-foreground hover:bg-accent dark:border-neutral-500/80 dark:bg-background dark:hover:border-neutral-400 dark:hover:bg-accent"
          >
            Versuch erstellen
          </Button>
        </NuxtLink>
        <NuxtLink
          to="/experiments"
          class="w-full sm:w-auto"
        >
          <Button
            variant="outline"
            size="lg"
            class="h-11 w-full sm:w-[186px] md:w-[196px] rounded-lg border-neutral-400/80 bg-background px-5 text-sm font-medium text-foreground hover:bg-accent dark:border-neutral-500/80 dark:bg-background dark:hover:border-neutral-400 dark:hover:bg-accent"
          >
            Versuche durchsuchen
          </Button>
        </NuxtLink>
        <Button
          type="button"
          variant="outline"
          size="lg"
          class="h-11 w-full sm:w-[186px] md:w-[196px] rounded-lg border-neutral-400/80 bg-background px-5 text-sm font-medium text-foreground hover:bg-accent dark:border-neutral-500/80 dark:bg-background dark:hover:border-neutral-400 dark:hover:bg-accent"
          @click="emit('openAbout')"
        >
          Über diese Webseite
        </Button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.orbit-dot-grid {
  background-image: radial-gradient(circle, hsl(var(--orbit-dot-grid)) 1.15px, transparent 1.15px);
  background-size: 26px 26px;
  background-position: center center;
}

.orbit-plane {
  position: absolute;
  left: 600px;
  top: 500px;
  width: 0;
  height: 0;
  transform: rotate(-16deg);
}

.orbit-electron {
  position: absolute;
  left: 0;
  top: 0;
  border-radius: 9999px;
  background-color: hsl(var(--orbit-particle));
  box-shadow: 0 0 10px 2px hsl(var(--orbit-particle-glow));
  offset-path: path("M 420 0 A 420 144 0 1 1 -420 0 A 420 144 0 1 1 420 0 Z");
  offset-rotate: 0deg;
  offset-anchor: center;
  will-change: offset-distance, transform, opacity;
  animation-name: orbit-travel;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}

@keyframes orbit-travel {
  0% {
    offset-distance: 0%;
    transform: scale(1);
    opacity: 0.92;
  }
  25% {
    offset-distance: 25%;
    transform: scale(1.08);
    opacity: 1;
  }
  50% {
    offset-distance: 50%;
    transform: scale(1);
    opacity: 0.92;
  }
  75% {
    offset-distance: 75%;
    transform: scale(0.88);
    opacity: 0.8;
  }
  100% {
    offset-distance: 100%;
    transform: scale(1);
    opacity: 0.92;
  }
}

@media (prefers-reduced-motion: reduce) {
  .orbit-electron {
    animation-play-state: paused;
  }
}
</style>
