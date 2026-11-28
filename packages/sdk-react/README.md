# @verify-id/sdk-react

React provider and hook for integrating Verify-ID credential checks and popup/redirect issuance into any Solana or Web3 React app.

## Usage

```jsx
import { VerifyProvider, useVerify } from '@verify-id/sdk-react';

function App() {
  return (
    <VerifyProvider
      apiUrl="https://api.verify-id.app/api"
      verifyAppUrl="https://verify-id.app"
      programId="Ver1fy1D11111111111111111111111111111111111"
    >
      <Gate />
    </VerifyProvider>
  );
}

function Gate() {
  const { verify, checkStatus, credential, loading } = useVerify();

  return (
    <button disabled={loading} onClick={() => verify(walletAddress, { verificationType: 'Social Proof' })}>
      {credential ? `Verified (${credential.did})` : 'Verify with Verify-ID'}
    </button>
  );
}
```
