import { e2eeApi } from '../../api/index.js';
import { getPrivateMaterial, savePrivateMaterial } from './cryptoStorage.js';
import { createDeviceKeyMaterial } from './messageEncryption.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const KDF_ITERATIONS = 310000;
const encode = (value) => {
  const bytes = new Uint8Array(value);
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 32768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  }
  return btoa(binary);
};
const decode = (value) => {
  const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
};

async function deriveBackupKey(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: KDF_ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptBackup(accountMaterial, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(password, salt);
  const encryptedData = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(JSON.stringify(accountMaterial))
  );
  return { encryptedData: encode(encryptedData), salt: encode(salt), iv: encode(iv) };
}

async function signBackup(accountMaterial, backup) {
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    accountMaterial.privateJwks.identityPrivateKey,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const statement = `orbit-account-backup-v1\n${backup.encryptedData}\n${backup.salt}\n${backup.iv}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, encoder.encode(statement));
  return encode(signature);
}

async function decryptBackup(backup, password) {
  try {
    const key = await deriveBackupKey(password, decode(backup.salt));
    const clear = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(backup.iv) },
      key,
      decode(backup.encryptedData)
    );
    const material = JSON.parse(decoder.decode(clear));
    if (material?.accountKeyVersion !== 1 || !material?.privateJwks?.signedPreKeyPrivateKey) {
      throw new Error('The account key backup has an unsupported format');
    }
    return material;
  } catch (error) {
    if (error?.message === 'The account key backup has an unsupported format') throw error;
    throw new Error('This password cannot unlock the message key backup. If you reset your password on another browser, sign in once on a browser that still has the key to update its backup.');
  }
}

function publicFields(material) {
  return {
    identityPublicKey: material.publicRegistration.identityPublicKey,
    signedPreKeyPublic: material.publicRegistration.signedPreKeyPublic,
    signedPreKeySignature: material.publicRegistration.signedPreKeySignature
  };
}

function mergeLegacyKeys(accountMaterial, oldMaterial) {
  const oldKeys = oldMaterial?.privateJwks;
  if (!oldKeys?.deviceId || oldKeys.deviceId === accountMaterial.accountId) return false;
  const legacy = accountMaterial.legacyPrivateJwks || [];
  if (legacy.some((entry) => entry.deviceId === oldKeys.deviceId)) return false;
  accountMaterial.legacyPrivateJwks = [...legacy, oldKeys];
  return true;
}

async function createFromExisting(accountId, existing) {
  if (existing?.privateJwks?.signedPreKeyPrivateKey && existing?.publicRegistration?.signedPreKeyPublic) {
    const privateJwks = { ...existing.privateJwks, deviceId: accountId, oneTimePreKeys: {} };
    const publicRegistration = { ...existing.publicRegistration, deviceId: accountId, oneTimePreKeys: [] };
    return {
      accountKeyVersion: 1,
      accountId,
      privateJwks,
      publicRegistration,
      legacyPrivateJwks: [existing.privateJwks]
    };
  }
  const made = await createDeviceKeyMaterial(accountId, 0);
  return { accountKeyVersion: 1, accountId, ...made, legacyPrivateJwks: [] };
}

export async function initializeAccountKey(userId, password) {
  const accountId = String(userId || '');
  if (!accountId || !password) throw new Error('Account ID and current password are required to unlock message encryption');

  const localMaterial = await getPrivateMaterial(accountId).catch(() => null);
  const remote = await e2eeApi.accountKeys();
  let accountMaterial;

  if (remote?.accountKeys?.identityPublicKey) {
    if (!remote?.keyBackup?.encryptedData || !remote?.keyBackup?.salt || !remote?.keyBackup?.iv) {
      throw new Error('Your account encryption backup is incomplete. Contact support before clearing this browser’s data.');
    }
    try {
      accountMaterial = await decryptBackup(remote.keyBackup, password);
    } catch (error) {
      const localMatchesAccount = localMaterial?.accountKeyVersion === 1 &&
        localMaterial?.publicRegistration?.identityPublicKey === remote.accountKeys.identityPublicKey &&
        localMaterial?.publicRegistration?.signedPreKeyPublic === remote.accountKeys.signedPreKeyPublic;
      if (!localMatchesAccount) throw error;
      accountMaterial = localMaterial;
      const rotatedBackup = await encryptBackup(accountMaterial, password);
      await e2eeApi.updateAccountKeyBackup({ ...rotatedBackup, backupSignature: await signBackup(accountMaterial, rotatedBackup) });
    }
    if (accountMaterial.accountId !== accountId) throw new Error('This encryption backup belongs to a different account');
    if (accountMaterial.publicRegistration?.identityPublicKey !== remote.accountKeys.identityPublicKey ||
        accountMaterial.publicRegistration?.signedPreKeyPublic !== remote.accountKeys.signedPreKeyPublic) {
      throw new Error('The account encryption backup does not match this account’s public key');
    }
    if (mergeLegacyKeys(accountMaterial, localMaterial)) {
      const backup = await encryptBackup(accountMaterial, password);
      await e2eeApi.updateAccountKeyBackup({ ...backup, backupSignature: await signBackup(accountMaterial, backup) });
    }
  } else {
    accountMaterial = await createFromExisting(accountId, localMaterial);
    const backup = await encryptBackup(accountMaterial, password);
    try {
      await e2eeApi.createAccountKeys({ ...publicFields(accountMaterial), ...backup, backupSignature: await signBackup(accountMaterial, backup) });
    } catch (error) {
      if (error?.response?.status !== 409) throw error;
      const winner = await e2eeApi.accountKeys();
      if (!winner?.accountKeys?.identityPublicKey || !winner?.keyBackup?.encryptedData) throw error;
      accountMaterial = await decryptBackup(winner.keyBackup, password);
      if (accountMaterial.accountId !== accountId || accountMaterial.publicRegistration?.identityPublicKey !== winner.accountKeys.identityPublicKey ||
          accountMaterial.publicRegistration?.signedPreKeyPublic !== winner.accountKeys.signedPreKeyPublic) {
        throw new Error('The account encryption backup does not match this account’s public key');
      }
      if (mergeLegacyKeys(accountMaterial, localMaterial)) {
        const mergedBackup = await encryptBackup(accountMaterial, password);
        await e2eeApi.updateAccountKeyBackup({ ...mergedBackup, backupSignature: await signBackup(accountMaterial, mergedBackup) });
      }
    }
  }

  accountMaterial.publicRegistration = {
    ...accountMaterial.publicRegistration,
    ...remote?.accountKeys,
    deviceId: accountId,
    oneTimePreKeys: []
  };
  await savePrivateMaterial(accountMaterial, accountId);
  return accountMaterial;
}
