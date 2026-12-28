// Android may close the app while the camera is open (phones low on memory). The sign-up photo must not be lost: the
// app opens the page that asked again, with the photo taken.
import 'dart:async';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker_platform_interface/image_picker_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_driver/common/photo_picker.dart';
import 'package:tamiltaxi_driver/features/home/d13_home_screen.dart';
import 'package:tamiltaxi_driver/features/onboarding/d08_upload_document_screen.dart';
import 'package:tamiltaxi_driver/features/onboarding/profile_photo_screen.dart';
import 'package:tamiltaxi_driver/router/routes.dart';
import 'package:tamiltaxi_driver/state/registration.dart';

import 'support/harness.dart';
import 'support/live_fakes.dart';

const _signedIn = {'tamiltaxi.accessToken': 'token', 'tamiltaxi.driverId': 'd1'};

class _Picker extends ImagePickerPlatform {
  /// What Android kept for the app; read once, like the plugin.
  XFile? lost;
  int asked = 0;
  Completer<XFile?> pick = Completer();

  @override
  Future<LostDataResponse> getLostData() async {
    asked++;
    final file = lost;
    lost = null;
    return file == null ? LostDataResponse.empty() : LostDataResponse(file: file, type: RetrieveType.image);
  }

  @override
  Future<XFile?> getImageFromSource({required ImageSource source, ImagePickerOptions options = const ImagePickerOptions()}) =>
      pick.future;
}

/// The page's photo being taken [ago], when the app was closed.
Map<String, Object> _pending(String route, {Duration ago = const Duration(minutes: 1)}) => {
      ..._signedIn,
      'tt.photo.route': route,
      'tt.photo.since': DateTime.now().subtract(ago).millisecondsSinceEpoch,
    };

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late _Picker picker;
  // Any real picture: the app's own logo.
  final photo = XFile(Directory('assets/brand').listSync().whereType<File>().firstWhere((f) => f.path.endsWith('.png')).path);

  setUp(() {
    final before = ImagePickerPlatform.instance;
    ImagePickerPlatform.instance = picker = _Picker();
    addTearDown(() => ImagePickerPlatform.instance = before);
  });

  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 15; i++) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 10))); // the file read is real I/O
      await tester.pump(const Duration(milliseconds: 200));
    }
  }

  testWidgets('restart: the profile photo page opens again with the photo', (tester) async {
    picker.lost = photo;
    final rig = await LiveRig.create(prefs: _pending(Routes.profilePhoto), approval: DriverApproval.pending);
    final container = await pumpRoute(tester, Routes.splash, overrides: rig.overrides);
    await settle(tester);
    expect(find.byType(ProfilePhotoScreen), findsOneWidget);
    expect(find.text('Use this photo'), findsOneWidget);
    expect(await pendingPhotoRoute(), isNull, reason: 'only once: the next start goes Home');
    await closeApp(tester, container);
  });

  testWidgets('restart: a document page opens again with its photo', (tester) async {
    picker.lost = photo;
    final rig = await LiveRig.create(
      prefs: _pending(Routes.uploadDocument(KycDocType.aadhaar.name)),
      approval: DriverApproval.pending,
    );
    final container = await pumpRoute(tester, Routes.splash, overrides: rig.overrides);
    await settle(tester);
    expect(tester.widget<D08UploadDocumentScreen>(find.byType(D08UploadDocumentScreen)).type, KycDocType.aadhaar);
    expect(find.text('Use photo'), findsOneWidget);
    await closeApp(tester, container);
  });

  testWidgets('restart much later: Home as usual', (tester) async {
    final rig = await LiveRig.create(
      prefs: _pending(Routes.profilePhoto, ago: const Duration(hours: 1)),
      approval: DriverApproval.pending,
    );
    final container = await pumpRoute(tester, Routes.splash, overrides: rig.overrides);
    await settle(tester);
    expect(find.byType(ProfilePhotoScreen), findsNothing);
    expect(find.byType(D13HomeScreen), findsOneWidget);
    expect(picker.asked, 0);
    await closeApp(tester, container);
  });

  testWidgets('only the activity was closed: the photo is collected when the app is back', (tester) async {
    SharedPreferences.setMockInitialValues({});
    XFile? got;
    unawaited(pickPhotoFor(Routes.profilePhoto, source: ImageSource.camera, maxSize: 1080, quality: 85).then((f) => got = f));
    await tester.pump();
    expect(await pendingPhotoRoute(), Routes.profilePhoto);
    for (final s in [AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused]) {
      tester.binding.handleAppLifecycleStateChanged(s);
    }
    picker.lost = photo; // pickImage never answers
    for (final s in [AppLifecycleState.hidden, AppLifecycleState.inactive, AppLifecycleState.resumed]) {
      tester.binding.handleAppLifecycleStateChanged(s);
    }
    await tester.pump(const Duration(seconds: 2));
    await tester.pump();
    expect(got?.path, photo.path);
    expect(await pendingPhotoRoute(), isNull);
  });

  test('the camera answers as usual; backing out gives nothing', () async {
    SharedPreferences.setMockInitialValues({});
    picker.pick.complete(null);
    expect(await pickPhotoFor(Routes.profilePhoto, source: ImageSource.camera, maxSize: 1080, quality: 85), isNull);
    expect(await pendingPhotoRoute(), isNull);
    expect(picker.asked, 0);
  });
}
