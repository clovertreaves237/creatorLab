import { MobiusLoader } from "@/components/ui/MobiusLoader";
import { getT } from "@/lib/i18n/server";

export default async function MainLoading() {
  const t = await getT();
  return (
    <div className="flex-1 w-full min-h-[60vh] flex flex-col items-center justify-center p-6">
      <MobiusLoader
        variant="general"
        size="lg"
        label={t("Loading...")}
        sublabel={t("Synchronizing curated intelligence")}
      />
    </div>
  );
}
