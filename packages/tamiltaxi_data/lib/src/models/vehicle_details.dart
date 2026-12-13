import 'vehicle.dart';

/// The fuel on the vehicle's RC (API `FuelType`). Bi-fuel vehicles are one value, as the RC prints them: [petrolCng],
/// [petrolLpg]; [hybrid] is petrol and electric.
enum FuelType {
  petrol('Petrol'),
  diesel('Diesel'),
  cng('CNG'),
  lpg('LPG'),
  electric('Electric'),
  petrolCng('Petrol + CNG'),
  petrolLpg('Petrol + LPG'),
  hybrid('Hybrid');

  const FuelType(this.label);

  final String label;

  /// The fuels a driver picks from for [kind] (sign-up and Account › Vehicle).
  static List<FuelType> forKind(VehicleKind kind) => switch (kind) {
        VehicleKind.bike || VehicleKind.scooty || VehicleKind.goodsBike || VehicleKind.scootyParcel => const [petrol, electric],
        VehicleKind.auto || VehicleKind.autoParcel => const [petrol, diesel, cng, lpg, electric, petrolCng, petrolLpg],
        VehicleKind.cab || VehicleKind.sedan || VehicleKind.suv => const [petrol, diesel, cng, electric, petrolCng, petrolLpg, hybrid],
        VehicleKind.threeWheeler || VehicleKind.miniTruck || VehicleKind.pickup || VehicleKind.truck =>
          const [petrol, diesel, cng, electric, petrolCng],
      };
}

/// The oldest model year the API takes (`driver-details.ts`), and the newest: next year.
const int kOldestModelYear = 1980;
int newestModelYear([DateTime? now]) => (now ?? DateTime.now()).year + 1;

/// The model years a driver picks from, newest first (to 30 years back; the API takes [kOldestModelYear] on).
List<int> modelYears([DateTime? now]) {
  final newest = newestModelYear(now);
  return [for (var y = newest; y >= newest - 30; y--) y];
}

/// A maker and its common models in India, for the make and model lists. Anything else is typed under "Other".
class VehicleMake {
  const VehicleMake(this.name, this.models);

  final String name;
  final List<String> models;
}

/// The makes a driver picks from for [kind] (motorcycles, scooters, autos, cars, goods vehicles), most common first.
List<VehicleMake> vehicleMakesFor(VehicleKind kind) => switch (kind) {
      VehicleKind.bike => _bikes,
      VehicleKind.scooty || VehicleKind.scootyParcel => _scooters,
      VehicleKind.goodsBike => _merged([..._bikes, ..._scooters]),
      VehicleKind.auto || VehicleKind.autoParcel => _autos,
      VehicleKind.cab || VehicleKind.sedan || VehicleKind.suv => _cars,
      VehicleKind.threeWheeler => _goodsThreeWheelers,
      VehicleKind.miniTruck || VehicleKind.pickup => _smallTrucks,
      VehicleKind.truck => _trucks,
    };

/// The models of [make] for [kind] (empty for a make that isn't listed: typed under "Other").
List<String> vehicleModelsFor(VehicleKind kind, String make) {
  final key = make.trim().toLowerCase();
  return vehicleMakesFor(kind).where((m) => m.name.toLowerCase() == key).firstOrNull?.models ?? const [];
}

/// A model typed before driver app 0.1.6 with its maker in front ("Honda Activa") split into the listed make and the
/// rest: ("Honda", "Activa"). Null when it doesn't start with a make listed for [kind].
(String, String)? splitMake(VehicleKind kind, String model) {
  final typed = model.trim();
  for (final m in vehicleMakesFor(kind)) {
    if (typed.toLowerCase().startsWith('${m.name.toLowerCase()} ')) return (m.name, typed.substring(m.name.length).trim());
  }
  return null;
}

