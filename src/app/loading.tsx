import { MobiusLoader } from "@/components/ui/MobiusLoader";
import { getT } from "@/lib/i18n/server";

export default async function Loading() {
  const t = await getT();
  return (
    <div className="flex-1 w-full min-h-[70vh] flex flex-col items-center justify-center p-6 bg-paper">
      <MobiusLoader
        variant="general"
        size="lg"
        label={t("Loading CreatorLab...")}
        sublabel={t("Preparing African creator intelligence workspace")}
      />
    </div>
  );
}
