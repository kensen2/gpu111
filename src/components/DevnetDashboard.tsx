import React, { useState, useEffect } from 'react';

const DevnetDashboard = ({ username = '@kensen2', inviteCode = 'ABC123', onBack }) => {
  const [timeLeft, setTimeLeft] = useState(48 * 60 * 60); // 48 saat

  // Timer geriye sayım
  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Örnek leaderboard (Cash City gibi – istersen gerçek veriye çeviririz)
  const leaderboard = [
    { rank: 1, username: '@kensen2', followers: 1200 },
    { rank: 2, username: '@binnur', followers: 850 },
    { rank: 3, username: '@grokfan', followers: 650 },
    { rank: 4, username: '@devnetking', followers: 420 },
  ];

  return (
    <div style={{ background: '#0d1117', color: '#ffffff', minHeight: '100vh', padding: '40px', fontFamily: 'monospace' }}>
      {/* Arka plan efekti (Cash City gibi hafif grid) */}
      <div style={{ position: 'absolute', inset: 0, opacity: 0.08, pointerEvents: 'none' }}>
        <div style={{ width: '100%', height: '100%', background: 'linear-gradient(to right, #80808012 1px, transparent 1px), linear-gradient(to bottom, #80808012 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      </div>

      <div style={{ position: 'relative', zIndex: 1, maxWidth: '1000px', margin: '0 auto' }}>
        {/* Header + Geri Dön */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <h1 style={{ fontSize: '48px', fontWeight: 'bold', color: '#58a6ff' }}>
            BIG HASH GAME
          </h1>
          <button
            onClick={onBack}
            style={{ background: '#444', color: '#fff', padding: '12px 24px', borderRadius: '8px', border: 'none', cursor: 'pointer' }}
          >
            ← Ana Menüye Dön
          </button>
        </div>

        {/* Onay Kutusu */}
        <div style={{
          background: 'linear-gradient(135deg, #1a1a2e, #16213e)',
          padding: '40px',
          borderRadius: '16px',
          textAlign: 'center',
          border: '2px solid #00ffaa',
          marginBottom: '40px',
        }}>
          <div style={{ fontSize: '48px', color: '#00ffaa', marginBottom: '20px' }}>✓ Application Confirmed</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', overflow: 'hidden', border: '3px solid #00ffaa' }}>
              <img src={`https://api.dicebear.com/9.x/avataaars/svg?seed=${username}`} alt="Avatar" style={{ width: '100%', height: '100%' }} />
            </div>
            <div>
              <h2 style={{ fontSize: '32px', color: '#58a6ff' }}>{username}</h2>
              <p style={{ color: '#cccccc' }}>X Bağlantısı Onaylandı</p>
            </div>
          </div>
        </div>

        {/* Invite Code */}
        <div style={{
          background: '#161b22',
          padding: '30px',
          borderRadius: '12px',
          textAlign: 'center',
          marginBottom: '40px',
        }}>
          <h3 style={{ color: '#00ffaa', fontSize: '28px', marginBottom: '20px' }}>Your Invite Code</h3>
          <div style={{ fontSize: '60px', letterSpacing: '12px', fontWeight: 'bold' }}>
            {inviteCode}
          </div>
          <p style={{ marginTop: '20px', color: '#cccccc' }}>
            Bu kodu arkadaşlarınla paylaş, erken erişim hakkı kazan!
          </p>
        </div>

        {/* Timer */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <h3 style={{ color: '#ff3366', fontSize: '24px' }}>Invite Süresi Kalan</h3>
          <div style={{ fontSize: '48px', color: '#ff3366' }}>
            {formatTime(timeLeft)}
          </div>
        </div>

        {/* Follow Butonu */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <a
            href="https://x.com/bighashgame"
            target="_blank"
            style={{
              background: '#1d9bf0',
              color: '#fff',
              padding: '16px 40px',
              borderRadius: '999px',
              textDecoration: 'none',
              fontSize: '20px',
              fontWeight: 'bold',
              display: 'inline-block',
            }}
          >
            @bighashgame'i Takip Et
          </a>
        </div>

        {/* Video Embed */}
        <div style={{ marginTop: '60px', textAlign: 'center' }}>
          <h3 style={{ color: '#58a6ff', fontSize: '24px' }}>Watch on X</h3>
          <iframe
            width="100%"
            height="400"
            src="https://www.youtube.com/embed/dQw4w9WgXcQ" // buraya gerçek intro videosu koy
            title="BIG HASH Intro"
            frameBorder="0"
            allowFullScreen
            style={{ borderRadius: '12px', maxWidth: '800px' }}
          />
        </div>

        {/* Leaderboard */}
        <div style={{ marginTop: '60px' }}>
          <h3 style={{ color: '#00ffaa', textAlign: 'center', fontSize: '28px', marginBottom: '20px' }}>Applied Geos</h3>
          <div style={{ maxWidth: '600px', margin: '0 auto' }}>
            {leaderboard.map((item) => (
              <div key={item.rank} style={{
                background: '#161b22',
                padding: '16px',
                margin: '10px 0',
                borderRadius: '8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderLeft: item.username === username ? '4px solid #00ffaa' : 'none',
              }}>
                <span style={{ fontSize: '20px' }}>{item.rank}. {item.username}</span>
                <span style={{ color: '#58a6ff' }}>{item.followers.toLocaleString()} followers</span>
              </div>
            ))}
          </div>
        </div>

        <p style={{ textAlign: 'center', color: '#888888', marginTop: '60px' }}>
          Check back shortly to see if you received an invite code.
        </p>
      </div>
    </div>
  );
};

export default DevnetDashboard;