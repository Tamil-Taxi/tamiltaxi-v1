/// The owner of the car a driver drives (an operator in the Tamil Taxi Operator app), or an invite from one.
class CarOwner {
  const CarOwner({required this.linkId, required this.name, required this.phone, this.acceptedAt});

  factory CarOwner.fromJson(Map<String, dynamic> j) => CarOwner(
        linkId: '${j['linkId']}',
        name: '${j['name'] ?? ''}',
        phone: '${j['phone'] ?? ''}',
        acceptedAt: j['acceptedAt'] is String ? DateTime.tryParse(j['acceptedAt'] as String)?.toLocal() : null,
      );

  final String linkId;
  final String name;
  final String phone;

  /// Null: an invite the driver hasn't answered.
  final DateTime? acceptedAt;
}

/// `GET /drivers/me/operator`: who the driver drives for, and the invites waiting for an answer.
class CarOwnerInfo {
  const CarOwnerInfo({this.current, this.invites = const []});

  factory CarOwnerInfo.fromJson(Map<String, dynamic> j) => CarOwnerInfo(
        current: j['current'] is Map ? CarOwner.fromJson((j['current'] as Map).cast()) : null,
        invites: [for (final i in j['invites'] as List? ?? const []) CarOwner.fromJson((i as Map).cast())],
      );

  final CarOwner? current;
  final List<CarOwner> invites;

  bool get isEmpty => current == null && invites.isEmpty;
}
