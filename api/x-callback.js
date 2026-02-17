// api/auth/x-callback.js (güncel ve çalışan hali)
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { code, state, code_verifier } = req.query;

  if (!code) {
    return res.status(400).json({ error: 'Missing authorization code' });
  }

  try {
    const tokenResponse = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: 'https://bighash-game-test.vercel.app/api/auth/x-callback',
        code_verifier: code_verifier || ''  // Eğer verifier gelmiyorsa boş bırak, ama gelmeli
      }).toString(),
    });

    const tokenData = await tokenResponse.json();

    if (tokenData.error) {
      console.error('Token error:', tokenData);
      return res.status(400).json({ error: tokenData.error_description || tokenData.error });
    }

    // Username'i al
    const userResponse = await fetch('https://api.x.com/2/users/me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    const userData = await userResponse.json();

    if (userData.errors) {
      return res.status(400).json({ error: userData.errors[0].message });
    }

    // Başarılıysa dashboard'a yönlendir
    res.redirect(`/dashboard?x_username=${userData.data.username}&x_connected=true`);
  } catch (error) {
    console.error('Callback error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}