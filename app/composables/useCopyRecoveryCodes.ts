import { useToast } from "@/components/ui/toast/use-toast"

export function useCopyRecoveryCodes() {
  const { toast } = useToast()

  return async (codes: string[]) => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"))
      toast({ title: "Wiederherstellungscodes kopiert", variant: "success" })
    } catch {
      toast({
        title: "Kopieren fehlgeschlagen",
        description: "Du kannst die Codes stattdessen als .txt-Datei speichern.",
        variant: "destructive",
      })
    }
  }
}
