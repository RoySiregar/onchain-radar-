'use client';

import * as React from 'react';
import {
  useAccount,
  useBalance,
  useTransactionCount,
  useBlockNumber,
  useConnect,
  useConnectors,
  useDisconnect,
  useSwitchChain,
  useEnsName,
  useEnsAvatar,
  useEnsAddress,
  useReadContracts,
  useGasPrice,
} from 'wagmi';
import { formatUnits, formatGwei, isAddress, erc20Abi, type Address } from 'viem';
import { base, arbitrum, optimism, baseSepolia, mainnet } from 'wagmi/chains';

const SUPPORTED_CHAINS = [base, arbitrum, optimism, baseSepolia];

const SAMPLE_RADAR_ADDRESSES: { label: string; address: Address }[] = [
  {
    label: 'Vitalik.eth',
    address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
  },
  {
    label: 'Base Bridge',
    address: '0x49048044D57e1C92A77f79988d21Fa8fAF74E97e',
  },
];

type TrackedToken = { symbol: string; address: Address; decimals: number };

// Curated, well-known token contracts per chain (read via multicall).
const TRACKED_TOKENS: Record<number, TrackedToken[]> = {
  [base.id]: [
    { symbol: 'USDC', address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6 },
    { symbol: 'WETH', address: '0x4200000000000000000000000000000000000006', decimals: 18 },
    { symbol: 'DAI', address: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb', decimals: 18 },
  ],
  [arbitrum.id]: [
    { symbol: 'USDC', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6 },
    { symbol: 'USDT', address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6 },
    { symbol: 'WETH', address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18 },
    { symbol: 'DAI', address: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', decimals: 18 },
  ],
  [optimism.id]: [
    { symbol: 'USDC', address: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', decimals: 6 },
    { symbol: 'USDT', address: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', decimals: 6 },
    { symbol: 'WETH', address: '0x4200000000000000000000000000000000000006', decimals: 18 },
    { symbol: 'DAI', address: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', decimals: 18 },
  ],
  [baseSepolia.id]: [
    { symbol: 'USDC', address: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', decimals: 6 },
    { symbol: 'WETH', address: '0x4200000000000000000000000000000000000006', decimals: 18 },
  ],
};

function shortAddress(addr?: string) {
  if (!addr) return '';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function Home() {
  const [isWalletModalOpen, setIsWalletModalOpen] = React.useState(false);
  const [activeConnectorUid, setActiveConnectorUid] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [radarInput, setRadarInput] = React.useState('');
  const modalRef = React.useRef<HTMLDivElement>(null);

  const { address, isConnected, chain } = useAccount();
  const { connect, isPending: isConnecting, error: connectError, reset: resetConnectError } =
    useConnect();
  const connectors = useConnectors();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitchingChain } = useSwitchChain();

  // ENS input (e.g. vitalik.eth) resolved on Ethereum mainnet.
  const ensCandidate = React.useMemo(() => {
    const trimmed = radarInput.trim();
    return trimmed.toLowerCase().endsWith('.eth') ? trimmed : undefined;
  }, [radarInput]);

  const { data: ensResolved } = useEnsAddress({
    name: ensCandidate,
    chainId: mainnet.id,
    query: { enabled: Boolean(ensCandidate) },
  });

  // Target address: valid 0x input > resolved ENS > connected wallet.
  const targetAddress: Address | undefined = React.useMemo(() => {
    const trimmed = radarInput.trim();
    if (trimmed && isAddress(trimmed)) return trimmed as Address;
    if (ensResolved) return ensResolved;
    return address;
  }, [radarInput, ensResolved, address]);

  const { data: ensName } = useEnsName({
    address: targetAddress,
    chainId: mainnet.id,
    query: { enabled: Boolean(targetAddress) },
  });

  const { data: ensAvatar } = useEnsAvatar({
    name: ensName ?? undefined,
    chainId: mainnet.id,
    query: { enabled: Boolean(ensName) },
  });

  // If the wallet is on an unsupported chain, fall back to Base for telemetry.
  const connectedChainId = chain?.id;
  const activeChainId = SUPPORTED_CHAINS.some((c) => c.id === connectedChainId)
    ? (connectedChainId as number)
    : base.id;
  const activeChainObj =
    SUPPORTED_CHAINS.find((c) => c.id === activeChainId) ?? base;
  const isTestnet = Boolean(activeChainObj.testnet);

  const {
    data: balanceData,
    isLoading: isBalanceLoading,
    isError: isBalanceError,
    refetch: refetchBalance,
  } = useBalance({
    address: targetAddress,
    chainId: activeChainId,
    query: { enabled: Boolean(targetAddress) },
  });

  const {
    data: txCount,
    isLoading: isTxLoading,
    isError: isTxError,
    refetch: refetchTxCount,
  } = useTransactionCount({
    address: targetAddress,
    chainId: activeChainId,
    query: { enabled: Boolean(targetAddress) },
  });

  const { data: blockNumber } = useBlockNumber({
    chainId: activeChainId,
    watch: true,
    query: { enabled: Boolean(targetAddress) },
  });

  const { data: gasPrice } = useGasPrice({ chainId: activeChainId });

  // ERC-20 balances via a single multicall (per selected chain).
  const trackedTokens = React.useMemo(
    () => TRACKED_TOKENS[activeChainId] ?? [],
    [activeChainId]
  );
  const tokenContracts = React.useMemo(
    () =>
      targetAddress
        ? trackedTokens.map((t) => ({
            address: t.address,
            abi: erc20Abi,
            functionName: 'balanceOf' as const,
            args: [targetAddress] as const,
          }))
        : [],
    [targetAddress, trackedTokens]
  );

  const { data: tokenResults, isLoading: isTokensLoading } = useReadContracts({
    contracts: tokenContracts,
    chainId: activeChainId,
    query: { enabled: tokenContracts.length > 0 },
  });

  const tokens = React.useMemo(() => {
    return trackedTokens
      .map((t, i) => {
        const res = tokenResults?.[i];
        const raw = res && res.status === 'success' ? (res.result as bigint) : undefined;
        return { ...t, raw };
      })
      .filter((t): t is TrackedToken & { raw: bigint } => t.raw !== undefined)
      .sort((a, b) => (b.raw > a.raw ? 1 : b.raw < a.raw ? -1 : 0));
  }, [trackedTokens, tokenResults]);

  const handleOpenModal = () => {
    resetConnectError();
    setActiveConnectorUid(null);
    setIsWalletModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsWalletModalOpen(false);
    setActiveConnectorUid(null);
  };

  const handleCopy = async (val?: string) => {
    if (!val) return;
    await navigator.clipboard.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleRefreshAll = () => {
    refetchBalance();
    refetchTxCount();
  };

  // Modal accessibility: Escape to close, move focus in, restore focus on close.
  React.useEffect(() => {
    if (!isWalletModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsWalletModalOpen(false);
        setActiveConnectorUid(null);
      }
    };
    document.addEventListener('keydown', onKey);
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      modalRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }, 0);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
      previouslyFocused?.focus?.();
    };
  }, [isWalletModalOpen]);

  const formattedBalance = React.useMemo(() => {
    if (!balanceData) return '0.0000';
    const numeric = Number(formatUnits(balanceData.value, balanceData.decimals));
    return numeric.toLocaleString('en-US', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
  }, [balanceData]);

  const inputHasError =
    radarInput.trim().length > 0 &&
    !isAddress(radarInput.trim()) &&
    !radarInput.trim().toLowerCase().endsWith('.eth');

  return (
    <div className="relative min-h-screen bg-[#07090d] text-zinc-100 flex flex-col justify-between overflow-x-hidden selection:bg-emerald-400/20 selection:text-emerald-200">
      {/* Subtle Grid & Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#18181b_1px,transparent_1px),linear-gradient(to_bottom,#18181b_1px,transparent_1px)] bg-[size:32px_32px] opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[280px] rounded-full bg-emerald-500/10 blur-[110px]"
      />

      <main className="relative z-10 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-7 pb-10 space-y-5">
        {/* Top Terminal Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl bg-zinc-950/85 backdrop-blur-md border border-zinc-800/90 px-5 py-4 shadow-[0_0_40px_-15px_rgba(16,185,129,0.2)]">
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-400/20 via-cyan-400/10 to-zinc-900 border border-emerald-400/30 flex items-center justify-center font-mono text-sm font-bold text-emerald-300 shadow-inner">
              0xR
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                  ONCHAIN RADAR
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live RPC
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border ${
                    isTestnet
                      ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                      : 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
                  }`}
                >
                  {isTestnet ? 'Testnet' : 'Mainnet'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Multi-chain EVM telemetry • Nonce &amp; native balance inspector
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-center">
            {!isConnected ? (
              <button
                type="button"
                onClick={handleOpenModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.99] text-zinc-950 font-semibold text-xs sm:text-sm transition shadow-[0_0_24px_-6px_rgba(52,211,153,0.75)] cursor-pointer"
              >
                <span>Connect Wallet</span>
                <span className="font-mono text-xs">-&gt;</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleCopy(address)}
                  title="Copy connected address"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 font-mono text-xs text-emerald-300 transition cursor-pointer"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>{shortAddress(address)}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-950 text-zinc-400 border border-zinc-800">
                    {copied ? 'COPIED' : 'COPY'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => disconnect()}
                  className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/40 border border-zinc-800 text-zinc-400 text-xs font-medium transition cursor-pointer"
                >
                  Disconnect
                </button>
              </>
            )}
          </div>
        </header>

        {/* Connection Error Alert */}
        {connectError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-4 rounded-xl bg-rose-950/50 border border-rose-500/40 px-4 py-3 text-xs text-rose-200"
          >
            <p className="leading-relaxed">
              {connectError.message.includes('Provider not found')
                ? 'Wallet provider tidak ditemukan. Aktifkan ekstensi Rabby atau MetaMask di browser lalu coba lagi.'
                : connectError.message.includes('User rejected')
                ? 'Koneksi dibatalkan di wallet Anda.'
                : connectError.message}
            </p>
            <button
              type="button"
              onClick={() => resetConnectError()}
              className="text-rose-300 hover:text-white font-mono text-[11px] uppercase shrink-0 cursor-pointer"
            >
              [Close]
            </button>
          </div>
        )}

        {/* Chain & Block Telemetry Strip */}
        <section className="rounded-2xl bg-zinc-950/85 backdrop-blur-md border border-zinc-800/90 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mr-1.5">
                Chain:
              </span>
              {SUPPORTED_CHAINS.map((c) => {
                const isSelected = activeChainId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={isSwitchingChain}
                    onClick={() => {
                      if (isConnected) {
                        switchChain({ chainId: c.id });
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-400/15 border-emerald-400/60 text-emerald-300 shadow-[0_0_16px_-6px_rgba(52,211,153,0.6)]'
                        : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-3 text-xs font-mono">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800">
                <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                <span className="text-zinc-400">BLOCK</span>
                <span className="text-cyan-300 font-semibold tabular-nums">
                  {blockNumber ? `#${blockNumber.toString()}` : 'SYNCING'}
                </span>
              </div>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800">
                <span className="text-zinc-400">GAS</span>
                <span className="text-emerald-300 font-semibold tabular-nums">
                  {gasPrice ? `${Number(formatGwei(gasPrice)).toFixed(2)} gwei` : '—'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleRefreshAll}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition cursor-pointer"
              >
                Sync
              </button>
            </div>
          </div>

          {/* Address Radar / Spy Input */}
          <div className="pt-3 border-t border-zinc-800/80 space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={radarInput}
                  onChange={(e) => setRadarInput(e.target.value)}
                  placeholder={
                    address
                      ? `Inspecting connected ${shortAddress(address)} — paste a 0x address or ENS name...`
                      : 'Paste an EVM address (0x...) or ENS name (vitalik.eth) to inspect telemetry...'
                  }
                  className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 focus:border-emerald-400/60 focus:outline-none px-3.5 py-2.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 transition"
                />
              </div>
              {radarInput && (
                <button
                  type="button"
                  onClick={() => setRadarInput('')}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-zinc-500 font-mono">Quick targets:</span>
                {SAMPLE_RADAR_ADDRESSES.map((item) => (
                  <button
                    key={item.address}
                    type="button"
                    onClick={() => setRadarInput(item.address)}
                    className="px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800/90 text-zinc-300 font-mono transition cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {inputHasError && (
                <span className="text-rose-400 font-mono">
                  Invalid EVM address format (expected 0x + 40 hex chars)
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Telemetry Cards or Idle Prompt */}
        {!targetAddress ? (
          <section className="rounded-2xl bg-zinc-950/75 border border-dashed border-zinc-800 px-6 py-12 text-center space-y-3">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400/80">
              [ AWAITING TARGET ADDRESS ]
            </p>
            <h2 className="text-base sm:text-lg font-semibold text-white">
              Connect Wallet atau Masukkan Address Target
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-lg mx-auto">
              Hubungkan Rabby, MetaMask, atau WalletConnect—atau gunakan kolom{' '}
              <span className="font-mono text-zinc-200">Quick targets</span> di atas untuk langsung
              melihat metrik *on-chain*.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleOpenModal}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-medium text-white transition cursor-pointer"
              >
                Select Wallet
              </button>
            </div>
          </section>
        ) : (
          <section className="space-y-4">
            {/* Active Target Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 text-xs font-mono">
              <div className="flex items-center gap-2 overflow-hidden">
                {ensAvatar && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ensAvatar}
                    alt="ENS avatar"
                    className="h-5 w-5 rounded-full object-cover border border-zinc-700"
                  />
                )}
                <span className="text-zinc-500">TARGET:</span>
                <span className="text-emerald-300 truncate">{ensName ?? targetAddress}</span>
                {ensName && (
                  <span className="text-zinc-500 truncate">{shortAddress(targetAddress)}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-zinc-400">
                  CHAIN: <strong className="text-white">{activeChainObj.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(targetAddress)}
                  className="text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            {/* 2 Main Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="group rounded-2xl bg-zinc-950/85 hover:border-emerald-500/30 border border-zinc-800/90 p-6 space-y-3 transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                    Native Asset Balance
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-cyan-300">
                    {balanceData?.symbol ?? activeChainObj.nativeCurrency.symbol}
                  </span>
                </div>

                <div className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums">
                  {isBalanceLoading ? (
                    <span className="text-sm font-normal text-zinc-500">Fetching balance...</span>
                  ) : isBalanceError ? (
                    <span className="text-sm font-normal text-rose-300">RPC unavailable</span>
                  ) : (
                    <>
                      {formattedBalance}{' '}
                      <span className="text-sm font-normal text-zinc-400">
                        {balanceData?.symbol ?? activeChainObj.nativeCurrency.symbol}
                      </span>
                    </>
                  )}
                </div>

                <p className="text-xs text-zinc-500">
                  Saldo native coin pada {activeChainObj.name} (Chain ID {activeChainObj.id}).
                </p>
                {isBalanceError && (
                  <p className="text-xs text-rose-400">Gagal memuat dari RPC. Coba tombol Sync.</p>
                )}
              </div>

              <div className="group rounded-2xl bg-zinc-950/85 hover:border-cyan-500/30 border border-zinc-800/90 p-6 space-y-3 transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                    Outgoing Tx Count
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-emerald-400">
                    NONCE
                  </span>
                </div>

                <div className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums">
                  {isTxLoading ? (
                    <span className="text-sm font-normal text-zinc-500">Fetching nonce...</span>
                  ) : isTxError ? (
                    <span className="text-sm font-normal text-rose-300">RPC unavailable</span>
                  ) : (
                    <>
                      {(txCount ?? 0).toLocaleString('en-US')}{' '}
                      <span className="text-sm font-normal text-zinc-400">txs</span>
                    </>
                  )}
                </div>

                <p className="text-xs text-zinc-500">
                  Akumulasi transaksi keluar terkirim dari address pada jaringan ini.
                </p>
                {isTxError && (
                  <p className="text-xs text-rose-400">Gagal memuat dari RPC. Coba tombol Sync.</p>
                )}
              </div>
            </div>

            {/* Tracked Token Balances (ERC-20, via multicall) */}
            <div className="rounded-2xl bg-zinc-950/85 border border-zinc-800/90 p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                  Tracked Token Balances
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-500">
                  {trackedTokens.length} tokens · {activeChainObj.name}
                </span>
              </div>

              {isTokensLoading ? (
                <p className="text-xs font-mono text-zinc-500">Reading ERC-20 balances…</p>
              ) : tokens.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No tracked token balances for this address on {activeChainObj.name}.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tokens.map((t) => {
                    const isZero = t.raw === BigInt(0);
                    const formatted = Number(formatUnits(t.raw, t.decimals));
                    const display = isZero
                      ? '0'
                      : formatted.toLocaleString('en-US', {
                          maximumFractionDigits: formatted < 1 ? 6 : 4,
                        });
                    return (
                      <div
                        key={`${t.symbol}-${t.address}`}
                        className="flex items-center justify-between rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2"
                      >
                        <span className="text-sm font-semibold text-white">{t.symbol}</span>
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            isZero ? 'text-zinc-500' : 'text-emerald-300'
                          }`}
                        >
                          {display}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="text-[11px] text-zinc-500">
                Tracked set only (USDC / USDT / WETH / DAI where available). Read via multicall.
              </p>
            </div>
          </section>
        )}
      </main>

      <footer className="relative z-10 max-w-4xl w-full mx-auto px-4 sm:px-6 pb-6 pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 border-t border-zinc-900">
        <span>ONCHAIN RADAR • WEB3 PROOF OF WORK</span>
        <span>NEXT.JS • TYPESCRIPT • WAGMI • VIEM</span>
      </footer>

      {/* Wallet Selection Modal */}
      {isWalletModalOpen && !isConnected && (
        <div
          onClick={handleCloseModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <h2 id="wallet-modal-title" className="text-base font-bold text-white">Select Wallet</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Pilih wallet yang tersedia di browser atau via WalletConnect.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close dialog"
                className="px-2.5 py-1 rounded-lg font-mono text-xs text-zinc-400 hover:text-white hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition cursor-pointer"
              >
                ESC
              </button>
            </div>

            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-0.5">
              {connectors.map((connector) => {
                const isThisConnecting = isConnecting && activeConnectorUid === connector.uid;
                const isWC =
                  connector.id === 'walletConnect' ||
                  connector.name.toLowerCase().includes('walletconnect');

                return (
                  <button
                    key={connector.uid}
                    type="button"
                    disabled={isConnecting}
                    onClick={() => {
                      resetConnectError();
                      setActiveConnectorUid(connector.uid);
                      connect(
                        { connector },
                        {
                          onSuccess: () => {
                            setActiveConnectorUid(null);
                            setIsWalletModalOpen(false);
                          },
                          onError: () => {
                            setActiveConnectorUid(null);
                          },
                        }
                      );
                    }}
                    className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800/90 disabled:opacity-60 border border-zinc-800 hover:border-emerald-500/40 text-left transition cursor-pointer"
                  >
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-white">{connector.name}</div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        {isWC ? 'WalletConnect • QR / Mobile' : 'Browser Extension • Injected'}
                      </div>
                    </div>

                    <span className="text-xs font-mono font-semibold text-emerald-400">
                      {isThisConnecting ? 'Connecting...' : 'Connect ->'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}