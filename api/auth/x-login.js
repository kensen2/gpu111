// api/auth/x-login.js (son hali)
import crypto from 'crypto';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.X_CLIENT_ID,
    redirect_uri: 'https://bighash-game-test.vercel.app/api/auth/x-callback',
    scope: 'users.read tweet.read offline.access',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256'
  });

  // code_verifier'ı da query'ye ekliyoruz (callback'te kullanmak için)
  params.append('code_verifier', codeVerifier);  // ← EKLE

  const authUrl = `https://x.com/i/oauth2/authorize?${params.toString()}`;
  res.redirect(authUrl);
}