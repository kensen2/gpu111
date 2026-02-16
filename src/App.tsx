import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, createTransferInstruction, createMintToInstruction } from '@solana/spl-token';
import { useTranslation } from 'react-i18next';

// WalletMultiButton'ı lazy yükle
const DynamicWalletMultiButton = React.lazy(() =>
  import('@solana/wallet-adapter-react-ui').then(mod => ({ default: mod.WalletMultiButton }))
);

interface GPU {
  name: string;
  boost: number;
  color: string;
  tier: string;
  img: string;
  level: number;
  energy: number;
  lastEnergyUpdate: number;
}

export default function App() {
  const { t, i18n, ready } = useTranslation();
  const { publicKey, connected, sendTransaction } = useWallet();
  const { connection } = useConnection();

  if (!ready) {
    return <div style={{ minHeight: '100vh', background: '#010409', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Yükleniyor...</div>;
  }

  const BIG_MINT = new PublicKey("Dqog4vojU8849bzZUQPbLRVM2G9ygchCSKQpvCGABKiJ");
  const YOUR_ATA = new PublicKey("2mLdQTbdwGsRLmxQ3VtU67oStdyU7gotSyrscq7yEMkH");
  const DEV_WALLET = new PublicKey("5tHhsG72Xz45STBxuna2ahbLBshv87ErKxEZT5YEyzng");

  const ENTRY_FEE_LAMPORTS = 0.1 * LAMPORTS_PER_SOL;

  const ENERGY_DECAY_RATE = 10;
  const REPAIR_COST = 10;
  const TEST_DECAY_INTERVAL = 360000;
  const REPAIR_ENERGY_THRESHOLD = 20;
  const DAILY_POOL = 100000;

  const loadGame = () => {
    const saved = localStorage.getItem('gpu_final_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        parsed.paidEntry = parsed.paidEntry === true;
        parsed.maxInventorySlots = Number(parsed.maxInventorySlots) || 5;
        parsed.inventory = parsed.inventory?.map((g: any) => ({
          ...g,
          energy: g.energy ?? 100,
          lastEnergyUpdate: g.lastEnergyUpdate ?? Date.now()
        })) || [];
        return parsed;
      } catch (e) {
        console.error('LocalStorage parse hatası:', e);
        localStorage.removeItem('gpu_final_v2');
      }
    }
    return {
      balance: 1000000,
      unclaimed: 0,
      hashrate: 1.0,
      inventory: [],
      totalMined: 0,
      upgrades: { efficiency: { level: 0 }, cooling: { level: 0 }, power: { level: 0 } },
      lastHalvingTime: Date.now(),
      currentHalvingCycle: 0,
      lastOpenTime: Date.now(),
      paidEntry: false,
      maxInventorySlots: 5,
    };
  };

  const initialData = loadGame();

  const [currentScreen, setCurrentScreen] = useState<'main' | 'upgrades' | 'market'>('main');
  const [balance, setBalance] = useState(initialData.balance);
  const [unclaimed, setUnclaimed] = useState(initialData.unclaimed);
  const [hashrate, setHashrate] = useState(initialData.hashrate);
  const [inventory, setInventory] = useState<GPU[]>(initialData.inventory);
  const [totalMined, setTotalMined] = useState(initialData.totalMined);
  const [upgrades] = useState(initialData.upgrades);
  const [lastHalvingTime, setLastHalvingTime] = useState(initialData.lastHalvingTime);
  const [currentHalvingCycle, setCurrentHalvingCycle] = useState(initialData.currentHalvingCycle);
  const [lastOpenTime, setLastOpenTime] = useState(initialData.lastOpenTime);
  const [paidEntry, setPaidEntry] = useState(!!initialData.paidEntry);
  const [maxInventorySlots, setMaxInventorySlots] = useState(initialData.maxInventorySlots);
  const [isOpening, setIsOpening] = useState(false);
  const [multiDrop, setMultiDrop] = useState<GPU[] | null>(null);
  const [onChainBalance, setOnChainBalance] = useState(0);
  const [toastMessage, setToastMessage] = useState('');
  const [confirmLevelUp, setConfirmLevelUp] = useState<{ index: number; nextLevel: number; cost: number } | null>(null);
  const [confirmRepair, setConfirmRepair] = useState<number | null>(null);
  const [selectedCards, setSelectedCards] = useState<number[]>([]);
  const [fuseCelebration, setFuseCelebration] = useState(false);

  const HALVING_INTERVAL = 24 * 60 * 60 * 1000;

  const levelCosts = [0, 0, 2, 4, 6, 8];
  const levelBoostMultipliers = [1.0, 1.0, 1.10, 1.23, 1.35, 1.50];

  const activeUsers = useMemo(() => Math.floor(Math.random() * 51) + 20, [currentHalvingCycle]);
  const dailyPerUser = DAILY_POOL / activeUsers;
  const perSecondPerUser = dailyPerUser / 86400;

  // Sayfa yüklendiğinde verileri yükle
  useEffect(() => {
    const data = loadGame();
    setPaidEntry(!!data.paidEntry);
    setBalance(data.balance || 1000000);
    setUnclaimed(data.unclaimed || 0);
    setHashrate(data.hashrate || 1.0);
    setInventory(data.inventory || []);
    setTotalMined(data.totalMined || 0);
    setLastHalvingTime(data.lastHalvingTime || Date.now());
    setCurrentHalvingCycle(data.currentHalvingCycle || 0);
    setLastOpenTime(data.lastOpenTime || Date.now());
    setMaxInventorySlots(data.maxInventorySlots || 5);
  }, []);

  // Değişikliklerde localStorage'a kaydet
  useEffect(() => {
    const data = {
      balance, unclaimed, hashrate, inventory, totalMined,
      lastHalvingTime, currentHalvingCycle, lastOpenTime,
      paidEntry, maxInventorySlots
    };
    localStorage.setItem('gpu_final_v2', JSON.stringify(data));
  }, [balance, unclaimed, hashrate, inventory, totalMined, lastHalvingTime, currentHalvingCycle, lastOpenTime, paidEntry, maxInventorySlots]);

  // Enerji düşüşü
  useEffect(() => {
    const interval = setInterval(() => {
      setInventory(prev => prev.map(gpu => {
        const now = Date.now();
        const passed = (now - gpu.lastEnergyUpdate) / TEST_DECAY_INTERVAL;
        const decay = passed * ENERGY_DECAY_RATE;
        return { ...gpu, energy: Math.max(0, gpu.energy - decay), lastEnergyUpdate: now };
      }));
    }, TEST_DECAY_INTERVAL);

    return () => clearInterval(interval);
  }, []);

  const effectiveHashrate = useMemo(() => {
    return inventory.reduce((sum, gpu) => {
      const effectiveBoost = gpu.energy > 0 ? gpu.boost : 0;
      const lvl = gpu.level || 1;
      return sum + effectiveBoost * (levelBoostMultipliers[lvl] || 1);
    }, 0);
  }, [inventory]);

  // BIG kazancı
  useEffect(() => {
    const timer = setInterval(() => {
      const ratio = effectiveHashrate / 100;
      setUnclaimed(p => p + perSecondPerUser * ratio);
    }, 1000);
    return () => clearInterval(timer);
  }, [effectiveHashrate, activeUsers]);

  // Offline zaman hesabı
  useEffect(() => {
    const now = Date.now();
    const passed = (now - lastOpenTime) / 1000;
    if (passed > 1) {
      const ratio = effectiveHashrate / 100;
      setUnclaimed(prev => prev + perSecondPerUser * ratio * passed);
    }
    const halvings = Math.floor((now - lastHalvingTime) / HALVING_INTERVAL);
    if (halvings > 0) {
      setLastHalvingTime(now);
      setCurrentHalvingCycle(prev => prev + halvings);
    }
    setLastOpenTime(now);
  }, [effectiveHashrate, activeUsers]);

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

      const bronzeMiner: GPU = {
        name: 'GTX 1660 Super',
        boost: 10,
        color: '#b45309',
        tier: 'BRONZE',
        img: 'https://m.media-amazon.com/images/I/812EJot7pmL.jpg',
        level: 1,
        energy: 100,
        lastEnergyUpdate: Date.now(),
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
        createTransferInstruction(
          fromAta,
          toAta,
          publicKey,
          BigInt(price * 1_000_000_000)
        )
      );
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, 'confirmed');
      const drops = Array.from({ length: count }, getRandomGPU);
      setInventory(prev => [...prev, ...drops.map(d => ({ ...d, level: 1, energy: 100, lastEnergyUpdate: Date.now() }))]);
      setHashrate(h => h + drops.reduce((s, g) => s + g.boost, 0));
      setMultiDrop(drops);
    } catch (err: any) {
      alert('Hata: ' + (err.message || err));
    } finally {
      setIsOpening(false);
    }
  };

  const getRandomGPU = (): GPU => {
    const r = Math.random() * 100;
    if (r > 98) return { name: 'RTX 5090 Liquid', boost: 600, color: '#e5e7eb', tier: 'PLATINUM', img: 'https://preview.redd.it/geforce-rtx-5090-review-megathread-v0-3568lwrnwqee1.jpg?width=3840&format=pjpg&auto=webp&s=fb2c62506ef90f6e3089277f138629e33f379d19', level: 1, energy: 100, lastEnergyUpdate: Date.now() };
    if (r > 85) return { name: 'RTX 4090 OC', boost: 150, color: '#fbbf24', tier: 'GOLD', img: 'https://www.nvidia.com/content/dam/en-zz/Solutions/geforce/news/geforce-rtx-4090-out-now/geforce-rtx-4090-out-now-ogimage.jpg', level: 1, energy: 100, lastEnergyUpdate: Date.now() };
    if (r > 60) return { name: 'RTX 3080 Ti', boost: 45, color: '#94a3b8', tier: 'SILVER', img: 'https://i.redd.it/dmd6lf9jdr851.jpg', level: 1, energy: 100, lastEnergyUpdate: Date.now() };
    return { name: 'GTX 1660 Super', boost: 10, color: '#b45309', tier: 'BRONZE', img: 'https://m.media-amazon.com/images/I/812EJot7pmL.jpg', level: 1, energy: 100, lastEnergyUpdate: Date.now() };
  };

  const levelUpCard = (index: number) => {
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

  const toggleCardSelection = (index: number) => {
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

    const newCard: GPU = { ...card1, tier: newTier, boost: newBoost, name: newName, level: 1, energy: card1.energy, lastEnergyUpdate: card1.lastEnergyUpdate };

    const newInventory = inventory.filter((_, i) => i !== i1 && i !== i2);
    newInventory.push(newCard);

    setInventory(newInventory);
    setSelectedCards([]);

    setToastMessage(t('merge_success'));
    setTimeout(() => setToastMessage(''), 3000);

    setFuseCelebration(true);
    setTimeout(() => setFuseCelebration(false), 3000);
  };

  const buyInventorySlot = async (slotsToAdd: number, solAmount: number) => {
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

  const requestRepair = (index: number) => {
    if (balance < REPAIR_COST) return setToastMessage('Yeterli BIG yok!');
    setConfirmRepair(index);
  };

  const confirmRepairAction = () => {
    if (confirmRepair === null) return;
    const index = confirmRepair;
    setBalance(b => b - REPAIR_COST);
    setInventory(prev => {
      const newInv = [...prev];
      newInv[index] = { ...newInv[index], energy: 100, lastEnergyUpdate: Date.now() };
      return newInv;
    });
    setToastMessage('Kart tamir edildi! (+100 enerji)');
    setTimeout(() => setToastMessage(''), 3000);
    setConfirmRepair(null);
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

  const levelBtnStyle = (canLevelUp: boolean) => ({
    background: canLevelUp ? '#00cc66' : '#444',
    color: '#fff',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    marginTop: '8px',
    fontSize: '11px',
    cursor: canLevelUp ? 'pointer' : 'not-allowed',
  });

  // Giriş ekranı (0.1 SOL ücret)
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
          <Suspense fallback={
            <button style={{
              background: '#444',
              color: '#888',
              padding: '16px 60px',
              fontSize: '18px',
              fontWeight: 'bold',
              borderRadius: '12px',
              border: 'none',
              cursor: 'not-allowed',
            }}>
              Cüzdan Yükleniyor...
            </button>
          }>
            <DynamicWalletMultiButton />
          </Suspense>
          {connected && (
            <button
              onClick={payEntryFee}
              style={{
                background: 'linear-gradient(135deg, #00cc66, #009933)',
                color: '#fff',
                padding: '16px 60px',
                fontSize: '18px',
                fontWeight: 'bold',
                borderRadius: '12px',
                border: 'none',
                cursor: 'pointer',
                marginTop: '20px',
                boxShadow: '0 0 30px rgba(0, 204, 102, 0.6)',
              }}
            >
              0.1 SOL Öde ve Giriş Yap
            </button>
          )}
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

          {/* Phantom cüzdan butonu */}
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

      {/* Ekranlar */}
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        {currentScreen === 'main' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Üst Kartlar */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div style={cardStyle('#facc15')}>
                <div style={{ fontSize: '12px', color: '#8b949e' }}>{t('balance')}</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#facc15' }}>
                  {balance.toLocaleString()} BIG
                </div>
              </div>
              <div style={cardStyle('#8957e5')}>
                <div style={{ fontSize: '12px', color: '#8b949e' }}>{t('hashrate')}</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#8957e5' }}>
                  {effectiveHashrate.toFixed(1)} GH/s
                </div>
              </div>
              <div style={cardStyle('#56d364')}>
                <div style={{ fontSize: '12px', color: '#8b949e' }}>{t('total_mined')}</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#56d364' }}>
                  {totalMined.toFixed(2)} BIG
                </div>
              </div>
            </div>

            {/* Daily Pool */}
            <div style={cardStyle('#a855f7')}>
              <div style={{ fontSize: '13px', color: '#8b949e' }}>{t('daily_pool')}</div>
              <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#a855f7' }}>
                100.000 BIG
              </div>
              <div style={{ fontSize: '12px', color: '#8b949e', marginTop: '6px' }}>
                Aktif ~{activeUsers} kişi • Kişi başı ~{(DAILY_POOL / activeUsers).toFixed(2)} BIG
              </div>
            </div>

            {/* CLAIM */}
            <div style={{ ...cardStyle('#ff3366'), padding: '20px', textAlign: 'center' }}>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#ff3366', marginBottom: '12px' }}>
                {unclaimed.toFixed(4)} BIG
              </div>
              <button
                onClick={claimUnclaimed}
                style={{
                  background: 'linear-gradient(135deg, #ff3366, #cc0066)',
                  color: '#fff',
                  padding: '10px 45px',
                  borderRadius: '10px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 0 20px #ff336680',
                }}
              >
                {t('claim')} ({t('claim_fee')})
              </button>
            </div>

            {/* GPU Koleksiyonu */}
            <div style={cardStyle('#30363d')}>
              <h2 style={{ marginBottom: '14px', textAlign: 'center', fontSize: '18px' }}>
                {t('my_cards')} ({inventory.length}/{maxInventorySlots})
              </h2>

              {inventory.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#8b949e', fontSize: '13px' }}>
                  {t('no_cards')}
                </p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '10px' }}>
                  {inventory.map((gpu, index) => {
                    const currentLevel = gpu.level || 1;
                    const nextLevel = currentLevel + 1;
                    const cost = levelCosts[nextLevel] || 0;
                    const canLevelUp = currentLevel < 5 && balance >= cost;
                    const currentMultiplier = levelBoostMultipliers[currentLevel] || 1.0;
                    const currentBoost = gpu.boost * currentMultiplier;
                    const energyPercent = Math.floor(gpu.energy);
                    const isDead = energyPercent <= 0;
                    const canRepair = energyPercent <= REPAIR_ENERGY_THRESHOLD && balance >= REPAIR_COST;

                    return (
                      <div key={index} style={{ background: '#161b22', padding: '8px', borderRadius: '8px', borderLeft: `3px solid ${gpu.color}` }}>
                        <div style={{ fontSize: '9px', color: gpu.color, fontWeight: 'bold' }}>{gpu.tier}</div>
                        <div style={{ fontSize: '11px', fontWeight: 'bold', margin: '3px 0' }}>{gpu.name}</div>
                        <img src={gpu.img} alt={gpu.name} style={{ width: '100%', height: '70px', objectFit: 'contain', borderRadius: '6px' }} />
                        <div style={{ color: isDead ? '#ff3366' : '#56d364', fontSize: '11px', marginTop: '3px' }}>
                          +{isDead ? 0 : currentBoost.toFixed(1)} GH/s ({t('level')} {currentLevel})
                        </div>

                        {/* Enerji Barı */}
                        <div style={{
                          background: '#333',
                          height: '8px',
                          borderRadius: '4px',
                          marginTop: '6px',
                          overflow: 'hidden',
                        }}>
                          <div style={{
                            background: energyPercent > 50 ? '#00cc66' : energyPercent > 20 ? '#ffaa00' : '#ff3366',
                            width: `${energyPercent}%`,
                            height: '100%',
                            transition: 'width 0.5s',
                          }} />
                        </div>
                        <div style={{ fontSize: '10px', color: '#888', marginTop: '4px' }}>
                          Enerji: {energyPercent}%
                        </div>

                        {/* Tamir Butonu */}
                        <button
                          onClick={() => requestRepair(index)}
                          disabled={!canRepair}
                          style={{
                            background: canRepair ? '#00cc66' : '#444',
                            color: '#fff',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            marginTop: '8px',
                            fontSize: '11px',
                            cursor: canRepair ? 'pointer' : 'not-allowed',
                            opacity: canRepair ? 1 : 0.5,
                            width: '100%',
                          }}
                        >
                          Tamir ({REPAIR_COST} BIG)
                        </button>

                        {currentLevel < 5 ? (
                          <button
                            onClick={() => levelUpCard(index)}
                            disabled={!canLevelUp}
                            title={`Maliyet: ${cost} BIG`}
                            style={levelBtnStyle(canLevelUp)}
                          >
                            {t('level_up', { next: nextLevel, cost })}
                          </button>
                        ) : (
                          <div style={{ marginTop: '6px', fontSize: '10px', color: '#888' }}>{t('max_level')}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {currentScreen === 'upgrades' && (
          <div style={cardStyle('#30363d')}>
            <h2 style={{ marginBottom: '28px', textAlign: 'center', fontSize: '24px' }}>{t('upgrades')}</h2>
            {/* Slot Satın Alma Bölümü */}
            <div style={{ marginBottom: '30px' }}>
              <h3 style={{ color: '#58a6ff', marginBottom: '12px' }}>{t('slot_title')}</h3>
              <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button onClick={() => buyInventorySlot(5, 0.1)} disabled={!connected} style={packBtn('#21262d')}>
                  {t('slot_5')}
                </button>
                <button onClick={() => buyInventorySlot(10, 0.3)} disabled={!connected} style={packBtn('#238636')}>
                  {t('slot_10')}
                </button>
                <button onClick={() => buyInventorySlot(15, 0.5)} disabled={!connected} style={packBtn('#8957e5')}>
                  {t('slot_15')}
                </button>
              </div>
              {!connected && (
                <p style={{ textAlign: 'center', color: '#ff3366', marginTop: '10px' }}>
                  {t('connect_slot')}
                </p>
              )}
            </div>

            {/* Kart Birleştirme Merkezi */}
            <div>
              <h3 style={{ color: '#ffaa00', marginBottom: '12px' }}>{t('merge')}</h3>
              {inventory.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#8b949e' }}>{t('no_cards')}</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
                  {inventory.map((gpu, index) => {
                    const isSelected = selectedCards.includes(index);
                    const isMaxTier = gpu.tier === 'PLATINUM';

                    return (
                      <div
                        key={index}
                        style={{
                          background: '#161b22',
                          padding: '10px',
                          borderRadius: '8px',
                          borderLeft: `3px solid ${gpu.color}`,
                          border: isSelected ? '3px solid #00ffaa' : '1px solid #444',
                          position: 'relative',
                          cursor: isMaxTier ? 'not-allowed' : 'pointer',
                          opacity: isMaxTier ? 0.7 : 1,
                          boxShadow: isSelected ? '0 0 20px #00ffaa80' : 'none',
                          transition: 'all 0.2s'
                        }}
                        onClick={() => !isMaxTier && toggleCardSelection(index)}
                      >
                        <div style={{ fontSize: '10px', color: gpu.color, fontWeight: 'bold' }}>{gpu.tier}</div>
                        <div style={{ fontSize: '12px', fontWeight: 'bold', margin: '4px 0' }}>{gpu.name}</div>
                        <img src={gpu.img} alt={gpu.name} style={{ width: '100%', height: '80px', objectFit: 'contain', borderRadius: '6px' }} />
                        <div style={{ color: '#56d364', fontSize: '12px', marginTop: '4px' }}>
                          +{gpu.boost} GH/s ({t('level')} {gpu.level || 1})
                        </div>

                        {/* GEÇİCİ KART SİLME BUTONU */}
                        <button disabled={true}
                          onClick={(e) => {
                            e.stopPropagation(); // Kart seçilmesini engelle
                            if (window.confirm("Bu kartı silmek istiyor musun?")) {
                              const newInventory = inventory.filter((_, i) => i !== index);
                              setInventory(newInventory);
                              setHashrate(prev => prev - gpu.boost);
                              setToastMessage("Kart silindi!");
                              setTimeout(() => setToastMessage(''), 3000);
                            }
                          }}
                          style={{
                            background: '#ff3366',
                            color: '#fff',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            marginTop: '8px',
                            fontSize: '11px',
                            cursor: 'pointer',
                            width: '100%'
                          }}
                        >
                          Kartı Sil
                        </button>

                        {isMaxTier && (
                          <div style={{ marginTop: '8px', fontSize: '11px', color: '#ffaa00' }}>{t('max_tier')}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedCards.length === 2 && (
                <button 
                  onClick={fuseCards}
                  style={{
                    marginTop: '20px',
                    background: '#ffaa00',
                    color: '#000',
                    padding: '12px 30px',
                    borderRadius: '10px',
                    fontWeight: 'bold',
                    fontSize: '15px',
                    width: '100%',
                    cursor: 'pointer'
                  }}
                >
                  {t('merge')} (10 BIG)
                </button>
              )}

              {selectedCards.length > 2 && (
                <p style={{ textAlign: 'center', color: '#ff3366', marginTop: '20px' }}>
                  {t('select_two')}
                </p>
              )}
            </div>
          </div>
        )}

        {currentScreen === 'market' && (
          <div style={{ ...cardStyle('#58a6ff'), textAlign: 'center', minHeight: '600px' }}>
            {!isOpening && !multiDrop && (
              <div style={{ padding: '80px 20px' }}>
                <img src="https://media.giphy.com/media/DJeE2LLTwqIfzF4Dpx/giphy.gif" alt="Mystery Pack" style={{ width: '360px', maxWidth: '85%', height: 'auto', borderRadius: '24px', boxShadow: '0 0 80px #58a6ff' }} />
                <h2 style={{ fontSize: '34px', margin: '50px 0 40px 0' }}>{t('packs')}</h2>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '30px', flexWrap: 'wrap' }}>
                  <button onClick={() => openPacks(1)} style={packBtn('#21262d')}>x1 (1 BIG)</button>
                  <button onClick={() => openPacks(5)} style={packBtn('#238636')}>x5 (5 BIG)</button>
                  <button onClick={() => openPacks(10)} style={packBtn('#8957e5')}>x10 (10 BIG)</button>
                </div>
              </div>
            )}
            {isOpening && (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
                <img src="https://media.giphy.com/media/DJeE2LLTwqIfzF4Dpx/giphy.gif" alt="Opening Pack" style={{ width: '500px', maxWidth: '90%', height: 'auto', borderRadius: '28px', boxShadow: '0 0 120px #a855f7' }} />
                <h2 style={{ fontSize: '42px', marginTop: '40px', color: '#fbbf24' }}>{t('unbox')}</h2>
              </div>
            )}
            {multiDrop && !isOpening && (
              <div style={{ padding: '40px 20px' }}>
                <h2 style={{ marginBottom: '32px', color: '#fbbf24' }}>{t('legendary_pulls')}</h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '24px', maxWidth: '1000px', margin: '0 auto' }}>
                  {multiDrop.map((gpu, i) => (
                    <div key={i} style={{ background: 'linear-gradient(135deg, #161b22, #0d1117)', border: `3px solid ${gpu.color}`, borderRadius: '16px', padding: '20px', width: '240px' }}>
                      <img src={gpu.img} alt={gpu.name} style={{ width: '100%', height: '140px', objectFit: 'contain', marginBottom: '16px', borderRadius: '10px' }} />
                      <div style={{ fontSize: '12px', color: gpu.color, fontWeight: 'bold' }}>{gpu.tier}</div>
                      <div style={{ fontWeight: 'bold', fontSize: '16px', margin: '8px 0' }}>{gpu.name}</div>
                      <div style={{ fontSize: '15px', color: '#56d364' }}>+{gpu.boost} GH/s</div>
                    </div>
                  ))}
                </div>
                <button onClick={() => setMultiDrop(null)} style={{ ...packBtn('#238636'), marginTop: '50px' }}>
                  {t('install_cards')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Toast Bildirim */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'rgba(0, 0, 0, 0.85)',
          color: '#fff',
          padding: '14px 28px',
          borderRadius: '12px',
          boxShadow: '0 0 20px rgba(0, 0, 0, 0.8)',
          fontSize: '14px',
          fontWeight: 'bold',
          zIndex: 1000,
          pointerEvents: 'none',
          whiteSpace: 'pre-line',
          textAlign: 'center',
          maxWidth: '80%',
        }}>
          {toastMessage}
        </div>
      )}

      {/* Onay Kutusu (Level Up) */}
      {confirmLevelUp && (
        <div style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'rgba(0, 0, 0, 0.9)',
          color: '#fff',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 0 30px rgba(0, 0, 0, 0.8)',
          zIndex: 2000,
          textAlign: 'center',
          minWidth: '300px',
        }}>
          <h3 style={{ marginBottom: '16px' }}>{t('level_up')}</h3>
          <p style={{ marginBottom: '20px' }}>
            {t('level_up_confirm', { level: confirmLevelUp.nextLevel, cost: confirmLevelUp.cost })}<br/>
            {t('boost_gain', { boost: ((levelBoostMultipliers[confirmLevelUp.nextLevel] - 1) * 100).toFixed(0) })}
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <button
              onClick={confirmLevelUpAction}
              style={{
                background: '#00cc66',
                color: '#000',
                padding: '10px 24px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              {t('confirm')}
            </button>
            <button
              onClick={() => setConfirmLevelUp(null)}
              style={{
                background: '#444',
                color: '#fff',
                padding: '10px 24px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      )}

      {/* Onay Kutusu (Tamir) */}
      {confirmRepair !== null && (
        <div style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'rgba(0, 0, 0, 0.9)',
          color: '#fff',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 0 30px rgba(0, 0, 0, 0.8)',
          zIndex: 2000,
          textAlign: 'center',
          minWidth: '300px',
        }}>
          <h3>Kartı Tamir Et</h3>
          <p>
            Kartı 10 BIG karşılığında tamir etmek istiyor musun?<br/>
            (Enerji %100 olur)
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <button
              onClick={confirmRepairAction}
              style={{
                background: '#00cc66',
                color: '#000',
                padding: '10px 24px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              Evet, Tamir Et
            </button>
            <button
              onClick={() => setConfirmRepair(null)}
              style={{
                background: '#444',
                color: '#fff',
                padding: '10px 24px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              İptal
            </button>
          </div>
        </div>
      )}

      {/* Havai Fişek Kutlaması */}
      {fuseCelebration && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 1500,
          background: 'rgba(0, 0, 0, 0.1)',
        }}>
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            fontSize: '50px',
            color: '#ffaa00',
            animation: 'celebrate 3s ease-out forwards',
          }}>
            🎉🎆 {t('merge_success')}
          </div>
        </div>
      )}
    </div>
  );
}