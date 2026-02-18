export default async function handler(req, res) {
  console.log('Callback called with query:', req.query);
  console.log('Headers:', req.headers);

  const { code, state, code_verifier } = req.query;

  if (!code) {
    console.error('Missing code');
    return res.status(400).json({ error: 'Missing authorization code' });
  }

  try {
    const redirectUri = req.headers.host.includes('localhost') 
      ? 'http://localhost:5173/api/x-callback'
      : `https://${req.headers.host}/api/x-callback`;

    console.log('Using redirect_uri:', redirectUri);

    const tokenResponse = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        code_verifier: code_verifier || ''
      }).toString(),
    });

    const tokenData = await tokenResponse.json();
    console.log('Token response:', tokenData);

    if (tokenData.error) {
      console.error('Token error:', tokenData);
      return res.status(400).json({ error: tokenData.error });
    }

    const userResponse = await fetch('https://api.x.com/2/users/me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const userData = await userResponse.json();
    console.log('User data:', userData);

    if (userData.errors) {
      return res.status(400).json({ error: userData.errors[0].message });
    }

    const inviteCode = Math.random().toString(36).substring(2, 10).toUpperCase();
    console.log('Invite code:', inviteCode);

    res.redirect(`/devnet?x_username=${userData.data.username}&invite_code=${inviteCode}`);
  } catch (error) {
    console.error('Callback error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}