import 'package:flutter/foundation.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

/// The API's earnings periods.
enum Period {
  today('Today'),
  week('7 days'),
  month('4 weeks');

  const Period(this.label);
  final String label;
}

/// The signed-in car owner. [name] is what drivers see on an invite.
typedef Operator = ({String name, String phone});

DateTime? _date(Object? raw) => raw == null ? null : DateTime.parse(raw as String).toLocal();
int _int(Object? raw) => (raw as num?)?.round() ?? 0;
double _double(Object? raw) => (raw as num?)?.toDouble() ?? 0;

/// A driver invited by phone number; [driver] is there once they accepted in the driver app.
@immutable
class DriverLink {
  const DriverLink({required this.id, required this.phone, required this.invitedAt, this.driver});

  factory DriverLink.fromJson(Map<String, dynamic> j) => DriverLink(
    id: j['linkId'] as String,
    phone: j['phone'] as String,
    invitedAt: _date(j['invitedAt'])!,
    driver: j['driver'] == null ? null : OperatorDriver.fromJson((j['driver'] as Map).cast()),
  );

  final String id;
  final String phone;
  final DateTime invitedAt;
  final OperatorDriver? driver;
}

@immutable
class OperatorDriver {
  const OperatorDriver({
    required this.id,
    required this.name,
    required this.status,
    required this.isOnline,
    required this.isOnTrip,
    required this.blockedUntil,
    required this.rating,
    required this.vehicle,
    required this.vehicleModel,
    required this.vehicleColor,
    required this.plate,
    required this.position,
    required this.heading,
    required this.seenAt,
    required this.documents,
    required this.total,
    required this.rides,
    required this.km,
    required this.onlineHours,
  });

  factory OperatorDriver.fromJson(Map<String, dynamic> j) {
    final at = j['location'] as Map?;
    return OperatorDriver(
      id: j['id'] as String,
      name: (j['name'] as String?)?.trim() ?? '',
      status: j['status'] as String,
      isOnline: j['isOnline'] == true,
      isOnTrip: j['isOnTrip'] == true,
      blockedUntil: _date(j['blockedUntil']),
      rating: _double(j['rating']),
      vehicle: knownVehicleKind(j['vehicleKind']),
      vehicleModel: j['vehicleModel'] as String? ?? '',
      vehicleColor: j['vehicleColor'] as String? ?? '',
      plate: j['plate'] as String? ?? '',
      position: at == null ? null : LatLng(_double(at['lat']), _double(at['lng'])),
      heading: _double(at?['heading']),
      seenAt: at?['at'] == null ? null : DateTime.fromMillisecondsSinceEpoch(_int(at!['at'])),
      documents: [for (final d in j['documents'] as List? ?? const []) DriverDocument.fromJson((d as Map).cast())],
      total: _int(j['total']),
      rides: _int(j['rides']),
      km: _double(j['km']),
      onlineHours: _double(j['onlineHours']),
    );
  }

  final String id;
  final String name;

  /// The API's DriverStatus: PENDING, APPROVED, REJECTED, ON_HOLD.
  final String status;
  final bool isOnline;
  final bool isOnTrip;
  final DateTime? blockedUntil;
  final double rating;

  /// Null for a kind this version doesn't know.
  final VehicleKind? vehicle;
  final String vehicleModel;
  final String vehicleColor;
  final String plate;

  /// Only while online.
  final LatLng? position;
  final double heading;
  final DateTime? seenAt;
  final List<DriverDocument> documents;

  /// In the period asked for, and only since they joined.
  final int total;
  final int rides;
  final double km;
  final double onlineHours;

  DriverState get state {
    if (status != 'APPROVED') return DriverState.notApproved;
    if (isOnTrip) return DriverState.onTrip;
    return isOnline ? DriverState.online : DriverState.offline;
  }
}

enum DriverState { onTrip, online, offline, notApproved }

@immutable
class DriverDocument {
  const DriverDocument({required this.type, required this.status, this.expiresOn});

  factory DriverDocument.fromJson(Map<String, dynamic> j) {
    // A calendar date, sent as midnight UTC: not shifted to local time.
    final day = j['expiresOn'] == null ? null : DateTime.parse(j['expiresOn'] as String).toUtc();
    return DriverDocument(
      type: j['type'] as String,
      status: j['status'] as String,
      expiresOn: day == null ? null : DateTime(day.year, day.month, day.day),
    );
  }

  final String type;

  /// NOT_UPLOADED, UNDER_REVIEW, VERIFIED, REJECTED.
  final String status;
  final DateTime? expiresOn;

  String get label => switch (type) {
    'DRIVING_LICENCE' => 'Driving licence',
    'AADHAAR' => 'Aadhaar',
    'VEHICLE_RC' => 'Vehicle RC',
    'INSURANCE' => 'Insurance',
    'POLICE_VERIFICATION' => 'Police verification',
    _ => 'Document',
  };
}

