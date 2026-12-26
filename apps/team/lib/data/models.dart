import 'package:tamiltaxi_data/tamiltaxi_data.dart';

typedef JsonMap = Map<String, dynamic>;

JsonMap _map(Object? v) => v is Map ? v.cast<String, dynamic>() : const {};
List<JsonMap> _list(Object? v) => [for (final e in (v as List? ?? const [])) _map(e)];
String _str(Object? v) => v is String ? v.trim() : '';
String? _opt(Object? v) => _str(v).isEmpty ? null : _str(v);
int _int(Object? v) => v is num ? v.round() : 0;
DateTime? _date(Object? v) => v is String ? DateTime.tryParse(v)?.toLocal() : null;

/// One page of an admin list.
class Page<T> {
  const Page(this.items, this.total);
  final List<T> items;
  final int total;

  static Page<T> of<T>(Object? json, T Function(JsonMap) item) {
    final j = _map(json);
    return Page([for (final e in _list(j['items'])) item(e)], _int(j['total']));
  }
}

/// `GET /admin/me`: who is signed in and what they may do.
class Staff {
  const Staff({
    required this.name,
    required this.phone,
    this.email,
    this.roleName,
    required this.isOwner,
    required this.permissions,
  });

  factory Staff.fromJson(Object? json) {
    final j = _map(json);
    return Staff(
      name: _str(j['name']),
      phone: _str(j['phone']),
      email: _opt(j['email']),
      roleName: _opt(_map(j['role'])['name']),
      isOwner: j['adminLevel'] != 'SUPPORT',
      permissions: {for (final p in (j['permissions'] as List? ?? const [])) '$p'},
    );
  }

  final String name;
  final String phone;
  final String? email;
  final String? roleName;
  final bool isOwner;
  final Set<String> permissions;

  /// As the API decides it: owners everything; an area's `manage` includes its `view`.
  bool can(String permission) =>
      isOwner ||
      permissions.contains(permission) ||
      (permission.endsWith('.view') && permissions.contains(permission.replaceFirst(RegExp(r'\.view$'), '.manage')));
}

/// `GET /admin/stats`.
class Stats {
  Stats.fromJson(Object? json)
    : _drivers = _map(_map(json)['drivers']),
      _trips = _map(_map(json)['trips']),
      openTickets = _int(_map(json)['openTickets']);

  final JsonMap _drivers;
  final JsonMap _trips;
  final int openTickets;

  int get online => _int(_drivers['online']);
  int get approved => _int(_drivers['approved']);
  int get active => _int(_trips['active']);
  int get today => _int(_trips['today']);
  int get completed => _int(_trips['completedToday']);
  int get cancelled => _int(_trips['cancelledToday']);
  int get missed => _int(_trips['missedToday']);
  int get fares => _int(_trips['faresToday']);
}

/// The approval queue's buckets (`GET /admin/approvals?stage=`).
enum ReviewStage {
  documents('Documents'),
  photos('Photos'),
  ready('Ready'),
  driver('Waiting on driver');

  const ReviewStage(this.label);
  final String label;
}

/// What a person uploads. [api] is the API's `KycDocType`; the profile photo has its own endpoint.
enum UploadKind {
  licence('DRIVING_LICENCE', 'Driving licence', hasDate: true, isIdProof: true),
  aadhaar('AADHAAR', 'Aadhaar', isIdProof: true),
  rc('VEHICLE_RC', 'Vehicle RC', hasDate: true),
  insurance('INSURANCE', 'Insurance', hasDate: true),
  photo('PHOTO', 'Profile photo');

  const UploadKind(this.api, this.label, {this.hasDate = false, this.isIdProof = false});
  final String api;
  final String label;

  /// Has a printed end date, asked (optional) when verifying.
  final bool hasDate;

  /// The face and name are compared with the account's.
  final bool isIdProof;
}

enum UploadState { missing, waiting, verified, rejected }

class Upload {
  const Upload({required this.kind, required this.state, this.file, this.rejectReason, this.expiresOn});
  final UploadKind kind;
  final UploadState state;
  final String? file;
  final String? rejectReason;
  final DateTime? expiresOn;
}

