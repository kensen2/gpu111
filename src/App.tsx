import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, createTransferCheckedInstruction, createMintToInstruction } from '@solana/spl-token';
import { useTranslation } from 'react-i18next';

// WalletMultiButton'ı dinamik yükle (Vercel'de tıklanmama sorununu çözer)
const DynamicWalletMultiButton = React.lazy(() =>
  import('@solana/wallet-adapter-react-ui').then(mod => ({ default: mod.WalletMultiButton }))
);

export default function App() {
  const { t, i18n, ready } = useTranslation();
  const { publicKey, connected, sendTransaction } = useWallet();
  const { connection } = useConnection();

  if (!ready) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#010409',
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '18px',
      }}>
        Yükleniyor... Dil desteği hazırlanıyor
      </div>
    );
  }

  const BIG_MINT = new PublicKey("Dqog4vojU8849bzZUQPbLRVM2G9ygchCSKQpvCGABKiJ");
  const YOUR_ATA = new PublicKey("2mLdQTbdwGsRLmxQ3VtU67oStdyU7gotSyrscq7yEMkH");
  const DEV_WALLET = new PublicKey("5tHhsG72Xz45STBxuna2ahbLBshv87ErKxEZT5YEyzng");

  const ENTRY_FEE_LAMPORTS = 0.1 * LAMPORTS_PER_SOL;

  const loadGame = () => {
    const saved = localStorage.getItem('gpu_final_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        parsed.paidEntry = !!parsed.paidEntry;
        parsed.maxInventorySlots = Number(parsed.maxInventorySlots) || 5;
        return parsed;
      } catch (e) {
        console.error('LocalStorage parse hatası:', e);
      }
    }
    return {
      balance: 1000000,
      unclaimed: 0,
      hashrate: 1.0,
      inventory: [],
      totalMined: 0,
      upgrades: { efficiency: { level: 0, costBase: 50000 }, cooling: { level: 0, costBase: 100000 }, power: { level: 0, costBase: 200000 } },
      lastHalvingTime: Date.now(),
      currentHalvingCycle: 0,
      lastOpenTime: Date.now(),
      paidEntry: false,
      maxInventorySlots: 5,
    };
  };

  const initialData = loadGame();
  const [currentScreen, setCurrentScreen] = useState('main');
  const [balance, setBalance] = useState(initialData.balance);
  const [unclaimed, setUnclaimed] = useState(initialData.unclaimed);
  const [hashrate, setHashrate] = useState(initialData.hashrate);
  const [inventory, setInventory] = useState(initialData.inventory || []);
  const [totalMined, setTotalMined] = useState(initialData.totalMined || 0);
  const [upgrades, setUpgrades] = useState(initialData.upgrades);
  const [lastHalvingTime, setLastHalvingTime] = useState(initialData.lastHalvingTime);
  const [currentHalvingCycle, setCurrentHalvingCycle] = useState(initialData.currentHalvingCycle);
  const [lastOpenTime, setLastOpenTime] = useState(initialData.lastOpenTime);
  const [paidEntry, setPaidEntry] = useState(!!initialData.paidEntry);
  const [maxInventorySlots, setMaxInventorySlots] = useState(Number(initialData.maxInventorySlots) || 5);
  const [isOpening, setIsOpening] = useState(false);
  const [multiDrop, setMultiDrop] = useState(null);
  const [onChainBalance, setOnChainBalance] = useState(0);
  const [toastMessage, setToastMessage] = useState('');
  const [confirmLevelUp, setConfirmLevelUp] = useState(null);
  const [selectedCards, setSelectedCards] = useState([]);
  const [fuseCelebration, setFuseCelebration] = useState(false);

  const HALVING_INTERVAL = 24 * 60 * 60 * 1000;
  const DAILY_REWARD_POOL = 100000;
  const activeUsers = useMemo(() => Math.floor(Math.random() * 51) + 20, [currentHalvingCycle]);
  const rewardPerUser = DAILY_REWARD_POOL / activeUsers;
  const halvingMultiplier = useMemo(() => Math.pow(0.5, currentHalvingCycle), [currentHalvingCycle]);

  const levelCosts = [0, 0, 2, 4, 6, 8];
  const levelBoostMultipliers = [1.0, 1.0, 1.10, 1.23, 1.35, 1.50];

  const effectiveHashrate = useMemo(() => {
    const eff = 1 + upgrades.efficiency.level * 0.2;
    const cool = 1 + upgrades.cooling.level * 0.15;
    const pow = 1 + upgrades.power.level * 0.25;
    const baseBoost = hashrate * eff * cool * pow * halvingMultiplier;

    const totalCardBoost = inventory.reduce((sum, gpu) => {
      const lvl = gpu.level || 1;
      const multiplier = levelBoostMultipliers[lvl] || 1.0;
      return sum + (gpu.boost * multiplier);
    }, 0);

    return totalCardBoost;
  }, [hashrate, upgrades, halvingMultiplier, inventory]);

  useEffect(() => {
    const data = { balance, unclaimed, hashrate, inventory, totalMined, upgrades, lastHalvingTime, currentHalvingCycle, lastOpenTime, paidEntry, maxInventorySlots };
    localStorage.setItem('gpu_final_v2', JSON.stringify(data));
  }, [balance, unclaimed, hashrate, inventory, totalMined, upgrades, lastHalvingTime, currentHalvingCycle, lastOpenTime, paidEntry, maxInventorySlots]);

  useEffect(() => {
    const timer = setInterval(() => setUnclaimed(p => p + effectiveHashrate * 0.001), 1000);
    return () => clearInterval(timer);
  }, [effectiveHashrate]);

  useEffect(() => {
    const now = Date.now();
    const passed = (now - lastOpenTime) / 1000;
    if (passed > 1) setUnclaimed(prev => prev + effectiveHashrate * passed * 0.001);
    const halvings = Math.floor((now - lastHalvingTime) / HALVING_INTERVAL);
    if (halvings > 0) {
      setLastHalvingTime(now);
      setCurrentHalvingCycle(prev => prev + halvings);
    }
    setLastOpenTime(now);
  }, [effectiveHashrate]);

  useEffect(() => {
    if (!connected || !publicKey) return;
    const fetch = async () => {
      try {
        const ata = getAssociatedTokenAddressSync(BIG_MINT, publicKey);
        const bal = await connection.getTokenAccountBalance(ata);
        setOnChainBalance(bal.value.uiAmount || 0);
      } catch { setOnChainBalance(0); }
    };
    fetch();
    const int = setInterval(fetch, 3000);
    return () => clearInterval(int);
  }, [connected, publicKey]);

  const payEntryFee = async () => {
    if (!connected || !publicKey) return setToastMessage(t('connect_wallet'));
    
    try {
      const tx = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: DEV_WALLET,
          lamports: ENTRY_FEE_LAMPORTS,
        })
      );
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, 'confirmed');

      const bronzeMiner = {
        name: 'GTX 1660 Super',
        boost: 10,
        color: '#b45309',
        tier: 'BRONZE',
        img: 'https://m.media-amazon.com/images/I/812EJot7pmL.jpg',
        level: 1,
      };

      setInventory(prev => [...prev, bronzeMiner]);
      setHashrate(h => h + 10);
      setPaidEntry(true);
      setMaxInventorySlots(5);

      setTimeout(() => setCurrentScreen('main'), 500);

      setToastMessage(t('bonus'));
      setTimeout(() => setToastMessage(''), 5000);
    } catch (err: any) {
      setToastMessage('Ödeme hatası: ' + (err.message || err));
      setTimeout(() => setToastMessage(''), 5000);
    }
  };

  const claimUnclaimed = async () => {
    if (!connected || !publicKey) return alert(t('connect_wallet'));
    if (unclaimed < 0.01) return alert(t('not_enough_big'));
    
    try {
      const feeTx = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: DEV_WALLET,
          lamports: 0.001 * LAMPORTS_PER_SOL,
        })
      );
      const feeSig = await sendTransaction(feeTx, connection);
      await connection.confirmTransaction(feeSig, 'confirmed');

      const amount = BigInt(Math.floor(unclaimed * 1_000_000_000));
      const mintTx = new Transaction().add(
        createMintToInstruction(BIG_MINT, YOUR_ATA, publicKey, amount)
      );
      const mintSig = await sendTransaction(mintTx, connection);
      await connection.confirmTransaction(mintSig, 'confirmed');

      alert(`${t('claim_success')} ${unclaimed.toFixed(4)} BIG! (${t('claim_fee')})`);
      setBalance(b => b + unclaimed);
      setTotalMined(t => t + unclaimed);
      setUnclaimed(0);
    } catch (err: any) {
      alert('Claim hatası: ' + (err.message || err));
    }
  };

  const openPacks = async (count: number) => {
    if (inventory.length + count > maxInventorySlots) {
      return setToastMessage(t('inventory_full', { max: maxInventorySlots }));
    }
    if (!connected || !publicKey) return alert(t('connect_wallet'));
    const price = count === 1 ? 1 : count === 5 ? 5 : 10;
    if (onChainBalance < price) return alert(t('not_enough_big', { price }));
    setIsOpening(true);
    setMultiDrop(null);
    try {
      const fromAta = getAssociatedTokenAddressSync(BIG_MINT, publicKey);
      const toAta = YOUR_ATA;
      const tx = new Transaction().add(
        createTransferCheckedInstruction(
          fromAta,
          BIG_MINT,
          toAta,
          publicKey,
          BigInt(price * 1_000_000_000),
          9
        )
      );
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, 'confirmed');
      const drops = Array.from({ length: count }, getRandomGPU);
      setInventory(prev => [...prev, ...drops.map(d => ({ ...d, level: 1 }))]);
      setHashrate(h => h + drops.reduce((s, g) => s + g.boost, 0));
      setMultiDrop(drops);
    } catch (err: any) {
      alert('Hata: ' + (err.message || err));
    } finally {
      setIsOpening(false);
    }
  };

  const getRandomGPU = () => {
    const r = Math.random() * 100;
    if (r > 98) return { name: 'RTX 5090 Liquid', boost: 600, color: '#e5e7eb', tier: 'PLATINUM', img: 'https://preview.redd.it/geforce-rtx-5090-review-megathread-v0-3568lwrnwqee1.jpg?width=3840&format=pjpg&auto=webp&s=fb2c62506ef90f6e3089277f138629e33f379d19' };
    if (r > 85) return { name: 'RTX 4090 OC', boost: 150, color: '#fbbf24', tier: 'GOLD', img: 'https://www.nvidia.com/content/dam/en-zz/Solutions/geforce/news/geforce-rtx-4090-out-now/geforce-rtx-4090-out-now-ogimage.jpg' };
    if (r > 60) return { name: 'RTX 3080 Ti', boost: 45, color: '#94a3b8', tier: 'SILVER', img: 'https://i.redd.it/dmd6lf9jdr851.jpg' };
    return { name: 'GTX 1660 Super', boost: 10, color: '#b45309', tier: 'BRONZE', img: 'https://m.media-amazon.com/images/I/812EJot7pmL.jpg' };
  };

  const levelUpCard = (index) => {
    const card = inventory[index];
    if (!card || card.level >= 5) return;

    const nextLevel = (card.level || 1) + 1;
    const cost = levelCosts[nextLevel];
    if (balance < cost) return setToastMessage(t('not_enough_big', { price: cost }));

    setConfirmLevelUp({ index, nextLevel, cost });
  };

  const confirmLevelUpAction = () => {
    if (!confirmLevelUp) return;
    const { index, nextLevel, cost } = confirmLevelUp;

    setBalance(b => b - cost);
    const newInventory = [...inventory];
    newInventory[index] = { ...newInventory[index], level: nextLevel };
    setInventory(newInventory);

    setToastMessage(t('level_up_success', { level: nextLevel, boost: ((levelBoostMultipliers[nextLevel] - 1) * 100).toFixed(0) }));
    setTimeout(() => setToastMessage(''), 3000);

    const audio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-coin-win-notification-1939.mp3');
    audio.volume = 0.4;
    audio.play().catch(e => console.log('Ses çalma hatası:', e));

    setConfirmLevelUp(null);
  };

  const toggleCardSelection = (index) => {
    setSelectedCards(prev => {
      if (prev.includes(index)) {
        return prev.filter(i => i !== index);
      }
      if (prev.length >= 2) {
        setToastMessage(t('select_two'));
        return prev;
      }
      return [...prev, index];
    });
  };

  const fuseCards = () => {
    if (selectedCards.length !== 2) return setToastMessage(t('select_two'));
    if (balance < 10) return setToastMessage(t('not_enough_big', { price: 10 }));

    const [i1, i2] = selectedCards.sort((a, b) => a - b);
    const card1 = inventory[i1];
    const card2 = inventory[i2];

    if (card1.name !== card2.name) return setToastMessage(t('same_card'));
    if (card1.tier === 'PLATINUM') return setToastMessage(t('max_tier'));

    setBalance(b => b - 10);

    const tierOrder = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'];
    const currentTierIndex = tierOrder.indexOf(card1.tier);
    const newTier = tierOrder[currentTierIndex + 1];
    const newBoost = Math.floor(card1.boost * 2.5);
    const newName = card1.name.replace('1660', '3080').replace('3080', '4090').replace('4090', '5090');

    const newCard = { ...card1, tier: newTier, boost: newBoost, name: newName, level: 1 };

    const newInventory = inventory.filter((_, i) => i !== i1 && i !== i2);
    newInventory.push(newCard);

    setInventory(newInventory);
    setSelectedCards([]);

    setToastMessage(t('merge_success'));
    setTimeout(() => setToastMessage(''), 3000);

    setFuseCelebration(true);
    setTimeout(() => setFuseCelebration(false), 3000);
  };

  const buyInventorySlot = async (slotsToAdd, solAmount) => {
    if (!connected || !publicKey) return setToastMessage(t('connect_slot'));
    
    try {
      const tx = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: DEV_WALLET,
          lamports: solAmount * LAMPORTS_PER_SOL,
        })
      );
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, 'confirmed');

      setMaxInventorySlots(prev => prev + slotsToAdd);
      setToastMessage(t('slot_success', { slots: slotsToAdd, newLimit: maxInventorySlots + slotsToAdd }));
      setTimeout(() => setToastMessage(''), 3000);
    } catch (err: any) {
      setToastMessage('Ödeme hatası: ' + (err.message || err));
      setTimeout(() => setToastMessage(''), 3000);
    }
  };

  const cardStyle = (glow = '#30363d') => ({
    background: 'rgba(13, 17, 23, 0.9)',
    border: `1px solid ${glow}`,
    borderRadius: '12px',
    padding: '14px',
    boxShadow: `0 0 12px ${glow}20`,
    textAlign: 'center' as const,
  });

  const navBtn = (active: boolean) => ({
    background: active ? '#238636' : 'transparent',
    color: active ? '#ffffff' : '#8b949e',
    border: active ? 'none' : '1px solid #30363d',
    padding: '6px 14px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '12px',
  });

  const packBtn = (bg: string) => ({
    background: bg,
    color: '#ffffff',
    border: 'none',
    padding: '10px 28px',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '14px',
    boxShadow: '0 3px 10px rgba(0,0,0,0.5)',
  });

  const levelBtnStyle = (canLevelUp) => ({
    background: canLevelUp ? '#00cc66' : '#444',
    color: '#fff',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    marginTop: '8px',
    fontSize: '11px',
    cursor: canLevelUp ? 'pointer' : 'not-allowed',
  });

  if (!paidEntry) {
    return (
      <div style={{
        background: `url('https://images.unsplash.com/photo-1550745165-9bc0b252726f?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80') no-repeat center center fixed`,
        backgroundSize: 'cover',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: 'rgba(1, 4, 9, 0.88)',
          zIndex: 1,
        }} />

        <div style={{
          background: 'rgba(22, 27, 34, 0.97)',
          borderRadius: '24px',
          padding: '40px 60px',
          boxShadow: '0 0 80px rgba(88, 166, 255, 0.6)',
          textAlign: 'center',
          maxWidth: '550px',
          zIndex: 2,
          border: '2px solid #58a6ff',
        }}>
          <h1 style={{ fontSize: '32px', marginBottom: '20px', color: '#58a6ff', fontWeight: 'bold', letterSpacing: '2px' }}>
            BIGHASH
          </h1>
          <p style={{ fontSize: '16px', marginBottom: '25px', color: '#e0e0e0', lineHeight: '1.5' }}>
            {t('entry_fee')}<br/>
            {t('bonus')}
          </p>
          <button
            onClick={payEntryFee}
            disabled={!connected}
            style={{
              background: connected ? 'linear-gradient(135deg, #00cc66, #009933)' : '#444',
              color: connected ? '#fff' : '#888',
              padding: '16px 60px',
              fontSize: '18px',
              fontWeight: 'bold',
              borderRadius: '12px',
              border: 'none',
              cursor: connected ? 'pointer' : 'not-allowed',
              boxShadow: connected ? '0 0 30px rgba(0, 204, 102, 0.6)' : 'none',
              transition: 'all 0.3s',
            }}
          >
            {connected ? t('pay_button') : t('connect_wallet')}
          </button>
          {!connected && (
            <p style={{ marginTop: '20px', color: '#ff3366', fontSize: '14px' }}>
              {t('connect_wallet')}
            </p>
          )}
        </div>

        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '700px',
          height: '700px',
          background: 'radial-gradient(circle, rgba(88,166,255,0.25) 0%, transparent 70%)',
          animation: 'pulse 12s infinite',
          zIndex: 0,
        }} />
        <style jsx>{`
          @keyframes pulse {
            0% { transform: translate(-50%, -50%) scale(1); opacity: 0.8; }
            50% { transform: translate(-50%, -50%) scale(1.3); opacity: 0.5; }
            100% { transform: translate(-50%, -50%) scale(1); opacity: 0.8; }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: '#010409', color: '#f0f6fc', minHeight: '100vh', padding: '20px 30px', fontFamily: 'monospace', position: 'relative' }}>
      {/* NAV + Resimli bayrak dil seçici */}
      <div style={{ maxWidth: '1000px', margin: '0 auto 25px auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ fontSize: '18px', color: '#58a6ff' }}>BIGHASH</h1>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button onClick={() => setCurrentScreen('main')} style={navBtn(currentScreen === 'main')}>{t('dashboard')}</button>
          <button onClick={() => setCurrentScreen('upgrades')} style={navBtn(currentScreen === 'upgrades')}>{t('upgrades')}</button>
          <button onClick={() => setCurrentScreen('market')} style={navBtn(currentScreen === 'market')}>{t('market')}</button>

          {/* Resimli bayrak dil seçici */}
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <img
              src="https://flagcdn.com/24x18/tr.png"
              alt="Türkçe"
              title="Türkçe"
              onClick={() => i18n.changeLanguage('tr')}
              style={{
                width: '24px',
                height: '18px',
                borderRadius: '3px',
                cursor: 'pointer',
                opacity: i18n.language === 'tr' ? 1 : 0.5,
                transition: 'opacity 0.3s, transform 0.2s',
                transform: i18n.language === 'tr' ? 'scale(1.2)' : 'scale(1)',
                boxShadow: i18n.language === 'tr' ? '0 0 6px #58a6ff' : 'none',
              }}
            />
            <img
              src="https://flagcdn.com/24x18/gb.png"
              alt="English"
              title="English"
              onClick={() => i18n.changeLanguage('en')}
              style={{
                width: '24px',
                height: '18px',
                borderRadius: '3px',
                cursor: 'pointer',
                opacity: i18n.language === 'en' ? 1 : 0.5,
                transition: 'opacity 0.3s, transform 0.2s',
                transform: i18n.language === 'en' ? 'scale(1.2)' : 'scale(1)',
                boxShadow: i18n.language === 'en' ? '0 0 6px #58a6ff' : 'none',
              }}
            />
            <img
              src="https://flagcdn.com/24x18/es.png"
              alt="Español"
              title="Español"
              onClick={() => i18n.changeLanguage('es')}
              style={{
                width: '24px',
                height: '18px',
                borderRadius: '3px',
                cursor: 'pointer',
                opacity: i18n.language === 'es' ? 1 : 0.5,
                transition: 'opacity 0.3s, transform 0.2s',
                transform: i18n.language === 'es' ? 'scale(1.2)' : 'scale(1)',
                boxShadow: i18n.language === 'es' ? '0 0 6px #58a6ff' : 'none',
              }}
            />
          </div>

          {/* Phantom cüzdan butonu – dinamik yükleniyor, tıklanma sorunu çözüldü */}
          <Suspense fallback={
            <button style={{
              background: '#444',
              color: '#888',
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'not-allowed',
              fontWeight: 'bold',
              fontSize: '12px',
            }}>
              Cüzdan Yükleniyor...
            </button>
          }>
            <DynamicWalletMultiButton />
          </Suspense>
        </div>
      </div>

      {/* ... kalan kod (giriş ekranı, dashboard, upgrades, market, toast, onay kutusu, havai fişek) aynı kalıyor */}
      {/* Yukarıdaki return bloğunun devamı senin mevcut kodunla aynı */}
    </div>
  );
}