// The rider app's socket is up only while a trip is followed (riders on Home hold no connection on the server);
// the driver app's stays up while signed in.
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

/// Counts connects and disconnects instead of opening a socket.
class _Counting extends RealtimeClient {
  _Counting(super.api, {super.onlyDuringTrips});
  int connects = 0;
  int disconnects = 0;

  @override
  void connect() => connects++;

  @override
  void disconnect() => disconnects++;
}

Map<String, dynamic> _trip(String status) => {
      'id': 't1',
      'kind': 'RIDE',
      'status': status,
      'vehicleKind': 'SEDAN',
      'pickupName': 'Gandhipuram',
      'pickupAddr': 'Cross Cut Rd',
      'pickupLat': 11.0183,
      'pickupLng': 76.9725,
      'dropName': 'Peelamedu',
      'dropAddr': 'Avinashi Rd',
      'dropLat': 11.03,
      'dropLng': 77.0,
      'distanceKm': 6,
      'durationMin': 18,
      'fareTotal': 132,
      'otp': '4821',
      'createdAt': '2026-12-14T05:30:00.000Z',
    };

Future<ApiClient> _api(Future<http.Response> Function(http.Request req) answer) async {
  SharedPreferences.setMockInitialValues({});
  return ApiClient(baseUrl: 'http://api.test/v1', session: await ApiSession.load(), client: MockClient(answer));
}

const _place = Place(id: 'p', name: 'Gandhipuram', address: 'Cross Cut Rd', location: LatLng(11.0183, 76.9725));

void main() {
  test('rider: joining a trip connects, leaving the last trip disconnects', () async {
    final rt = _Counting(await _api((_) async => http.Response('null', 200)), onlyDuringTrips: true);
    await rt.joinTrip('a');
    await rt.joinTrip('b');
    expect(rt.connects, greaterThan(0));
    expect(rt.hasTrips, isTrue);

    rt.leaveTrip('a');
    expect(rt.disconnects, 0, reason: 'trip b is still followed');
    rt.leaveTrip('b');
    expect(rt.disconnects, 1);
    expect(rt.hasTrips, isFalse);
  });

  test('driver: leaving a trip keeps the socket up', () async {
    final rt = _Counting(await _api((_) async => http.Response('null', 200)));
    await rt.joinTrip('a');
    rt.leaveTrip('a');
    expect(rt.connects, 0, reason: 'the driver app connects when it signs in, not per trip');
    expect(rt.disconnects, 0);
  });

  test('rider: a ride booked now keeps the socket; one booked for later or a failed booking lets it go', () async {
    var status = 'SEARCHING';
    final api = await _api((req) async => req.url.path.endsWith('/trips')
        ? http.Response(jsonEncode(_trip(status)), 201)
        : http.Response('{"message":"Server error"}', 500));
    Future<LiveTripUpdate> book(LiveTrips trips) =>
        trips.book(kind: TripKind.ride, vehicle: VehicleKind.sedan, pickup: _place, drop: _place);

    final now = _Counting(api, onlyDuringTrips: true);
    await book(LiveTrips(api, now));
    expect(now.hasTrips, isTrue);
    expect(now.disconnects, 0);

    status = 'SCHEDULED';
    final later = _Counting(api, onlyDuringTrips: true);
    await book(LiveTrips(api, later));
    expect(later.hasTrips, isFalse);
    expect(later.disconnects, 1);

    final failing = await _api((_) async => http.Response('{"message":"Server error"}', 500));
    final failed = _Counting(failing, onlyDuringTrips: true);
    await expectLater(book(LiveTrips(failing, failed)), throwsA(anything));
    expect(failed.hasTrips, isFalse);
    expect(failed.disconnects, 1);
  });
}
