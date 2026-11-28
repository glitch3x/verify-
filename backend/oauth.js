import crypto from 'node:crypto';

const OAUTH_PROVIDERS = {
  github: {
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    userUrl: 'https://api.github.com/user',
    scope: 'read:user',
    clientIdEnv: 'GITHUB_CLIENT_ID',
    clientSecretEnv: 'GITHUB_CLIENT_SECRET',
  },
  discord: {
    authorizeUrl: 'https://discord.com/api/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    userUrl: 'https://discord.com/api/users/@me',
    scope: 'identify',
    clientIdEnv: 'DISCORD_CLIENT_ID',
    clientSecretEnv: 'DISCORD_CLIENT_SECRET',
  },
};

export function getProviderConfig(provider) {
  const key = String(provider || '').toLowerCase();
  const cfg = OAUTH_PROVIDERS[key];
  if (!cfg) return null;
  return {
    key,
    ...cfg,
    clientId: process.env[cfg.clientIdEnv] || '',
    clientSecret: process.env[cfg.clientSecretEnv] || '',
  };
}

export function buildAuthorizeUrl({ providerConfig, state, redirectUri }) {
  const params = new URLSearchParams({
    client_id: providerConfig.clientId,
    redirect_uri: redirectUri,
    scope: providerConfig.scope,
    state,
    response_type: 'code',
  });
  return `${providerConfig.authorizeUrl}?${params.toString()}`;
}

export async function exchangeOAuthCode({ providerConfig, code, redirectUri }) {
  const body = new URLSearchParams({
    client_id: providerConfig.clientId,
    client_secret: providerConfig.clientSecret,
    code,
    redirect_uri: redirectUri,
  });
  if (providerConfig.key === 'discord') {
    body.set('grant_type', 'authorization_code');
  }

  const tokenRes = await fetch(providerConfig.tokenUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });
  if (!tokenRes.ok) {
    throw new Error(`OAuth token exchange failed (${tokenRes.status})`);
  }
  const tokenJson = await tokenRes.json();
  if (!tokenJson.access_token) {
    throw new Error('OAuth access token missing from provider response.');
  }

  const userRes = await fetch(providerConfig.userUrl, {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: 'application/json',
      'User-Agent': 'verify-id-backend',
    },
  });
  if (!userRes.ok) {
    throw new Error(`OAuth profile lookup failed (${userRes.status})`);
  }
  const userJson = await userRes.json();
  const handle = userJson.login || userJson.username || String(userJson.id || '');
  if (!handle) {
    throw new Error('Unable to resolve verified handle from OAuth profile.');
  }
  const commitment = crypto
    .createHash('sha256')
    .update(`social:${providerConfig.key}:${handle.toLowerCase()}`)
    .digest('hex');

  return { handle, commitment };
}
