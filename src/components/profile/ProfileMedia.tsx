"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { recordUpload } from "@/lib/uploads/record";
import { AvatarCropper } from "./AvatarCropper";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/** Tells the navbar and the Creator Engine to reload the picture and name. */
export function announceProfileChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("creatorlab:profile-updated"));
}

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Uploads to profile-media/<user id>/<kind>-<time>.<ext> and saves the public URL on the profile. */
async function uploadAndSave(kind: "avatar" | "cover", file: File, previousUrl: string | null = null): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("Use a JPG, PNG or WebP image.");
  if (file.size > MAX_BYTES) throw new Error("The image must be 5 MB or smaller.");
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${user.id}/${kind}-${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage.from("profile-media").upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) {
    throw new Error(
      /bucket/i.test(upErr.message) ? "Picture storage is not set up yet. Ask an admin to run the latest database update." : upErr.message
    );
  }
  const url = supabase.storage.from("profile-media").getPublicUrl(path).data.publicUrl;
  await recordUpload({ bucket: "profile-media", path, publicUrl: url, kind, file });
  const res = await fetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mediaOnly: true, [kind === "avatar" ? "avatarUrl" : "coverUrl"]: url }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Could not save the picture.");
  await removeOldFile(previousUrl, user.id);
  return url;
}

/** Deletes the replaced picture from storage (only inside this person's own folder; best effort). */
async function removeOldFile(url: string | null, userId?: string) {
  if (!url) return;
  try {
    const supabase = createClient();
    const uid = userId || (await supabase.auth.getUser()).data.user?.id;
    const marker = `/storage/v1/object/public/profile-media/${uid}/`;
    const at = uid ? url.indexOf(marker) : -1;
    if (at < 0) return;
    const path = `${uid}/${decodeURIComponent(url.slice(at + marker.length).split("?")[0])}`;
    await supabase.storage.from("profile-media").remove([path]);
  } catch {
    /* the old file stays; nothing else depends on it */
  }
}

async function clearMedia(kind: "avatar" | "cover", previousUrl: string | null = null) {
  const res = await fetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mediaOnly: true, [kind === "avatar" ? "avatarUrl" : "coverUrl"]: null }),
  });
  if (!res.ok) throw new Error("Could not remove the picture.");
  await removeOldFile(previousUrl);
}

function useUpload(kind: "avatar" | "cover", onChange: (url: string | null) => void, currentUrl: string | null = null) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Profile pictures are cropped and resized first (AvatarCropper); covers upload as they are
  const [toCrop, setToCrop] = useState<File | null>(null);
  const pick = () => input.current?.click();
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!TYPES.includes(file.type)) return setError("Use a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return setError("The image must be 5 MB or smaller.");
    if (kind === "avatar") return setToCrop(file);
    setBusy(true);
    try {
      onChange(await uploadAndSave(kind, file, currentUrl));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await clearMedia(kind, currentUrl);
      onChange(null);
      if (kind === "avatar") announceProfileChange();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const fileInput = (
    <>
      <input ref={input} type="file" accept={TYPES.join(",")} className="hidden" onChange={onFile} />
      {toCrop && (
        <AvatarCropper
          file={toCrop}
          onCancel={() => setToCrop(null)}
          onDone={async (cropped) => {
            const url = await uploadAndSave(kind, cropped, currentUrl);
            setToCrop(null);
            onChange(url);
            announceProfileChange();
          }}
        />
      )}
    </>
  );
  return { pick, remove, busy, error, fileInput };
}

/** Cover picture across the top of the profile card. */
export function ProfileCover({ url, onChange }: { url: string | null; onChange: (url: string | null) => void }) {
  const { t, tx } = useLanguage();
  const up = useUpload("cover", onChange, url);
  return (
    <div className="relative -mx-6 -mt-6 mb-6 h-32 overflow-hidden border-b-2 border-ink sm:-mx-8 sm:-mt-8 sm:h-44">
      {url ? (
        <img src={url} alt={t("Cover")} className="h-full w-full object-cover" />
      ) : (
        <div className="paper-grid h-full w-full bg-paper-deep" />
      )}
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button type="button" onClick={up.pick} disabled={up.busy} className="sk-btn bg-white px-3 py-1.5 text-xs">
          {up.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
          {url ? t("Change cover") : t("Add cover picture")}
        </button>
        {url && (
          <button type="button" onClick={up.remove} disabled={up.busy} className="sk-btn bg-white px-2 py-1.5 text-xs" title={t("Remove cover")}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {up.error && <p className="absolute bottom-3 left-3 rounded bg-white px-2 py-1 text-xs text-red-700">{tx(up.error)}</p>}
      {up.fileInput}
    </div>
  );
}

/** Profile picture (falls back to initials) with a change button. */
export function ProfileAvatar({ url, initials, onChange }: { url: string | null; initials: string; onChange: (url: string | null) => void }) {
  const { t, tx } = useLanguage();
  const up = useUpload("avatar", onChange, url);
  return (
    <div className="relative shrink-0">
      <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-2 border-ink bg-ink text-xl font-black text-white sm:h-20 sm:w-20 sm:text-2xl">
        {url ? <img src={url} alt={t("Profile")} className="h-full w-full object-cover" /> : <span>{initials}</span>}
      </div>
      <button
        type="button"
        onClick={up.pick}
        disabled={up.busy}
        title={url ? t("Change profile picture") : t("Add a profile picture")}
        className="absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-white text-ink hover:bg-hl-yellow"
      >
        {up.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
      </button>
      {url && (
        <button type="button" onClick={up.remove} disabled={up.busy} className="mt-3 block text-[11px] text-pencil hover:text-ink hover:underline">
          {t("Remove photo")}
        </button>
      )}
      {up.error && <p className="mt-2 max-w-[10rem] text-[11px] text-red-700">{tx(up.error)}</p>}
      {up.fileInput}
    </div>
  );
}
