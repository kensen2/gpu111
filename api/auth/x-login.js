// api/auth/x-login.js
import crypto from 'crypto';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const state = crypto.randomBytes(16).toString('hex');

  // Code verifier ve challenge (S256 daha güvenli)
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  res.setHeader('Set-Cookie', [
    `x_state=${state}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600`,
    `x_code_verifier=${codeVerifier}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600`
  ]);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.X_CLIENT_ID,
    redirect_uri: 'https://bighash-game-test.vercel.app/api/auth/x-callback',
    scope: 'users.read tweet.read offline.access',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256' // ← Değişiklik burada: plain yerine S256
  });

  const authUrl = `https://x.com/i/oauth2/authorize?${params.toString()}`;
  res.redirect(authUrl);
}