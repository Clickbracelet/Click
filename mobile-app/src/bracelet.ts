import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { BleManager, State, type Device } from 'react-native-ble-plx';

// The Bluetooth contract a bracelet (or nRF Connect standing in for one) must serve.
// See BLUETOOTH.md. iPhones acting as a bracelet can only advertise a name and service
// UUIDs, so the ID is a readable characteristic rather than part of the advertisement.
export const BRACELET_SERVICE_UUID = 'C11C0001-6B1A-4D2B-9C3E-0A1B2C3D4E5F';
export const BRACELET_ID_CHAR_UUID = 'C11C0002-6B1A-4D2B-9C3E-0A1B2C3D4E5F';

let manager: BleManager | null = null;

// Expo Go doesn't include the native Bluetooth module, so only create the manager
// when it's there: the development and release builds have it.
const getManager = () => {
  if (!NativeModules.BlePlx) {
    throw new Error('Bluetooth needs the Click development build. Expo Go can’t use Bluetooth.');
  }
  manager ??= new BleManager();
  return manager;
};

// Resolves once Bluetooth is on. Off, denied or unsupported reject straight away.
const waitForPoweredOn = (ble: BleManager, timeoutMs: number) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      subscription.remove();
      reject(new Error('Bluetooth didn’t start. Try again.'));
    }, timeoutMs);
    const finish = (error?: Error) => {
      clearTimeout(timer);
      subscription.remove();
      if (error) reject(error);
      else resolve();
    };
    // The current state is sent first, then any changes (for example the permission prompt).
    const subscription = ble.onStateChange((state) => {
      if (state === State.PoweredOn) finish();
      else if (state === State.PoweredOff) finish(new Error('Turn on Bluetooth, then try again.'));
      else if (state === State.Unauthorized) finish(new Error('Allow Bluetooth for Click in Settings, then try again.'));
      else if (state === State.Unsupported) finish(new Error('This device doesn’t support Bluetooth LE.'));
    }, true);
  });

// Android 12+ asks at run time. iOS asks on first use, from NSBluetoothAlwaysUsageDescription.
const requestAndroidPermissions = async () => {
  if (Platform.OS !== 'android') return;
  if (Platform.Version < 31) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    if (result !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Allow location for Click to find your bracelet.');
    return;
  }
  const results = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
  ]);
  if (Object.values(results).some((result) => result !== PermissionsAndroid.RESULTS.GRANTED)) {
    throw new Error('Allow Nearby devices for Click to find your bracelet.');
  }
};

// Scans for the first device advertising the bracelet service.
const findBracelet = (ble: BleManager, timeoutMs: number) =>
  new Promise<Device>((resolve, reject) => {
    let done = false;
    const finish = (error: Error | null, device?: Device) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      void ble.stopDeviceScan();
      if (device) resolve(device);
      else reject(error);
    };
    const timer = setTimeout(
      () => finish(new Error('No bracelet found nearby. Make sure it’s advertising and close to this phone.')),
      timeoutMs,
    );
    ble
      .startDeviceScan([BRACELET_SERVICE_UUID], null, (error, device) => {
        if (error) finish(error);
        else if (device) finish(null, device);
      })
      .catch((error: Error) => finish(error));
  });

// Finds the nearest bracelet, connects, reads its ID and disconnects.
export const readBraceletId = async (timeoutMs = 15000): Promise<string> => {
  const ble = getManager();
  await requestAndroidPermissions();
  await waitForPoweredOn(ble, 10000);
  const found = await findBracelet(ble, timeoutMs);
  try {
    const device = await found.connect({ timeout: 10000 });
    await device.discoverAllServicesAndCharacteristics();
    const characteristic = await device.readCharacteristicForService(BRACELET_SERVICE_UUID, BRACELET_ID_CHAR_UUID);
    const id = characteristic.value ? atob(characteristic.value).trim() : '';
    if (!id) throw new Error('The bracelet didn’t send an ID.');
    return id;
  } finally {
    await found.cancelConnection().catch(() => undefined);
  }
};
