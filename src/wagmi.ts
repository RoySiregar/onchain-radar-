import { http, createConfig, type CreateConnectorFn } from 'wagmi';
import { base, arbitrum, optimism, baseSepolia, mainnet } from 'wagmi/chains';
import { injected, walletConnect } from 'wagmi/connectors';

const projectId = process.env.NEXT_PUBLIC_WC_PROJECT_ID;

// Injected wallets always; WalletConnect only on the client and only with a project id.
// This keeps SSR prerender from trying to fetch Reown remote config.
const connectors: CreateConnectorFn[] = [injected()];
if (typeof window !== 'undefined' && projectId) {
  connectors.push(walletConnect({ projectId, showQrModal: true }));
}

export const config = createConfig({
  chains: [base, arbitrum, optimism, baseSepolia, mainnet],
  connectors,
  transports: {
    [base.id]: http(),
    [arbitrum.id]: http(),
    [optimism.id]: http(),
    [baseSepolia.id]: http(),
    // Mainnet is included only so ENS (name/avatar/address) can be resolved.
    [mainnet.id]: http(),
  },
  ssr: true,
});
