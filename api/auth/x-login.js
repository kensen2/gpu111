// api/auth/x-login.js
import crypto from 'crypto';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = codeVerifier; // plain method (daha güvenli S256 istersen söyle)

  // State ve code_verifier'ı cookie'ye yaz (CSRF koruması)
  res.setHeader('Set-Cookie', [
    `x_state=${state}; Path=/; HttpOnly; Secure; SameSite=Strict`,
    `x_code_verifier=${codeVerifier}; Path=/; HttpOnly; Secure; SameSite=Strict`
  ]);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.X_CLIENT_ID,
    redirect_uri: `${req.headers.origin || 'https://bighash-game-test.vercel.app'}/api/auth/x-callback`,
    scope: 'users.read tweet.read offline.access',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'plain'
  });

  const authUrl = `https://x.com/i/oauth2/authorize?${params.toString()}`;
  res.redirect(authUrl);
}