/// [makes] with each make once, its models from every list it's in (bikes and scooters for a goods bike).
List<VehicleMake> _merged(List<VehicleMake> makes) {
  final models = <String, List<String>>{};
  for (final m in makes) {
    (models[m.name] ??= []).addAll(m.models);
  }
  return [for (final e in models.entries) VehicleMake(e.key, e.value)];
}

/// "Honda Activa 6G": the make and model, without the make twice when the model already starts with it (vehicles
/// added before driver app 0.1.6 have no make and often the maker in the model).
String vehicleName({String? make, required String model}) {
  final m = make?.trim() ?? '';
  if (m.isEmpty || model.toLowerCase().startsWith(m.toLowerCase())) return model;
  return model.isEmpty ? m : '$m $model';
}

const _bikes = [
  VehicleMake('Hero', ['Splendor Plus', 'HF Deluxe', 'Passion Pro', 'Glamour', 'Super Splendor', 'Xtreme 160R', 'Xpulse 200']),
  VehicleMake('Bajaj', ['Pulsar 150', 'Pulsar N160', 'Pulsar NS200', 'Platina', 'CT 110', 'Avenger', 'Dominar']),
  VehicleMake('TVS', ['Apache RTR 160', 'Raider 125', 'Star City Plus', 'Radeon', 'Sport', 'Ronin']),
  VehicleMake('Honda', ['Shine', 'SP 125', 'Unicorn', 'Livo', 'Hornet 2.0', 'CB350']),
  VehicleMake('Yamaha', ['FZ-S', 'R15', 'MT-15', 'Saluto']),
  VehicleMake('Royal Enfield', ['Classic 350', 'Bullet 350', 'Hunter 350', 'Meteor 350', 'Himalayan']),
  VehicleMake('Suzuki', ['Gixxer', 'Intruder']),
  VehicleMake('KTM', ['Duke 200', 'Duke 390', 'RC 200']),
  VehicleMake('Revolt', ['RV400']),
];

const _scooters = [
  VehicleMake('Honda', ['Activa 6G', 'Activa 125', 'Dio', 'Grazia']),
  VehicleMake('TVS', ['Jupiter', 'Ntorq 125', 'Scooty Pep+', 'Scooty Zest', 'iQube']),
  VehicleMake('Suzuki', ['Access 125', 'Burgman Street', 'Avenis']),
  VehicleMake('Hero', ['Pleasure+', 'Maestro Edge', 'Destini 125', 'Vida V1']),
  VehicleMake('Yamaha', ['Fascino 125', 'RayZR 125']),
  VehicleMake('Ola Electric', ['S1 Pro', 'S1 Air', 'S1 X']),
  VehicleMake('Ather', ['450X', '450S', 'Rizta']),
  VehicleMake('Bajaj', ['Chetak']),
];

const _autos = [
  VehicleMake('Bajaj', ['RE', 'RE Compact', 'Maxima', 'RE E-TEC']),
  VehicleMake('Piaggio', ['Ape City', 'Ape City Plus', 'Ape E-City']),
  VehicleMake('TVS', ['King Deluxe', 'King Duramax']),
  VehicleMake('Mahindra', ['Alfa', 'Treo', 'Treo Yaari']),
  VehicleMake('Atul', ['Gem', 'Shakti', 'Elite']),
  VehicleMake('Kinetic Green', ['Safar']),
];

const _cars = [
  VehicleMake('Maruti Suzuki', ['Wagon R', 'Swift', 'Dzire', 'Celerio', 'Alto K10', 'S-Presso', 'Baleno', 'Ertiga', 'XL6', 'Ciaz', 'Brezza']),
  VehicleMake('Hyundai', ['Grand i10 Nios', 'i20', 'Aura', 'Xcent', 'Verna', 'Creta']),
  VehicleMake('Tata', ['Tiago', 'Tigor', 'Altroz', 'Punch', 'Nexon']),
  VehicleMake('Toyota', ['Etios', 'Etios Liva', 'Glanza', 'Innova', 'Innova Crysta', 'Innova Hycross', 'Rumion']),
  VehicleMake('Honda', ['Amaze', 'City', 'Jazz', 'Brio']),
  VehicleMake('Mahindra', ['Marazzo', 'Bolero', 'Scorpio', 'XUV700']),
  VehicleMake('Renault', ['Kwid', 'Triber']),
  VehicleMake('Kia', ['Carens', 'Sonet']),
  VehicleMake('Volkswagen', ['Virtus', 'Vento']),
  VehicleMake('Skoda', ['Slavia', 'Rapid']),
];

