import 'package:flutter_test/flutter_test.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

void main() {
  test('plates are spaced as they are typed, the way the API stores them', () {
    const typed = {
      'tn38ds4313': 'TN 38 DS 4313',
      'TN-66-Z-4267': 'TN 66 Z 4267',
      'tn 81 l1186': 'TN 81 L 1186',
      'TN 22 EE0243': 'TN 22 EE 0243',
      'tn381234': 'TN 38 1234',
      '22bh1234aa': '22 BH 1234 AA',
      'dl3cab1234': 'DL 3 CAB 1234',
      // Part way: each group gets its space once the next one starts.
      't': 'T',
      'tn3': 'TN 3',
      'tn38d': 'TN 38 D',
      '22b': '22 B',
      // What doesn't fit a plate is dropped: a fifth digit, a fourth series letter.
      'tn38ds43139': 'TN 38 DS 4313',
      'tn38abcd1': 'TN 38 ABC',
      '': '',
    };
    typed.forEach((input, spaced) => expect(formatPlate(input), spaced, reason: input));
  });

  test('a whole plate is valid as the API checks it', () {
    for (final ok in ['TN 38 DS 4313', 'tn38ds4313', 'TN 38 1234', '22 BH 1234 AA', 'DL 3 CAB 1234', 'TN 37 F 9914']) {
      expect(isValidPlate(ok), isTrue, reason: ok);
    }
    for (final bad in ['TN 38', 'TN 38 12', 'TN38DS', '22 BH 12 AA', 'T 38 DS 4313', '']) {
      expect(isValidPlate(bad), isFalse, reason: bad);
    }
  });

  test('fuel choices follow the vehicle: two-wheelers petrol or electric, bi-fuel for autos and cars, hybrid for cars', () {
    expect(FuelType.forKind(VehicleKind.scooty), [FuelType.petrol, FuelType.electric]);
    expect(FuelType.forKind(VehicleKind.auto), containsAll([FuelType.cng, FuelType.lpg, FuelType.petrolCng, FuelType.petrolLpg]));
    expect(FuelType.forKind(VehicleKind.auto), isNot(contains(FuelType.hybrid)));
    expect(FuelType.forKind(VehicleKind.cab), contains(FuelType.hybrid));
    expect(FuelType.petrolCng.label, 'Petrol + CNG');
    expect(enumToApi(FuelType.petrolCng), 'PETROL_CNG');
    for (final kind in VehicleKind.values) {
      expect(FuelType.forKind(kind), isNotEmpty);
    }
  });

  test('every vehicle has makes with models; a make not listed has none (typed under Other)', () {
    for (final kind in VehicleKind.values) {
      final makes = vehicleMakesFor(kind);
      expect(makes, isNotEmpty, reason: kind.name);
      expect(makes.map((m) => m.name).toSet(), hasLength(makes.length), reason: '${kind.name}: a make listed twice');
      expect(makes.every((m) => m.models.isNotEmpty), isTrue);
    }
    expect(vehicleModelsFor(VehicleKind.cab, 'maruti suzuki'), contains('Wagon R'));
    expect(vehicleModelsFor(VehicleKind.goodsBike, 'Honda'), containsAll(['Shine', 'Activa 6G']));
    expect(vehicleModelsFor(VehicleKind.bike, 'Nobody Motors'), isEmpty);
  });

  test('a model typed with its maker before 0.1.6 splits into the listed make and the rest', () {
    expect(splitMake(VehicleKind.scooty, 'Honda Activa'), ('Honda', 'Activa'));
    expect(splitMake(VehicleKind.cab, 'maruti suzuki Wagon R'), ('Maruti Suzuki', 'Wagon R'));
    expect(splitMake(VehicleKind.bike, 'Splendor'), isNull);
    expect(splitMake(VehicleKind.bike, 'Honda'), isNull, reason: 'a make alone has no model');
  });

  test('vehicle name: make and model, the make not twice', () {
    expect(vehicleName(make: 'Honda', model: 'Activa 6G'), 'Honda Activa 6G');
    expect(vehicleName(make: 'Honda', model: 'Honda Activa'), 'Honda Activa');
    expect(vehicleName(model: 'Bajaj RE'), 'Bajaj RE');
  });

  test('model years: next year first, 31 years back', () {
    final years = modelYears(DateTime(2026, 12, 13));
    expect(years.first, 2027);
    expect(years.last, 1997);
    expect(years.last, greaterThanOrEqualTo(kOldestModelYear));
  });
}
