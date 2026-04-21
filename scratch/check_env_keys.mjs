const secret = process.env.UPLOADTHING_SECRET;
const appId = process.env.UPLOADTHING_APP_ID;

console.log('UPLOADTHING_SECRET:', secret ? 'EXISTS' : 'MISSING');
console.log('UPLOADTHING_APP_ID:', appId ? 'EXISTS' : 'MISSING');

if (secret) {
  // Typical format: sk_live_8e3... or sk_test_8e3...
  const parts = secret.split('_');
  if (parts.length >= 3) {
    const extractedId = parts[2].substring(0, 12); // App IDs are usually longer but the first part is often consistent
    console.log('Extracted partial ID from secret:', extractedId + '...');
  }
}
