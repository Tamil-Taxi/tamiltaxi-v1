import type { LucideIcon } from "lucide-react";
import { LifeBuoy, MapPin, Navigation } from "lucide-react";

export type ManualStep = {
  title: string;
  body: string;
  tip?: string;
  screen: string;
  alt: string;
};

export type ManualGuideData = {
  slug: string;
  href: string;
  appLabel: string;
  appKey: "rider" | "driver" | "both";
  icon: LucideIcon;
  title: string;
  summary: string;
  intro: string;
  previewScreen: string;
  previewAlt: string;
  steps: ManualStep[];
};

export const manualGuides: readonly ManualGuideData[] = [
  {
    slug: "book-a-trip",
    href: "/manual/book-a-trip/",
    appLabel: "Rider app",
    appKey: "rider",
    icon: MapPin,
    title: "How to book a trip",
    summary: "Search your drop, pick a ride with a locked fare, share your Ride OTP and pay your driver directly.",
    intro:
      "Book a bike, scooty, auto or cab in a few taps. You see the route and total fare before you confirm, and every rupee goes straight to your driver.",
    previewScreen: "/screens/rider-choose-ride.webp",
    previewAlt: "Tamil Taxi rider app choosing between Bike, Scooty, Auto, Mini and Sedan on Google Maps",
    steps: [
      {
        title: "Open Home and tap “Where are you going?”",
        body:
          "Your pickup defaults to your current spot — tap the location pill at the top to fine-tune it on the map. " +
          "Tap Where are you going? to enter a destination, pick a saved place like Home or Work, or choose Rental, Outstation, Parcel or Packers & Movers below.",
        screen: "/screens/manual/rider-home.webp",
        alt: "Tamil Taxi Home screen showing Google Maps, nearby drivers, Where are you going search bar, saved places and Rental, Outstation, Parcel and Packers & Movers tiles",
      },
      {
        title: "Search for your drop location",
        body:
          "Type a landmark, street or area name and tap the matching suggestion. If a spot is hard to find by name, tap Set on map to drop the pin directly.",
        tip: "Need to book for someone else from another pickup? Tap the pickup field above the drop box and search or pin their pickup spot.",
        screen: "/screens/manual/rider-search.webp",
        alt: "Plan your ride screen showing pickup at Gandhipuram and drop search results for Coimbatore International Airport",
      },
      {
        title: "Choose a vehicle with your fare locked",
        body:
          "Check the route on Google Maps, distance and estimated arrival time. Compare upfront fares across Bike, Scooty, Auto, Mini and Sedan — or pick Book Any to request the nearest auto or cab at once. " +
          "Tap ⓘ next to a fare to view the breakdown, toggle Pink Taxi (for women riders requesting a woman driver), then tap Book.",
        tip: "Tap For me in the top-right corner of the sheet if you are booking the ride for a friend or family member.",
        screen: "/screens/rider-choose-ride.webp",
        alt: "Choose a ride screen with route from Gandhipuram to Coimbatore International Airport on Google Maps and fares for Bike, Scooty, Auto, Mini and Sedan",
      },
      {
        title: "Meet your driver and share the Ride OTP",
        body:
          "Once a nearby driver accepts, track them arriving on the map and verify their name, vehicle model and number plate. " +
          "Use Call or Chat if you need to coordinate, and give them your 4-digit Ride OTP when they reach you so the trip can begin.",
        screen: "/screens/manual/rider-driver-arriving.webp",
        alt: "Driver arriving screen showing Karthik S, plate TN 37 AB 4521, Ride OTP 4829, Call, Chat and Share trip buttons",
      },
      {
        title: "Follow your ride live and stay safe",
        body:
          "Watch your live progress and arrival ETA on Google Maps throughout the trip. Tap Share trip at the top right to send a live tracking link to family, or tap the red SOS button if you ever need emergency help.",
        screen: "/screens/rider-on-trip.webp",
        alt: "Ride in progress screen showing live bike position on Google Maps, arrival ETA pill, Share trip button and red SOS button",
      },
      {
        title: "Pay your driver directly",
        body:
          "At your destination, pay the exact locked fare by scanning your driver's UPI QR code or handing over cash. Tamil Taxi takes 0% commission, so your driver keeps 100% of the fare.",
        screen: "/screens/rider-pay-driver.webp",
        alt: "Ride completed screen showing You've arrived, ₹64 fare to pay Karthik directly by cash or UPI, and the 0% commission notice",
      },
    ],
  },
  {
    slug: "accept-trips",
    href: "/manual/accept-trips/",
    appLabel: "Driver app",
    appKey: "driver",
    icon: Navigation,
    title: "How to accept trips",
    summary: "Go online, review incoming requests, verify the rider's OTP and collect 100% of every fare.",
    intro:
      "Every trip shows the fare, ₹/km rate, pickup distance and drop before you accept. Riders pay you directly by cash or UPI with zero commission.",
    previewScreen: "/screens/driver-request.webp",
    previewAlt: "Tamil Taxi Driver app incoming ride request card showing ₹38 fare, pickup, drop and Swipe to accept",
    steps: [
      {
        title: "Go online and spot high demand",
        body:
          "On the Driver Home tab, tap Go online to start receiving ride and delivery requests. " +
          "Google Maps highlights Surge and High demand hexagons near you alongside your daily earnings, and you can tap Meter at the bottom right for off-app auto trips.",
        tip: "Set Going Home or Stay In filters in Account › Booking preferences if you only want requests along your route.",
        screen: "/screens/manual/driver-online.webp",
        alt: "Tamil Taxi Driver online Home screen showing ₹1,420 earned today, Google Maps with High demand and Surge areas, and Go offline button",
      },
      {
        title: "Check the request and swipe to accept",
        body:
          "When a request arrives, see the total fare, ₹/km rate, rider rating, pickup distance and drop address up front. " +
          "Tap the speaker button in the top right to have requests read aloud, slide Swipe to accept before the 15-second timer runs out, or tap ✕ to decline.",
        screen: "/screens/driver-request.webp",
        alt: "New ride request card showing ₹38 (₹9/km), 0.8 km pickup, 4.2 km drop, speaker toggle, 15s countdown ring and green Swipe to accept bar",
      },
      {
        title: "Navigate to the pickup",
        body:
          "Follow the pickup route on Google Maps or tap Navigate for turn-by-turn directions. " +
          "Use Chat or Call if you need help locating the rider, and slide Arrived at pickup once you reach their pin.",
        screen: "/screens/manual/driver-to-pickup.webp",
        alt: "Going to pickup screen showing route on Google Maps, Navigate button, passenger Priya 4.9★, Call and Chat buttons and Arrived at pickup slider",
      },
      {
        title: "Ask the rider for their 4-digit OTP",
        body:
          "Ask the passenger for the 4-digit Ride OTP shown in their Tamil Taxi app, enter the four digits and tap Start ride. " +
          "A free waiting timer starts automatically once you arrive.",
        screen: "/screens/manual/driver-otp.webp",
        alt: "Start ride screen showing 4-digit OTP boxes, trip summary and Start ride button",
      },
      {
        title: "Complete the trip",
        body:
          "Follow the route and turn banner on Google Maps to the drop location. You have one-tap access to Chat and SOS on the map. When you reach the drop, slide Swipe to end ride.",
        screen: "/screens/manual/driver-on-trip.webp",
        alt: "Driver ride in progress screen showing turn banner, route on Google Maps, Chat and SOS buttons, drop card and Swipe to end ride bar",
      },
      {
        title: "Collect 100% of the fare",
        body:
          "Show your UPI QR code for the passenger to scan or collect cash directly. Once you have the money, tap Received on UPI or Received cash — Tamil Taxi takes ₹0.",
        tip: "Make sure your UPI ID is saved under Account › UPI ID so your QR code always shows here.",
        screen: "/screens/manual/driver-collect.webp",
        alt: "Collect ₹38 screen showing driver UPI QR code, 0% You keep 100% of this fare badge, Received on UPI and Received cash buttons",
      },
      {
        title: "Review your earnings and saved commission",
        body:
          "Switch to the Earnings tab anytime to inspect Today, Week or Month totals, completed trips, fare breakdowns and the commission you saved.",
        screen: "/screens/manual/driver-earnings.webp",
        alt: "Driver Earnings screen showing ₹8,940 this week, commission saved, bar chart, trip stats and recent trip list",
      },
    ],
  },
  {
    slug: "raise-a-ticket",
    href: "/manual/raise-a-ticket/",
    appLabel: "Rider & Driver apps",
    appKey: "both",
    icon: LifeBuoy,
    title: "How to raise a ticket",
    summary: "Report a fare, trip, document or app issue in Help & support, attach a screenshot and follow replies.",
    intro:
      "Both the Tamil Taxi rider app and Tamil Taxi Driver app include built-in support tickets under Account › Help & support. Our team usually replies within 24 hours.",
    previewScreen: "/screens/manual/rider-help.webp",
    previewAlt: "Help & support screen showing recent trip shortcut, support topics, My tickets status and Raise a ticket button",
    steps: [
      {
        title: "Rider app: open Account › Help & support",
        body:
          "Go to the Account tab and tap Help & support. Tap Get help next to your Recent trip to pre-select that trip, choose a topic such as Fare issue, Lost item or Safety concern, or tap Raise a ticket at the bottom right.",
        tip: "Need urgent help or prefer chat? Tap WhatsApp at the bottom left to message support directly.",
        screen: "/screens/manual/rider-help.webp",
        alt: "Rider app Help & support screen with search bar, recent trip card, topic tiles, My tickets and WhatsApp / Raise a ticket buttons",
      },
      {
        title: "Rider app: describe what happened and submit",
        body:
          "Pick the matching Topic chip, explain the issue under What happened? (up to 500 characters) and tap Add a photo or screenshot (optional) if you want to include a payment receipt or screenshot. Tap Submit ticket.",
        screen: "/screens/manual/rider-ticket.webp",
        alt: "Rider Raise a ticket screen with Topic chips, What happened text box, Add a photo or screenshot button and Submit ticket button",
      },
      {
        title: "Driver app: open Account › Help & support",
        body:
          "Drivers follow the same path from Account › Help & support. Tap your Recent trip, choose a topic like Payment issue or Documents / KYC, tap Call in the top right or WhatsApp, or tap Raise a ticket.",
        screen: "/screens/manual/driver-help.webp",
        alt: "Driver app Help & support screen with Call button, recent trip shortcut, Payment issue and Documents / KYC topics, My tickets and Raise a ticket button",
      },
      {
        title: "Driver app: attach evidence and submit your ticket",
        body:
          "Select the Topic chip, describe the issue in What happened?, optionally attach a photo or screenshot (such as a UPI payment screen or document photo), and tap Submit ticket.",
        screen: "/screens/manual/driver-ticket.webp",
        alt: "Driver Raise a ticket screen with Payment issue, Documents / KYC, Rider behaviour, App problem and Safety concern topic chips and Submit ticket button",
      },
      {
        title: "Track status and replies under My tickets",
        body:
          "Right after submitting, your ticket appears in the My tickets section on Help & support with its reference code (such as #TK3321) and live status — In progress or Resolved.",
        screen: "/screens/manual/driver-help.webp",
        alt: "Help & support screen showing My tickets with ticket reference numbers and In progress / Resolved status pills",
      },
    ],
  },
] as const;

export function getManualGuide(slug: string): ManualGuideData {
  const guide = manualGuides.find((g) => g.slug === slug);
  if (!guide) throw new Error(`Unknown manual guide: ${slug}`);
  return guide;
}