/// A driver in the lists and on their page (the page's answer has more of the same fields).
class DriverInfo {
  DriverInfo.fromJson(JsonMap j)
    : id = _str(j['id']),
      name = _str(_map(j['user'])['name']).isEmpty ? 'No name' : _str(_map(j['user'])['name']),
      phone = _str(_map(j['user'])['phone']),
      vehicle = vehicleKindFromApi(j['vehicleKind']),
      vehicleModel = _str(j['vehicleModel']),
      plate = _str(j['plate']),
      status = _str(j['status']),
      isOnline = j['isOnline'] == true,
      rating = (j['rating'] as num?)?.toDouble() ?? 5,
      rides = _int(j['ridesCount']),
      photoFile = _opt(j['photoFile']),
      createdAt = _date(j['createdAt']),
      updatedAt = _date(j['updatedAt']),
      isReady = _map(j['checklist'])['isReady'] == true,
      uploads = _uploads(j);

  final String id;
  final String name;
  final String phone;
  final VehicleKind vehicle;
  final String vehicleModel;
  final String plate;

  /// PENDING, APPROVED, REJECTED or ON_HOLD.
  final String status;
  final bool isOnline;
  final double rating;
  final int rides;

  /// The approved profile photo.
  final String? photoFile;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  /// Every check is done: can be approved.
  final bool isReady;
  final List<Upload> uploads;

  List<Upload> get waiting => [
    for (final u in uploads)
      if (u.state == UploadState.waiting) u,
  ];

  /// The face to compare with the ID proofs: the approved photo, else the one waiting.
  String? get face => photoFile ?? uploads.where((u) => u.kind == UploadKind.photo).firstOrNull?.file;

  static List<Upload> _uploads(JsonMap j) {
    final docs = _list(j['documents']);
    final pendingPhoto = _opt(j['pendingPhotoFile']);
    final photo = _opt(j['photoFile']);
    return [
      for (final kind in UploadKind.values)
        if (kind == UploadKind.photo)
          Upload(
            kind: kind,
            state: pendingPhoto != null
                ? UploadState.waiting
                : photo != null
                ? UploadState.verified
                : UploadState.missing,
            file: pendingPhoto ?? photo,
            rejectReason: pendingPhoto == null ? _opt(j['photoRejectReason']) : null,
          )
        else
          for (final d in docs)
            if (d['type'] == kind.api)
              Upload(
                kind: kind,
                state: switch (d['status']) {
                  'VERIFIED' => UploadState.verified,
                  'REJECTED' => UploadState.rejected,
                  'UNDER_REVIEW' => UploadState.waiting,
                  _ => UploadState.missing,
                },
                file: _opt(d['fileUrl']),
                rejectReason: _opt(d['rejectReason']),
                expiresOn: _date(d['expiresOn']),
              ),
    ];
  }
}

class Person {
  const Person(this.name, this.phone);
  final String name;
  final String phone;

  static Person? of(Object? json) {
    final j = _map(json);
    if (j.isEmpty) return null;
    return Person(_opt(j['name']) ?? 'No name', _str(j['phone']));
  }
}

class TripInfo {
  TripInfo.fromJson(JsonMap j)
    : id = _str(j['id']),
      status = _str(j['status']),
      isParcel = j['kind'] == 'PARCEL',
      vehicle = vehicleKindFromApi(j['vehicleKind']),
      pickup = _str(j['pickupName']),
      drop = _str(j['dropName']),
      fare = _int(j['fareTotal']),
      distanceKm = (j['distanceKm'] as num?)?.toDouble(),
      createdAt = _date(j['createdAt']),
      scheduledAt = _date(j['scheduledAt']),
      endedAt = _date(j['endedAt']),
      cancelledAt = _date(j['cancelledAt']),
      cancelledBy = _opt(j['cancelledBy']),
      cancelReason = _opt(j['cancelReason']) ?? _opt(j['cancelCode'])?.toLowerCase().replaceAll('_', ' '),
      passenger = Person.of(j['passenger']),
      driverId = _opt(_map(j['driver'])['id']),
      driverPlate = _str(_map(j['driver'])['plate']),
      driver = Person.of(_map(j['driver'])['user']);

