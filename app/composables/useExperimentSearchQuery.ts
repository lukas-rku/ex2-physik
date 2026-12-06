export function useExperimentSearchQuery() {
  return useState<string>("experiment-search-query", () => "")
}
