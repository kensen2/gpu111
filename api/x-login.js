export default function handler(req, res) {
  console.log('x-login endpoint çağrıldı - method:', req.method);

  if (req.method !== 'GET') {
    console.error('Method not allowed');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientId = process.env.X_CLIENT_ID;
  const clientSecret = process.env.X_CLIENT_SECRET;

  console.log('Client ID:', clientId ? 'var' : 'yok');
  console.log('Client Secret:', clientSecret ? 'var' : 'yok');

  if (!clientId || !clientSecret) {
    console.error('Missing env variables');
    return res.status(500).json({ error: 'Missing credentials' });
  }

  const state = Math.random().toString(36).substring(2);
  const codeVerifier = Math.random().toString(36).substring(2, 15);
  const codeChallenge = codeVerifier; // Basit test için plain (gerçekte SHA256 kullan)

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
    code_challenge_method: 'plain',
  });

  const authUrl = `https://x.com/i/oauth2/authorize?${params.toString()}`;
  console.log('X izin ekranına yönlendiriliyor:', authUrl);

  res.redirect(authUrl);
}