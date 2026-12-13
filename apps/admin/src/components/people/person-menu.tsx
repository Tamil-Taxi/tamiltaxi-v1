"use client";

import { BanIcon, Loader2Icon, MoreHorizontalIcon, PencilIcon, PowerOffIcon, SendIcon, ShieldCheckIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { fuelLabel, genderLabel, istDayKey, vehicleLabel } from "@/lib/format";
import { DRIVER_VEHICLE_KINDS, FUEL_TYPES, type DriverProfileInput, type FuelType, type Gender, type VehicleKind, type WorkType } from "@/lib/types";

import { deleteUserAccount, setUserBlocked, takeDriverOffline, updateDriverProfile, updateUserDetails, type ActionResult } from "@/app/(panel)/actions";

import { MessageDialog } from "./message-dialog";

/** The driver fields an admin can fix ([updateDriverProfile]). */
export interface DriverFields {
  readonly id: string;
  readonly isOnline: boolean;
  readonly vehicleKind: VehicleKind;
  readonly workType: WorkType;
  /** The vehicle record's model (without the make), and its make, year and fuel (null = not given yet). */
  readonly vehicleModel: string;
  readonly vehicleMake?: string | null;
  readonly vehicleYear?: number | null;
  readonly vehicleFuel?: FuelType | null;
  readonly vehicleColor: string;
  readonly plate: string;
  readonly upiId: string;
  readonly gender?: Gender | null;
  /** "1994-03-14T00:00:00.000Z" or null. */
  readonly dateOfBirth?: string | null;
  /** Home city (null = none yet) and the cities to choose from. */
  readonly cityId: string | null;
  readonly cities: readonly { readonly id: string; readonly name: string }[];
}

function notify(res: ActionResult): boolean {
  if (res.ok) toast.success(res.message);
  else toast.error(res.error);
  return res.ok;
}

/**
 * "More" on a person's page (driver or account): edit details (the driver page has an Edit button on its Driver and
 * Vehicle cards instead, [EditDetailsButton]), send a push, take a driver offline, block / unblock. A blocked person
 * also gets a visible Unblock button.
 */
export function PersonMenu({
  userId,
  name,
  email,
  personName,
  isBlocked,
  driver,
  isSelf = false,
  canDelete = true,
}: {
  userId: string;
  /** Display name for titles ("Selvi R" or the phone). */
  name: string;
  email: string | null;
  /** The stored name (may be empty). */
  personName: string | null;
  isBlocked: boolean;
  driver?: DriverFields;
  /** The signed-in admin's own account: no block, no delete. */
  isSelf?: boolean;
  /** Owner admins only (support admins can't delete accounts). */
  canDelete?: boolean;
}) {
  const [dialog, setDialog] = useState<"edit" | "message" | "offline" | "block" | "delete" | null>(null);
  const [isPending, startTransition] = useTransition();
  const close = () => setDialog(null);

  function unblock() {
    startTransition(async () => {
      notify(await setUserBlocked(userId, false, undefined, driver?.id));
    });
  }

  return (
    <>
      {isBlocked && !isSelf && (
        <Button variant="outline" onClick={unblock} disabled={isPending}>
          {isPending ? <Loader2Icon className="animate-spin" /> : <ShieldCheckIcon />} Unblock
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" aria-label="More actions">
            <MoreHorizontalIcon /> More
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {!driver && (
            <DropdownMenuItem onSelect={() => setDialog("edit")}>
              <PencilIcon /> Edit details
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setDialog("message")}>
            <SendIcon /> Send a push
          </DropdownMenuItem>
          {driver?.isOnline && (
            <DropdownMenuItem onSelect={() => setDialog("offline")}>
              <PowerOffIcon /> Take offline
            </DropdownMenuItem>
          )}
          {!isSelf && (
            <>
              <DropdownMenuSeparator />
              {!isBlocked && (
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog("block")}>
                  <BanIcon /> Block account
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}>
                  <Trash2Icon /> Delete account
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {dialog === "edit" && <EditDialog userId={userId} name={name} email={email} personName={personName} driver={driver} onClose={close} />}
      {dialog === "message" && (
        <MessageDialog
          userId={userId}
          driverId={driver?.id}
          name={name}
          defaultApp={driver ? "DRIVER" : "PASSENGER"}
          isOpen
          onOpenChange={(open) => !open && close()}
        />
      )}
      {dialog === "offline" && driver && <OfflineDialog userId={userId} driverId={driver.id} name={name} onClose={close} />}
      {dialog === "block" && <BlockDialog userId={userId} driverId={driver?.id} name={name} onClose={close} />}
      {dialog === "delete" && <DeleteDialog userId={userId} driverId={driver?.id} name={name} onClose={close} />}
    </>
  );
}

/**
 * Edit on the driver page's Driver or Vehicle card: the same dialog as the menu's Edit details, showing only that
 * card's fields.
 */
export function EditDetailsButton({
  part,
  ...props
}: {
  part: "driver" | "vehicle";
  userId: string;
  name: string;
  email: string | null;
  personName: string | null;
  driver: DriverFields;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} aria-label={part === "driver" ? "Edit the driver's details" : "Edit the vehicle"}>
        <PencilIcon /> Edit
      </Button>
      {isOpen && <EditDialog {...props} part={part} onClose={() => setOpen(false)} />}
    </>
  );
}

function EditDialog({
  userId,
  name,
  email,
  personName,
  driver,
  part,
  onClose,
}: {
  userId: string;
  name: string;
  email: string | null;
  personName: string | null;
  driver?: DriverFields;
  /** Only the Driver card's or the Vehicle card's fields (default: all). */
  part?: "driver" | "vehicle";
  onClose: () => void;
}) {
  const showPerson = part !== "vehicle";
  const showVehicle = part !== "driver";
  const [account, setAccount] = useState({ name: personName ?? "", email: email ?? "" });
  const [vehicle, setVehicle] = useState(
    driver
      ? {
          vehicleKind: driver.vehicleKind,
          workType: driver.workType,
          vehicleModel: driver.vehicleModel,
          vehicleColor: driver.vehicleColor,
          plate: driver.plate,
          upiId: driver.upiId,
          cityId: driver.cityId ?? "",
        }
      : null,
  );
  // Left empty = not given yet: the API keeps what it has (none of these can be cleared).
  const [details, setDetails] = useState({
    vehicleMake: driver?.vehicleMake ?? "",
    vehicleYear: driver?.vehicleYear ? String(driver.vehicleYear) : "",
    vehicleFuel: driver?.vehicleFuel ?? "",
    gender: driver?.gender ?? "",
    dateOfBirth: driver?.dateOfBirth?.slice(0, 10) ?? "",
  });
  const today = istDayKey();
  const yearsAgo = (n: number) => `${Number(today.slice(0, 4)) - n}${today.slice(4)}`;
  const newestYear = Number(today.slice(0, 4)) + 1;
  const [isPending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const accountChanges: { name?: string; email?: string } = {};
      if (account.name.trim() !== (personName ?? "")) accountChanges.name = account.name;
      if (account.email.trim() !== (email ?? "")) accountChanges.email = account.email;
      const driverChanges: Record<string, string | number | null> = {};
      if (driver && vehicle) {
        const { cityId, ...rest } = vehicle;
        for (const [k, v] of Object.entries(rest)) if (v !== driver[k as keyof DriverFields]) driverChanges[k] = v;
        if (cityId !== (driver.cityId ?? "")) driverChanges.cityId = cityId || null;
        const make = details.vehicleMake.trim();
        if (make && make !== (driver.vehicleMake ?? "")) driverChanges.vehicleMake = make;
        if (details.vehicleYear && Number(details.vehicleYear) !== driver.vehicleYear) driverChanges.vehicleYear = Number(details.vehicleYear);
        if (details.vehicleFuel && details.vehicleFuel !== driver.vehicleFuel) driverChanges.vehicleFuel = details.vehicleFuel;
        if (details.gender && details.gender !== driver.gender) driverChanges.gender = details.gender;
        if (details.dateOfBirth && details.dateOfBirth !== (driver.dateOfBirth?.slice(0, 10) ?? "")) driverChanges.dateOfBirth = details.dateOfBirth;
      }
      if (Object.keys(accountChanges).length === 0 && Object.keys(driverChanges).length === 0) {
        toast.message("Nothing changed");
        return;
      }
      if (Object.keys(accountChanges).length && !notify(await updateUserDetails(userId, accountChanges, driver?.id))) return;
      if (driver && Object.keys(driverChanges).length && !notify(await updateDriverProfile(driver.id, userId, driverChanges as DriverProfileInput))) return;
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <DialogHeader>
            <DialogTitle>{part === "vehicle" ? `Edit ${name}'s vehicle` : `Edit ${name}`}</DialogTitle>
            <DialogDescription>
              {part === "vehicle"
                ? "Fix the vehicle's details, e.g. a typo in the plate. Each change is kept in their history."
                : "Fix details for them, e.g. a typo in the name or UPI ID. Each change is kept in their history."}
            </DialogDescription>
          </DialogHeader>
          {showPerson && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-name">Name</Label>
                <Input id="edit-name" value={account.name} maxLength={60} onChange={(e) => setAccount((a) => ({ ...a, name: e.target.value }))} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={account.email}
                  placeholder="Optional"
                  onChange={(e) => setAccount((a) => ({ ...a, email: e.target.value }))}
                />
              </div>
            </div>
          )}
          {driver && vehicle && showPerson && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-gender">Gender</Label>
                <Select value={details.gender} onValueChange={(v) => setDetails((x) => ({ ...x, gender: v as Gender }))}>
                  <SelectTrigger id="edit-gender" className="w-full">
                    <SelectValue placeholder="Not given" />
                  </SelectTrigger>
                  <SelectContent>
                    {(["MALE", "FEMALE", "PREFER_NOT_TO_SAY"] as const).map((g) => (
                      <SelectItem key={g} value={g}>
                        {genderLabel(g)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-dob">Date of birth</Label>
                <Input
                  id="edit-dob"
                  type="date"
                  value={details.dateOfBirth}
                  min={yearsAgo(100)}
                  max={yearsAgo(18)}
                  onChange={(e) => setDetails((x) => ({ ...x, dateOfBirth: e.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-work">Works on</Label>
                <Select value={vehicle.workType} onValueChange={(v) => setVehicle((x) => x && { ...x, workType: v as WorkType })}>
                  <SelectTrigger id="edit-work" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RIDES">Rides</SelectItem>
                    <SelectItem value="DELIVERIES">Deliveries</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-city">Home city</Label>
                <Select value={vehicle.cityId || "none"} onValueChange={(v) => setVehicle((x) => x && { ...x, cityId: v === "none" ? "" : v })}>
                  <SelectTrigger id="edit-city" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No city yet</SelectItem>
                    {driver.cities.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-upi">UPI ID</Label>
                <Input id="edit-upi" value={vehicle.upiId} className="font-mono" onChange={(e) => setVehicle((x) => x && { ...x, upiId: e.target.value })} />
              </div>
            </div>
          )}
          {driver && vehicle && showVehicle && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-kind">Vehicle</Label>
                <Select value={vehicle.vehicleKind} onValueChange={(v) => setVehicle((x) => x && { ...x, vehicleKind: v as VehicleKind })} disabled={driver.isOnline}>
                  <SelectTrigger id="edit-kind" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DRIVER_VEHICLE_KINDS.map((k) => (
                      <SelectItem key={k} value={k}>
                        {vehicleLabel(k)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {driver.isOnline && <p className="text-xs text-muted-foreground">Take them offline to change the vehicle.</p>}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-make">Make</Label>
                <Input
                  id="edit-make"
                  value={details.vehicleMake}
                  maxLength={40}
                  placeholder="e.g. Maruti Suzuki"
                  onChange={(e) => setDetails((x) => ({ ...x, vehicleMake: e.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-model">Model</Label>
                <Input id="edit-model" value={vehicle.vehicleModel} maxLength={60} onChange={(e) => setVehicle((x) => x && { ...x, vehicleModel: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-year">Year</Label>
                <Input
                  id="edit-year"
                  type="number"
                  inputMode="numeric"
                  min={1980}
                  max={newestYear}
                  value={details.vehicleYear}
                  placeholder="Not given"
                  onChange={(e) => setDetails((x) => ({ ...x, vehicleYear: e.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-fuel">Fuel</Label>
                <Select value={details.vehicleFuel} onValueChange={(v) => setDetails((x) => ({ ...x, vehicleFuel: v as FuelType }))}>
                  <SelectTrigger id="edit-fuel" className="w-full">
                    <SelectValue placeholder="Not given" />
                  </SelectTrigger>
                  <SelectContent>
                    {FUEL_TYPES.map((f) => (
                      <SelectItem key={f} value={f}>
                        {fuelLabel(f)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-colour">Colour</Label>
                <Input id="edit-colour" value={vehicle.vehicleColor} maxLength={30} onChange={(e) => setVehicle((x) => x && { ...x, vehicleColor: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-plate">Plate</Label>
                <Input
                  id="edit-plate"
                  value={vehicle.plate}
                  maxLength={15}
                  className="font-mono uppercase"
                  onChange={(e) => setVehicle((x) => x && { ...x, plate: e.target.value.toUpperCase() })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2Icon className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function OfflineDialog({ userId, driverId, name, onClose }: { userId: string; driverId: string; name: string; onClose: () => void }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Take {name} offline?</DialogTitle>
          <DialogDescription>
            They stop getting requests now. A trip they are on carries on. They can go online again unless you also put
            them on hold or block them.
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
                if (notify(await takeDriverOffline(driverId, userId))) onClose();
              })
            }
          >
            {isPending ? <Loader2Icon className="animate-spin" /> : <PowerOffIcon />} Take offline
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BlockDialog({ userId, driverId, name, onClose }: { userId: string; driverId?: string; name: string; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();
  const isReasonValid = reason.trim().length >= 3 && reason.trim().length <= 200;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!isReasonValid) return;
            startTransition(async () => {
              if (notify(await setUserBlocked(userId, true, reason, driverId))) onClose();
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>Block {name}?</DialogTitle>
            <DialogDescription>
              Blocking signs them out everywhere and stops new bookings{driverId ? " and rides" : ""} until you unblock them.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="block-reason">Reason</Label>
            <Textarea
              id="block-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Repeated no-shows reported by drivers"
              rows={3}
              maxLength={200}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">{reason.trim().length}/200 · at least 3 characters</p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={!isReasonValid || isPending}>
              {isPending ? <Loader2Icon className="animate-spin" /> : <BanIcon />} Block
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Confirms DELETE /admin/users/:id: what goes, what stays, and that it can't be undone. */
function DeleteDialog({ userId, driverId, name, onClose }: { userId: string; driverId?: string; name: string; onClose: () => void }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}&apos;s account?</DialogTitle>
          <DialogDescription>
            This can&apos;t be undone. They are signed out everywhere, and their name, number, email, saved places, emergency
            contacts and identity-check details are deleted
            {driverId ? ", with their documents, photos, UPI ID and plate; they can't drive again on this account" : ""}.
            Trips stay for the records, without personal details. Their number can sign up again as a new account. Not
            possible while they are on a trip.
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
                if (notify(await deleteUserAccount(userId, driverId))) onClose();
              })
            }
          >
            {isPending ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />} Delete account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
