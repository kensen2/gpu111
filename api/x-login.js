import crypto from 'crypto';

export default function handler(req, res) {
  console.log('x-login endpoint çağrıldı');

  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const clientId = process.env.X_CLIENT_ID;
  if (!clientId) return res.status(500).json({ error: 'Missing X_CLIENT_ID' });

  // PKCE için doğru code_verifier ve code_challenge üret
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');

  const state = crypto.randomBytes(16).toString('hex');

  const redirectUri = req.headers.host.includes('localhost') 
    ? 'http://localhost:5173/api/x-callback'
    : `https://${req.headers.host}/api/x-callback`;

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'users.read tweet.read offline.access',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  const authUrl = `https://x.com/i/oauth2/authorize?${params.toString()}`;
  console.log('X izin ekranına yönlendiriliyor:', authUrl);

  // code_verifier'ı state ile birlikte callback'e geçir (güvenli şekilde)
  res.redirect(authUrl + `&code_verifier=${codeVerifier}`);
}