  final String id;
  final String status;
  final bool isParcel;
  final VehicleKind vehicle;
  final String pickup;
  final String drop;
  final int fare;
  final double? distanceKm;
  final DateTime? createdAt;
  final DateTime? scheduledAt;
  final DateTime? endedAt;
  final DateTime? cancelledAt;
  final String? cancelledBy;
  final String? cancelReason;
  final Person? passenger;
  final String? driverId;
  final String driverPlate;
  final Person? driver;
}

class Ticket {
  Ticket.fromJson(JsonMap j)
    : id = _str(j['id']),
      topic = _str(j['topic']),
      description = _str(j['description']),
      status = _str(j['status']),
      reply = _opt(j['reply']),
      attachment = _opt(j['attachmentFile']),
      tripId = _opt(j['tripId']),
      createdAt = _date(j['createdAt']),
      user = Person.of(j['user']) ?? const Person('No name', ''),
      isDriver = _map(j['user'])['role'] == 'DRIVER';

  final String id;
  final String topic;
  final String description;

  /// OPEN, IN_PROGRESS or RESOLVED.
  final String status;
  final String? reply;
  final String? attachment;
  final String? tripId;
  final DateTime? createdAt;
  final Person user;
  final bool isDriver;
}

class SosAlert {
  SosAlert.fromJson(JsonMap j)
    : id = _str(j['id']),
      status = _str(j['status']),
      isDriver = j['role'] == 'DRIVER',
      source = _str(j['source']),
      note = _opt(j['note']),
      lat = (j['lat'] as num?)?.toDouble(),
      lng = (j['lng'] as num?)?.toDouble(),
      createdAt = _date(j['createdAt']),
      user = Person.of(j['user']) ?? const Person('No name', ''),
      tripId = _str(j['tripId']),
      pickup = _str(_map(j['trip'])['pickupName']),
      drop = _str(_map(j['trip'])['dropName']),
      plate = _str(_map(_map(j['trip'])['driver'])['plate']),
      passenger = Person.of(_map(j['trip'])['passenger']),
      driver = Person.of(_map(_map(j['trip'])['driver'])['user']);

  final String id;

  /// OPEN, ACKNOWLEDGED, RESOLVED or FALSE_ALARM.
  final String status;
  final bool isDriver;

  /// BUTTON, CHECK or ARRIVAL.
  final String source;
  final String? note;
  final double? lat;
  final double? lng;
  final DateTime? createdAt;
  final Person user;
  final String tripId;
  final String pickup;
  final String drop;
  final String plate;
  final Person? passenger;
  final Person? driver;

  bool get isActive => status == 'OPEN' || status == 'ACKNOWLEDGED';
}

/// The screen of the rider app a notification opens (drivers always get their home screen).
enum CampaignTarget {
  home('HOME', 'Home'),
  outstation('OUTSTATION', 'Outstation'),
  rental('RENTAL', 'Rentals'),
  parcel('PARCEL', 'Parcel');

  const CampaignTarget(this.api, this.label);
  final String api;
  final String label;
}

/// `GET /admin/campaigns`: a notification to every rider or every driver.
class Campaign {
  const Campaign({
    required this.id,
    required this.title,
    required this.body,
    required this.isDriver,
    required this.target,
    required this.status,
    this.sendAt,
  });

  factory Campaign.fromJson(JsonMap j) => Campaign(
    id: _str(j['id']),
    title: _str(j['title']),
    body: _str(j['body']),
    isDriver: j['app'] == 'DRIVER',
    target: CampaignTarget.values.firstWhere((t) => t.api == j['target'], orElse: () => CampaignTarget.home),
    status: _str(j['status']),
    sendAt: _date(j['sentAt']) ?? _date(j['sendAt']),
  );

  final String id;
  final String title;
  final String body;
  final bool isDriver;
  final CampaignTarget target;

  /// SCHEDULED, SENT or CANCELLED.
  final String status;

  /// When it was sent, or will be.
  final DateTime? sendAt;
  bool get isScheduled => status == 'SCHEDULED';
}
