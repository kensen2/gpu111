export default async function handler(req, res) {
  console.log('x-callback endpoint çağrıldı - query:', req.query);

  const { code, state, code_verifier, error, error_description } = req.query;

  if (error) {
    console.error('X error:', error, error_description);
    return res.redirect(`/?error=${error}`);
  }

  if (!code || !code_verifier) {
    console.error('Missing code or code_verifier');
    return res.status(400).json({ error: 'Missing required parameters' });
  }

  try {
    const clientId = process.env.X_CLIENT_ID;
    const clientSecret = process.env.X_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      console.error('Missing env variables');
      return res.status(500).json({ error: 'Server configuration error' });
    }

    const redirectUri = `https://${req.headers.host}/api/x-callback`;

    console.log('Token exchange - redirect_uri:', redirectUri);

    const tokenResponse = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        code_verifier: code_verifier
      }).toString(),
    });

    const tokenData = await tokenResponse.json();
    console.log('Token response:', tokenData);

    if (tokenData.error) {
      console.error('Token error:', tokenData);
      return res.redirect(`/?error=${tokenData.error}`);
    }

    const userResponse = await fetch('https://api.x.com/2/users/me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const userData = await userResponse.json();
    console.log('User data:', userData);

    if (userData.errors) {
      return res.redirect('/?error=user_failed');
    }

    const inviteCode = Math.random().toString(36).substring(2, 10).toUpperCase();
    console.log('Invite code:', inviteCode);

    res.redirect(`/devnet?x_username=${userData.data.username}&invite_code=${inviteCode}`);
  } catch (error) {
    console.error('Callback error:', error);
    res.redirect('/?error=callback_failed');
  }
}