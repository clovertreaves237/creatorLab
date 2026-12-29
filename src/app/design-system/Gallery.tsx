"use client";

import { useState } from "react";
import { Bookmark, MessageSquare, MoreHorizontal, PenLine, Pencil, Share2, Trash2, Inbox, Play } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chips,
  EmptyState,
  Field,
  IconButton,
  Input,
  Menu,
  Modal,
  Segmented,
  Sheet,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ds";

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className="text-h3">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-small text-pencil">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const SWATCHES = [
  ["paper", "bg-paper"],
  ["paper-deep", "bg-paper-deep"],
  ["white", "bg-white"],
  ["ink", "bg-ink"],
  ["pencil", "bg-pencil"],
  ["line", "bg-line"],
  ["accent", "bg-accent"],
  ["score", "bg-score"],
  ["danger", "bg-danger"],
  ["hl-yellow", "bg-hl-yellow"],
  ["hl-sky", "bg-hl-sky"],
  ["hl-mint", "bg-hl-mint"],
  ["hl-peach", "bg-hl-peach"],
  ["hl-pink", "bg-hl-pink"],
] as const;

/** Everything in src/components/ds, with demo text only (no real users, creators or numbers). */
export function DesignSystemGallery() {
  const toast = useToast();
  const [mode, setMode] = useState<"feed" | "watch">("feed");
  const [chip, setChip] = useState("all");
  const [modal, setModal] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <p className="text-small font-bold text-pencil">CreatorLab redesign · Phase 0</p>
      <h1 className="mt-1 text-h1 sm:text-display">
        Design <span className="hl-yellow">system</span>
      </h1>
      <p className="mt-3 max-w-2xl text-body text-pencil">
        Tokens and core components for the new interface. Switch the theme in the header settings: every block below must look right in
        Sketchbook, Studio Clay and Signal Grid. Demo text only.
      </p>

      <Section title="Type scale" note="Archivo for interface and headings, Gelasio italic for the learning layer (curator notes). Body text is never under 14px on phones.">
        <div className="space-y-3">
          <p className="text-display">Display 48</p>
          <p className="text-h1">Heading 1 · 36</p>
          <p className="text-h2">Heading 2 · 28</p>
          <p className="text-h3">Heading 3 · 22</p>
          <p className="text-title">Title 18 · card titles</p>
          <p className="text-body">Body 16 · reading text and descriptions.</p>
          <p className="text-small text-pencil">Small 14 · secondary text, buttons, metadata.</p>
          <p className="text-caption text-pencil">Caption 12 · badges and timestamps only.</p>
          <p className="font-serif text-body italic text-ink">“Opens with the result first, then explains how. Copy the first three seconds.” Curator note</p>
        </div>
      </Section>

      <Section title="Colour" note="One blue accent (links, focus, brand), yellow for the learning layer, highlighter tints for tags. No gradients, no glows.">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-7">
          {SWATCHES.map(([name, cls]) => (
            <div key={name}>
              <span className={`block h-12 rounded-control border border-line ${cls}`} />
              <span className="mt-1 block text-caption text-pencil">{name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Shape, depth and spacing" note="4px grid. Radii: control, card, media (each theme sets its own). Two neutral shadow levels.">
        <div className="flex flex-wrap items-end gap-6">
          <div className="h-16 w-28 rounded-control border-2 border-ink bg-white" />
          <div className="h-20 w-32 rounded-card bg-white shadow-e1" />
          <div className="h-20 w-32 rounded-card bg-white shadow-e2" />
          <div className="aspect-video w-36 rounded-media bg-paper-deep" />
          <div className="flex items-end gap-1">
            {[1, 2, 3, 4, 6, 8, 12].map((n) => (
              <span key={n} className="block w-3 bg-accent/30" style={{ height: n * 4 }} title={`${n * 4}px`} />
            ))}
          </div>
        </div>
      </Section>

      <Section title="Buttons" note="44px default height (tap target). Primary = one per view. Highlight = the learning layer.">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="highlight">
            <PenLine className="h-4 w-4" /> Why this worked
          </Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="primary" loading>
            Saving
          </Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm">Small 36</Button>
          <Button size="md">Medium 44</Button>
          <Button size="lg" variant="primary">
            Large 52
          </Button>
          <IconButton label="Save" pressed={saved} onClick={() => setSaved((s) => !s)} variant="secondary">
            <Bookmark className="h-5 w-5" fill={saved ? "currentColor" : "none"} />
          </IconButton>
          <IconButton label="Share">
            <Share2 className="h-5 w-5" />
          </IconButton>
          <Menu
            label="More actions"
            trigger={<MoreHorizontal className="h-5 w-5" />}
            items={[
              { label: "Edit", icon: <Pencil className="h-4 w-4" />, onSelect: () => toast("Edit chosen", "info") },
              { label: "Delete", icon: <Trash2 className="h-4 w-4" />, onSelect: () => toast("Delete chosen", "error"), danger: true },
            ]}
          />
        </div>
      </Section>

      <Section title="Badges and avatars">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="ink">YouTube</Badge>
          <Badge tone="neutral">TikTok</Badge>
          <Badge tone="yellow">Hook</Badge>
          <Badge tone="sky">Storytelling</Badge>
          <Badge tone="mint">Retention</Badge>
          <Badge tone="peach">Offers</Badge>
          <Badge tone="accent">+3</Badge>
          <Avatar name="Demo Creator" size="sm" />
          <Avatar name="Demo Creator" />
          <Avatar name="Demo Creator" size="lg" />
        </div>
      </Section>

      <Section title="Inputs, segmented control and chips">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Display name" hint="Shown next to your comments.">
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} placeholder="Your name" />}
          </Field>
          <Field label="Comment" error="Links are not allowed in comments.">
            {({ id, describedBy, invalid }) => <Textarea id={id} aria-describedby={describedBy} aria-invalid={invalid} defaultValue="see www.example.com" />}
          </Field>
        </div>
        <div className="mt-5 space-y-4">
          <Segmented
            label="Viewing mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "feed", label: "Feed" },
              { value: "watch", label: "Watch", icon: <Play className="h-3.5 w-3.5" /> },
            ]}
          />
          <Chips
            label="Filter videos"
            value={chip}
            onChange={setChip}
            options={[
              { value: "all", label: "All", count: 13 },
              { value: "tiktok", label: "TikTok", count: 7 },
              { value: "youtube", label: "YouTube", count: 6 },
              { value: "hook", label: "Hooks" },
              { value: "story", label: "Storytelling" },
              { value: "saved", label: "Saved" },
            ]}
          />
        </div>
      </Section>

      <Section title="Card (direction preview)" note="Video first: thumbnail, title, creator, numbers, tags, then the learning layer and one tidy action row. Demo content.">
        <Card as="article" className="max-w-md overflow-hidden">
          <div className="relative aspect-video bg-paper-deep">
            <span className="absolute bottom-2 right-2 rounded-md bg-ink px-1.5 py-0.5 text-caption font-bold text-white tabular-nums">8:42</span>
            <Badge tone="ink" className="absolute left-2 top-2">
              YouTube
            </Badge>
          </div>
          <div className="space-y-3 p-4">
            <h3 className="line-clamp-2 text-title">Demo title: how one opening line kept viewers watching to the end</h3>
            <div className="flex items-center gap-2.5">
              <Avatar name="Demo Creator" size="sm" />
              <p className="min-w-0 truncate text-small">
                <span className="font-bold text-ink">Demo Creator</span> <span className="text-pencil">· 21.3K followers</span>
              </p>
            </div>
            <p className="text-small text-pencil tabular-nums">1.9M views · 84.2K likes</p>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="yellow">Hook</Badge>
              <Badge tone="sky">Storytelling</Badge>
              <Badge tone="neutral">+2</Badge>
            </div>
            <p className="rounded-control bg-hl-yellow/50 px-3 py-2 font-serif text-small italic text-ink">Why it’s here: demo curator note, one line.</p>
            <div className="flex items-center gap-1">
              <Button variant="highlight" className="flex-1">
                <PenLine className="h-4 w-4" /> Why this worked
              </Button>
              <IconButton label="Save">
                <Bookmark className="h-5 w-5" />
              </IconButton>
              <IconButton label="Comment">
                <MessageSquare className="h-5 w-5" />
              </IconButton>
              <IconButton label="Share">
                <Share2 className="h-5 w-5" />
              </IconButton>
            </div>
          </div>
        </Card>
      </Section>

      <Section title="Loading and empty states" note="Skeletons take the final size so nothing jumps.">
        <div className="grid gap-6 sm:grid-cols-2">
          <Card className="overflow-hidden">
            <Skeleton className="aspect-video w-full rounded-none" />
            <div className="space-y-2.5 p-4">
              <Skeleton className="h-5 w-5/6" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-11 w-full" />
            </div>
          </Card>
          <Card>
            <EmptyState icon={<Inbox className="h-6 w-6" />} title="Nothing saved yet" body="Tap the bookmark on any video to keep it here." action={<Button variant="primary">Browse videos</Button>} />
          </Card>
        </div>
      </Section>

      <Section title="Windows, sheets and toasts" note="Close with X, tap outside, Escape or Back; the sheet also swipes down on phones. Sheets are side panels on wide screens.">
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setModal(true)}>Open window</Button>
          <Button onClick={() => setSheet(true)}>Open sheet</Button>
          <Button onClick={() => toast("Link copied")}>Toast</Button>
          <Button onClick={() => toast("Now viewing Branding & Marketing", "info")}>Info toast</Button>
        </div>
        <Modal open={modal} onClose={() => setModal(false)} title="Demo window" footer={<Button variant="primary" onClick={() => setModal(false)}>Done</Button>}>
          <p className="text-body text-pencil">A centred window on wide screens, rising from the bottom on phones.</p>
        </Modal>
        <Sheet open={sheet} onClose={() => setSheet(false)} title="Discussion (demo)">
          <p className="text-body text-pencil">Comments and “Why this worked” will open here without leaving the video.</p>
        </Sheet>
      </Section>
    </div>
  );
}
