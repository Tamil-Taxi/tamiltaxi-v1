"use client";

import { Loader2Icon, UserCheckIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { assignDriver, unassignDriver } from "../../actions";

/** "Assign": the trip goes to this driver without a request, after staff agreed it by phone (POST /admin/trips/:id/assign). */
export function AssignDriverButton({
  tripId,
  driverId,
  driverName,
  isScheduled,
  replaces,
}: {
  tripId: string;
  driverId: string;
  driverName: string;
  isScheduled: boolean;
  /** The driver assigned now, whom this one takes over from. */
  replaces: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function assign() {
    startTransition(async () => {
      const res = await assignDriver(tripId, driverId);
      if (res.ok) {
        toast.success(`${driverName}: ${res.message}`);
        setIsOpen(false);
      } else toast.error(res.error);
    });
  }

  return (
    <>
      <Button size="sm" onClick={() => setIsOpen(true)} aria-label={`Assign ${driverName}`}>
        <UserCheckIcon /> Assign
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign {driverName}?</DialogTitle>
            <DialogDescription>
              {isScheduled
                ? "When this trip starts looking for a driver, it goes straight to them. No other driver is asked."
                : "The trip becomes theirs now, without a request to accept, and the rider sees them as the driver."}{" "}
              Assign only after the driver has agreed by phone.
              {replaces && ` This replaces ${replaces}.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={assign} disabled={isPending}>
              {isPending && <Loader2Icon className="animate-spin" />} Assign driver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Takes the assigned driver off a trip booked for later. */
export function UnassignDriverButton({ tripId }: { tripId: string }) {
  const [isPending, startTransition] = useTransition();

  function unassign() {
    startTransition(async () => {
      const res = await unassignDriver(tripId);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  }

  return (
    <Button size="sm" variant="outline" onClick={unassign} disabled={isPending}>
      {isPending && <Loader2Icon className="animate-spin" />} Remove
    </Button>
  );
}
