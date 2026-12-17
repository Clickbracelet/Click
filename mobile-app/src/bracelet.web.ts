// Browsers (and Safari on iPhone in particular) can't reach the bracelet, so the website
// never loads the native Bluetooth module. bracelet.ts is the phone app's version.
export const BRACELET_SERVICE_UUID = 'C11C0001-6B1A-4D2B-9C3E-0A1B2C3D4E5F';
export const BRACELET_ID_CHAR_UUID = 'C11C0002-6B1A-4D2B-9C3E-0A1B2C3D4E5F';

export const readBraceletId = async (_timeoutMs?: number): Promise<string> => {
  throw new Error('Bluetooth bracelets work in the Click phone app, not the website.');
};
