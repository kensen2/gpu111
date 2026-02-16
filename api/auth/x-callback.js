// api/auth/x-callback.js
export default async function handler(req, res) {
  const { code, state } = req.query;

  // Cookie'den state ve code_verifier oku
  const cookies = req.headers.cookie?.split('; ') || [];
  const savedState = cookies.find(c => c.startsWith('x_state='))?.split('=')[1];
  const codeVerifier = cookies.find(c => c.startsWith('x_code_verifier='))?.split('=')[1];

  if (!code || !state || state !== savedState) {
    return res.status(400).json({ error: 'Invalid state or code' });
  }

  // Token al
  const tokenResponse = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64')}`,
    },
    body: new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      client_id: process.env.X_CLIENT_ID,
      redirect_uri: `${req.headers.origin || 'https://bighash-game-test.vercel.app'}/api/auth/x-callback`,
      code_verifier: codeVerifier,
    }),
  });

  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok) {
    console.error('Token error:', tokenData);
    return res.status(400).json({ error: 'Token exchange failed' });
  }

  // Kullanıcı bilgisini al (username vs.)
  const userResponse = await fetch('https://api.x.com/2/users/me', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const user = await userResponse.json();

  if (!userResponse.ok) {
    console.error('User info error:', user);
    return res.status(400).json({ error: 'Failed to fetch user info' });
  }

  // Burada kullanıcıyı session'a kaydet veya token dön
  // Örnek basitçe: redirect + query param ile username dön
  const username = user.data.username;
  res.redirect(`/dashboard?x_username=${username}&access_token=${tokenData.access_token}`);
}