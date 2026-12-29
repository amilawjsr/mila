import type { Supermarket, SupermarketId } from '../types/market';

export const SUPERMARKETS: Supermarket[] = [
  {
    id: 'keells',
    name: 'Keells',
    shortName: 'Keells',
    logoPath: './logos/keells.png',
    brandColor: '#39B54A',
    priceTier: 0.99,
    deliveryAvailable: true,
    hoursLabel: '8 AM to 10 PM',
  },
  {
    id: 'cargills',
    name: 'Cargills Food City',
    shortName: 'Cargills',
    logoPath: './logos/cargills-foodcity.webp',
    brandColor: '#D91E24',
    priceTier: 0.98,
    deliveryAvailable: true,
    hoursLabel: '8 AM to 10 PM',
  },
  {
    id: 'sathosa',
    name: 'Lanka Sathosa',
    shortName: 'Sathosa',
    logoPath: './logos/sathosa.png',
    brandColor: '#DC2626',
    priceTier: 0.89,
    deliveryAvailable: false,
    hoursLabel: '8:30 AM to 7:30 PM',
  },
  {
    id: 'spar',
    name: 'SPAR',
    shortName: 'SPAR',
    logoPath: './logos/spar.svg',
    brandColor: '#157946',
    priceTier: 1.03,
    deliveryAvailable: true,
    hoursLabel: '8 AM to 10 PM',
  },
  {
    id: 'glomark',
    name: 'Glomark',
    shortName: 'Glomark',
    logoPath: './logos/glomark.png',
    brandColor: '#1E3A5F',
    priceTier: 1.06,
    deliveryAvailable: true,
    hoursLabel: '8 AM to 10 PM',
  },
  {
    id: 'laugfs',
    name: 'LAUGFS Super',
    shortName: 'LAUGFS',
    logoPath: './logos/laugfs-super.png',
    brandColor: '#1D4ED8',
    priceTier: 1.02,
    deliveryAvailable: true,
    hoursLabel: 'Open 24 Hours',
  },
  {
    id: 'arpico',
    name: 'Arpico Supercentre',
    shortName: 'Arpico',
    logoPath: './logos/arpico.webp',
    brandColor: '#0047AB',
    priceTier: 1.0,
    deliveryAvailable: true,
    hoursLabel: '8:30 AM to 9:30 PM',
  },
];

export const SUPERMARKET_MAP: Record<SupermarketId, Supermarket> = SUPERMARKETS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<SupermarketId, Supermarket>
);