const _goodsThreeWheelers = [
  VehicleMake('Bajaj', ['Maxima C', 'Maxima Cargo']),
  VehicleMake('Piaggio', ['Ape Xtra LDX', 'Ape HT', 'Ape E-Xtra']),
  VehicleMake('Mahindra', ['Alfa Load', 'Treo Zor']),
  VehicleMake('TVS', ['King Kargo']),
  VehicleMake('Atul', ['Gem Cargo', 'Shakti Cargo']),
  VehicleMake('Euler', ['HiLoad EV']),
];

const _smallTrucks = [
  VehicleMake('Tata', ['Ace Gold', 'Ace EV', 'Intra V10', 'Intra V30', 'Yodha']),
  VehicleMake('Mahindra', ['Jeeto', 'Supro', 'Bolero Pik-Up', 'Bolero Maxx Pik-Up']),
  VehicleMake('Maruti Suzuki', ['Super Carry']),
  VehicleMake('Ashok Leyland', ['Dost+', 'Bada Dost']),
  VehicleMake('Isuzu', ['D-Max']),
];

const _trucks = [
  VehicleMake('Tata', ['407', '709', 'Ultra']),
  VehicleMake('Ashok Leyland', ['Partner', 'Ecomet']),
  VehicleMake('Eicher', ['Pro 2049', 'Pro 3015']),
  VehicleMake('Mahindra', ['Furio', 'Jayo']),
  VehicleMake('BharatBenz', ['1015R']),
];

final _standard = RegExp(r'^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}$');
final _noSeries = RegExp(r'^[A-Z]{2}\d{1,2}\d{4}$');
final _bharat = RegExp(r'^\d{2}BH\d{4}[A-Z]{1,2}$');

/// A plate as it's typed, spaced the way the API stores it: `tn38ds4313` → `TN 38 DS 4313`, `22bh1234aa` →
/// `22 BH 1234 AA`, `TN 38 12` → `TN 38 12`. Anything but letters and digits is dropped, and so is what doesn't fit
/// a plate (a fifth digit, a fourth series letter).
String formatPlate(String typed) {
  final c = typed.toUpperCase().replaceAll(RegExp('[^A-Z0-9]'), '');
  bool letter(String ch) => RegExp('[A-Z]').hasMatch(ch);
  bool digit(String ch) => RegExp('[0-9]').hasMatch(ch);
  // State, district, series, number; Bharat series: year, BH, number, letters.
  final groups = c.isNotEmpty && digit(c[0])
      ? [(digit, 2), (letter, 2), (digit, 4), (letter, 2)]
      : [(letter, 2), (digit, 2), (letter, 3), (digit, 4)];
  final parts = <String>[];
  var i = 0;
  for (final (fits, max) in groups) {
    final start = i;
    while (i < c.length && i - start < max && fits(c[i])) {
      i++;
    }
    if (i > start) parts.add(c.substring(start, i));
  }
  return parts.join(' ');
}

/// A whole Indian plate the API takes (`plate.ts`): `TN 38 DS 4313`, `TN 38 1234` (no series: 4 digits),
/// `22 BH 1234 AA`, in any spacing.
bool isValidPlate(String typed) {
  final c = typed.toUpperCase().replaceAll(RegExp('[^A-Z0-9]'), '');
  return _standard.hasMatch(c) || _noSeries.hasMatch(c) || _bharat.hasMatch(c);
}
