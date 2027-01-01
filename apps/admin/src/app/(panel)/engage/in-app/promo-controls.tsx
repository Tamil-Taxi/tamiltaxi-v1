"use client";

import { CircleCheckIcon, Loader2Icon, PlusIcon, Trash2Icon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  DRIVER_STATUS_LABEL,
  PLACEMENT_HINT,
  POPUP_DRIVER_STATUSES,
  PROMO_IMAGE_TYPES,
  PROMO_SPOTS,
  SPOT,
  SPOT_LABEL,
  pictureSizeCheck,
  placementSize,
  promoInputError,
  type PromoSpot,
} from "@/lib/promos";
import { cn } from "@/lib/utils";

import { createPromo, deletePromo, setBannerOrder, setPromoActive } from "../../actions";

/** datetime-local (local time) → ISO, or "". */
function toIso(local: string): string {
  return local ? new Date(local).toISOString() : "";
}

type DriverStatus = (typeof POPUP_DRIVER_STATUSES)[number];

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** An on/off choice (a city, a driver status): none chosen means all. */
function Chip({ isOn, onClick, children }: { isOn: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onClick}
      className={cn(
        "h-8 rounded-md border px-2.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        isOn ? "border-coral-600 bg-coral-600 text-white" : "bg-card text-navy-700 hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

export function NewPromoButton({ nextOrder, cities }: { nextOrder: number; cities: readonly { id: string; name: string }[] }) {
  const [isOpen, setOpen] = useState(false);
  const [spot, setSpot] = useState<PromoSpot>("BANNER");
  const [title, setTitle] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  /** The chosen picture's size in pixels, read from its preview URL. */
  const [dims, setDims] = useState<{ url: string; width: number; height: number } | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [buttonLabel, setButtonLabel] = useState("");
  const [cityIds, setCityIds] = useState<string[]>([]);
  const [driverStatuses, setDriverStatuses] = useState<DriverStatus[]>([]);
  const [sortOrder, setSortOrder] = useState(String(nextOrder));
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isPending, startTransition] = useTransition();
  const { placement, app } = SPOT[spot];
  const isBanner = placement === "BANNER";
  const isPopup = placement === "POPUP";
  const input = { placement, app, title, image, linkUrl, buttonLabel, sortOrder, startsAt: toIso(startsAt), endsAt: toIso(endsAt) };
  // Shown only once the form is filled in: an empty form isn't an error yet.
  const error = title.trim() && image ? promoInputError(input) : null;
  const sizeCheck = dims && dims.url === preview ? pictureSizeCheck(placement, dims.width, dims.height) : null;

  /** The chosen file and its preview; the previous preview's object URL is released. */
  function chooseImage(file: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setImage(file);
    const url = file ? URL.createObjectURL(file) : null;
    setPreview(url);
    if (!url) return;
    const img = new window.Image();
    img.onload = () => setDims({ url, width: img.naturalWidth, height: img.naturalHeight });
    img.src = url;
  }

  function reset() {
    setSpot("BANNER");
    setTitle("");
    chooseImage(null);
    setLinkUrl("");
    setButtonLabel("");
    setCityIds([]);
    setDriverStatuses([]);
    setSortOrder(String(nextOrder));
    setStartsAt("");
    setEndsAt("");
  }

  return (
    <>
      <Button
        onClick={() => {
          setSortOrder(String(nextOrder));
          setOpen(true);
        }}
      >
        <PlusIcon /> New picture
      </Button>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (promoInputError(input)) return;
              const form = new FormData();
              form.set("placement", placement);
              form.set("app", app);
              form.set("title", title);
              form.set("image", image!);
              form.set("linkUrl", linkUrl);
              form.set("buttonLabel", buttonLabel);
              form.set("cityIds", cityIds.join(","));
              form.set("driverStatuses", driverStatuses.join(","));
              form.set("sortOrder", sortOrder);
              form.set("startsAt", input.startsAt);
              form.set("endsAt", input.endsAt);
              startTransition(async () => {
                const res = await createPromo(form);
                if (res.ok) {
                  toast.success(res.message);
                  setOpen(false);
                  reset();
                } else toast.error(res.error);
              });
            }}
          >
            <DialogHeader>
              <DialogTitle>New picture</DialogTitle>
              <DialogDescription>For the rider or the driver app. It goes live at its start time, until you hide it or it ends.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label>Where</Label>
              <Select value={spot} onValueChange={(v) => setSpot(v as PromoSpot)}>
                <SelectTrigger className="w-full" aria-label="Where">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROMO_SPOTS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {SPOT_LABEL[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isPopup && (
                <p className="text-xs text-muted-foreground">
                  Shows over Home each time the app opens, until the {app === "DRIVER" ? "driver" : "rider"} taps its button. Closing it with × hides it
                  until the next start. Never during a ride request or a trip.
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="promo-image">Picture</Label>
              <Input
                id="promo-image"
                type="file"
                accept={PROMO_IMAGE_TYPES.join(",")}
                onChange={(e) => chooseImage(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-navy-900">Make it {placementSize(placement)}.</span> {PLACEMENT_HINT[placement]} JPG,
                PNG or WebP, up to 2 MB.
              </p>
              {preview && (
                <div className={cn("relative", isBanner ? "w-full" : isPopup ? "w-44" : "w-32")}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (object URL) of the chosen file */}
                  <img
                    src={preview}
                    alt="Preview"
                    className={cn(
                      "w-full rounded-lg border bg-muted object-cover",
                      isBanner ? "aspect-[2/1]" : isPopup ? "aspect-[4/5]" : "aspect-[9/20]",
                    )}
                  />
                  {(isBanner || isPopup) && (
                    // Where the app's close button sits, so words can be kept clear of it.
                    <span
                      className={cn(
                        "absolute flex aspect-square items-center justify-center rounded-full text-white",
                        isBanner ? "top-[3.6%] right-[1.8%] w-[6%] bg-black/35" : "top-[3%] right-[3%] w-[13%] bg-black/55",
                      )}
                      title="The app's close button sits here"
                      aria-hidden
                    >
                      <XIcon className="size-3/5" />
                    </span>
                  )}
                </div>
              )}
              {sizeCheck && (
                <p className={cn("flex items-start gap-1.5 text-xs", sizeCheck.tone === "ok" ? "text-success" : "text-warning")}>
                  {sizeCheck.tone === "ok" ? (
                    <CircleCheckIcon className="mt-px size-3.5 shrink-0" aria-hidden />
                  ) : (
                    <TriangleAlertIcon className="mt-px size-3.5 shrink-0" aria-hidden />
                  )}
                  {sizeCheck.text}
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="promo-title">What it says</Label>
              <Input
                id="promo-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                placeholder={
                  isPopup
                    ? "e.g. Join the Tamil Taxi Coimbatore drivers' group"
                    : isBanner
                      ? "e.g. Drive with Tamil Taxi: zero commission"
                      : "e.g. Happy Diwali from Tamil Taxi"
                }
              />
              <p className="text-xs text-muted-foreground">Read aloud to people who use a screen reader.</p>
            </div>
            {isPopup && (
              <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
                <div className="grid gap-2">
                  <Label htmlFor="promo-button">Button</Label>
                  <Input
                    id="promo-button"
                    value={buttonLabel}
                    onChange={(e) => setButtonLabel(e.target.value)}
                    maxLength={30}
                    placeholder="e.g. குழுவில் சேர / Join now"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="popup-order">Order</Label>
                  <Input id="popup-order" type="number" min={0} max={999} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="promo-link">Link the button opens</Label>
                  <Input
                    id="promo-link"
                    type="url"
                    inputMode="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    maxLength={500}
                    placeholder="https://chat.whatsapp.com/…"
                  />
                  <p className="text-xs text-muted-foreground">A WhatsApp group or chat link opens WhatsApp; any other link opens the browser.</p>
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label>Cities</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {cities.map((c) => (
                      <Chip key={c.id} isOn={cityIds.includes(c.id)} onClick={() => setCityIds((l) => toggle(l, c.id))}>
                        {c.name}
                      </Chip>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {cityIds.length === 0
                      ? "None chosen: every city."
                      : app === "DRIVER"
                        ? "Drivers whose home city is one of these."
                        : "Riders who are in one of these cities."}
                  </p>
                </div>
                {app === "DRIVER" && (
                  <div className="grid gap-2 sm:col-span-2">
                    <Label>Drivers</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {POPUP_DRIVER_STATUSES.map((st) => (
                        <Chip key={st} isOn={driverStatuses.includes(st)} onClick={() => setDriverStatuses((l) => toggle(l, st))}>
                          {DRIVER_STATUS_LABEL[st]}
                        </Chip>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{driverStatuses.length === 0 ? "None chosen: every driver." : "Only these drivers."}</p>
                  </div>
                )}
              </div>
            )}
            {isBanner && (
              <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
                <div className="grid gap-2">
                  <Label htmlFor="promo-link">Link (optional)</Label>
                  <Input
                    id="promo-link"
                    type="url"
                    inputMode="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    maxLength={500}
                    placeholder="https://"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="promo-order">Order</Label>
                  <Input
                    id="promo-order"
                    type="number"
                    min={0}
                    max={999}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                  />
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="promo-starts">Starts (optional)</Label>
                <Input id="promo-starts" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="promo-ends">Ends (optional)</Label>
                <Input id="promo-ends" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
              </div>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={!!promoInputError(input) || isPending}>
                {isPending && <Loader2Icon className="animate-spin" />} Publish
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PromoToggle({ id, isActive, title }: { id: string; isActive: boolean; title: string }) {
  const [checked, setChecked] = useState(isActive);
  const [isPending, startTransition] = useTransition();
  return (
    <Switch
      checked={checked}
      disabled={isPending}
      aria-label={`Show “${title}”`}
      onCheckedChange={(next) => {
        setChecked(next);
        startTransition(async () => {
          const res = await setPromoActive(id, next);
          if (res.ok) toast.success(res.message);
          else {
            setChecked(!next);
            toast.error(res.error);
          }
        });
      }}
    />
  );
}

/** A banner's place in the row: saved when the field loses focus (or on Enter). */
export function BannerOrderInput({ id, sortOrder, title }: { id: string; sortOrder: number; title: string }) {
  const [value, setValue] = useState(String(sortOrder));
  const [isPending, startTransition] = useTransition();

  function save() {
    const next = Number(value);
    if (value.trim() === "" || next === sortOrder) return setValue(String(sortOrder));
    startTransition(async () => {
      const res = await setBannerOrder(id, next);
      if (res.ok) toast.success(res.message);
      else {
        setValue(String(sortOrder));
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={`order-${id}`} className="text-xs text-muted-foreground">
        Order
      </Label>
      <Input
        id={`order-${id}`}
        type="number"
        min={0}
        max={999}
        value={value}
        disabled={isPending}
        aria-label={`Order of “${title}”`}
        className="h-8 w-16"
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </div>
  );
}

export function DeletePromoButton({ id, title }: { id: string; title: string }) {
  const [isOpen, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  return (
    <>
      <Button variant="ghost" size="icon-sm" aria-label={`Delete “${title}”`} onClick={() => setOpen(true)}>
        <Trash2Icon />
      </Button>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{title}”?</DialogTitle>
            <DialogDescription>
              It leaves the app at once (a splash already on phones goes at their next start). This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  const res = await deletePromo(id);
                  if (res.ok) {
                    toast.success(res.message);
                    setOpen(false);
                  } else toast.error(res.error);
                })
              }
            >
              {isPending ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
