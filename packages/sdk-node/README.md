# @verify-id/sdk-node

Server-side Node.js client for verifying Solana wallets, DIDs, and offline Ed25519 issuer signatures.

```js
import { createVerifyIdClient, requireVerifiedWallet } from '@verify-id/sdk-node';

const verifyId = createVerifyIdClient({ apiUrl: 'http://localhost:4000/api' });

const status = await verifyId.verifyWallet(walletAddress, { verificationType: 'Real Identity (KYC)' });
const offlineCheck = await verifyId.verifyOfflineCredential(exportedCredential);
```