/// One driver's accounts. The API leaves the customers out.
@immutable
class DriverAccounts {
  const DriverAccounts({
    required this.total,
    required this.rides,
    required this.onlineHours,
    required this.bars,
    required this.trips,
  });

  factory DriverAccounts.fromJson(Map<String, dynamic> j) => DriverAccounts(
    total: _int(j['total']),
    rides: _int(j['rides']),
    onlineHours: _double(j['onlineHours']),
    bars: [
      for (final b in j['bars'] as List? ?? const [])
        (label: (b as Map)['label'] as String, amount: _int(b['amount']), rides: _int(b['rides'])),
    ],
    trips: [for (final t in j['trips'] as List? ?? const []) TripEntry.fromJson((t as Map).cast())],
  );

  final int total;
  final int rides;
  final double onlineHours;
  final List<({String label, int amount, int rides})> bars;
  final List<TripEntry> trips;
}

@immutable
class TripEntry {
  const TripEntry({
    required this.at,
    required this.from,
    required this.to,
    required this.fare,
    required this.paymentMode,
    required this.km,
    required this.minutes,
    required this.isDelivery,
    required this.isMeter,
  });

  factory TripEntry.fromJson(Map<String, dynamic> j) => TripEntry(
    at: _date(j['at'])!,
    from: j['from'] as String? ?? '',
    to: j['to'] as String? ?? '',
    fare: _int(j['fare']),
    paymentMode: j['paymentMode'] as String?,
    km: _double(j['distanceKm']),
    minutes: _int(j['durationMin']),
    isDelivery: j['isDelivery'] == true,
    isMeter: j['isMeter'] == true,
  );

  final DateTime at;
  final String from;
  final String to;
  final int fare;
  final String? paymentMode;
  final double km;
  final int minutes;
  final bool isDelivery;
  final bool isMeter;
}

/// The drivers of one number plate; two may share a car in shifts.
typedef Car = ({String plate, List<OperatorDriver> drivers});

List<Car> carsOf(List<DriverLink> links) {
  final byPlate = <String, List<OperatorDriver>>{};
  for (final l in links) {
    if (l.driver case final d? when d.plate.isNotEmpty) (byPlate[d.plate] ??= []).add(d);
  }
  return [for (final e in byPlate.entries) (plate: e.key, drivers: e.value)];
}

enum AlertLevel { urgent, soon, info }

typedef OwnerAlert = ({AlertLevel level, String title, String message, DriverLink link});

/// A document's end is worth a warning this many days ahead.
const documentWarningDays = 30;

/// What needs the owner's attention, the most urgent first.
List<OwnerAlert> alertsOf(List<DriverLink> links, DateTime now) {
  final today = DateTime(now.year, now.month, now.day);
  final alerts = <OwnerAlert>[];
  for (final link in links) {
    void add(AlertLevel level, String title, String message) =>
        alerts.add((level: level, title: title, message: message, link: link));
    final d = link.driver;
    if (d == null) {
      add(AlertLevel.info, 'Invite not accepted yet', 'Ask them to open the Tamil Taxi Driver app');
      continue;
    }
    switch (d.status) {
      case 'ON_HOLD':
        add(AlertLevel.urgent, 'Account on hold', "Can't take trips until Tamil Taxi lifts the hold");
      case 'REJECTED':
        add(AlertLevel.urgent, 'Sign-up rejected', 'The driver app says what to fix');
      case 'PENDING':
        add(AlertLevel.info, 'Waiting for approval', "Can't take trips until Tamil Taxi approves them");
    }
    if (d.blockedUntil case final until? when until.isAfter(now)) {
      add(AlertLevel.urgent, 'Paused for now', "Can't take trips for some time");
    }
    for (final doc in d.documents) {
      if (doc.status == 'REJECTED') {
        add(AlertLevel.urgent, '${doc.label} rejected', 'Upload it again in the driver app');
      } else if (doc.status == 'NOT_UPLOADED') {
        add(AlertLevel.soon, '${doc.label} missing', 'Upload it in the driver app');
      } else if (doc.expiresOn case final end?) {
        // Rounded: a day is 23 or 25 hours where clocks change.
        final days = (end.difference(today).inHours / 24).round();
        if (days < 0) {
          add(AlertLevel.urgent, '${doc.label} expired', 'Upload the new one in the driver app');
        } else if (days <= documentWarningDays) {
          final when = switch (days) {
            0 => 'today',
            1 => 'tomorrow',
            _ => 'in $days days',
          };
          add(AlertLevel.soon, '${doc.label} ends $when', 'Renew it, then upload it in the driver app');
        }
      }
    }
  }
  return [for (final level in AlertLevel.values) ...alerts.where((a) => a.level == level)];
}
