import { ExternalLinkIcon, LocateFixedIcon } from "lucide-react";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatAgo, formatDateTime } from "@/lib/format";
import { sosMapUrl } from "@/lib/safety";
import type { LastLocation } from "@/lib/types";
import { cn } from "@/lib/utils";

import { LastLocationMap, type LastLocationKind } from "./last-location-map";

const DESCRIPTION: Record<LastLocationKind, string> = {
  rider: "The rider app's map pin, to about 110 m. Kept for 30 days.",
  driver: "The driver's newest live GPS fix. Kept for 30 days.",
};

/** Where the rider or driver app last placed this person, with the time and map view. */
export function LastLocationCard({
  location,
  kind = "rider",
  className,
  mapClassName,
}: {
  location: LastLocation | null;
  kind?: LastLocationKind;
  className?: string;
  mapClassName?: string;
}) {
  const mapUrl = location ? sosMapUrl(location) : null;
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-semibold">
          <LocateFixedIcon className="size-4 text-coral-600" /> Last location
        </CardTitle>
        <CardDescription>{DESCRIPTION[kind]}</CardDescription>
        {mapUrl && (
          <CardAction>
            <a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-coral-600 hover:underline">
              Open map <ExternalLinkIcon className="size-3" />
            </a>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2.5 text-sm text-navy-900">
        {!location ? (
          <span className="text-muted-foreground">Not seen in the last 30 days.</span>
        ) : (
          <>
            <p>
              <span className="font-medium">{formatDateTime(location.at)}</span>{" "}
              <span className="text-muted-foreground">· {ago(location.at)}</span>
            </p>
            <LastLocationMap
              lat={location.lat}
              lng={location.lng}
              kind={kind}
              label={`Last seen ${formatDateTime(location.at)}`}
              className={cn("flex-1", mapClassName)}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ago(at: string): string {
  const a = formatAgo(at);
  return a === "just now" ? a : `${a} ago`;
}
