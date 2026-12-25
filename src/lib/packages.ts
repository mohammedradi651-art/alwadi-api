export interface ApprovedPackage {
  id: number;
  label: string;
  officialName: string;
  officialPrice: number;
  apiPrice: number;
  discountPercent: number;
}

export const APPROVED_PACKAGES: ApprovedPackage[] = [
  {
    id: 1,
    label: "شهرين",
    officialName: "تجديد شهرين",
    officialPrice: 3000,
    apiPrice: 2850,
    discountPercent: 5,
  },
  {
    id: 3,
    label: "4 أشهر",
    officialName: "تجديد 4 أشهر",
    officialPrice: 6000,
    apiPrice: 5700,
    discountPercent: 5,
  },
  {
    id: 7,
    label: "6 أشهر",
    officialName: "تجديد 6 أشهر",
    officialPrice: 9000,
    apiPrice: 8550,
    discountPercent: 5,
  },
  {
    id: 9,
    label: "سنة كاملة",
    officialName: "تجديد سنة كاملة",
    officialPrice: 15000,
    apiPrice: 14250,
    discountPercent: 5,
  },
];

export function getApprovedPackage(packageId: number): ApprovedPackage | null {
  return APPROVED_PACKAGES.find((p) => p.id === packageId) || null;
}
