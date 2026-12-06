import type { IoniconsIconName } from '@react-native-vector-icons/ionicons';
import type { Area } from '@lawable/shared';

// The four legal-area cards on Home. IDs come from shared/src/domain.ts.
// Titles and descriptions follow the Stitch design, with one change: the
// design's act names and "law" links (e.g. under each card) were placeholders,
// not verified law, so they are left out (ARCHITECTURE §10).
export type AreaCard = {
  id: Area;
  title: string;
  description: string;
  icon: IoniconsIconName;
  available: boolean; // false → shows "Coming soon" and can't be selected
};

export const AREA_CARDS: AreaCard[] = [
  {
    id: 'worker',
    title: 'Worker Issues',
    description: 'Daily wage, factory work, safety & unpaid wages',
    icon: 'construct',
    available: true,
  },
  {
    id: 'land',
    title: 'Land Issues',
    description: 'Boundary disputes, patta, encroachment & tenancy',
    icon: 'map',
    // No land law has been ingested yet, so this area can't answer anything.
    available: false,
  },
  {
    id: 'women_at_work',
    title: 'Women at Work',
    // The design named a specific act here; we describe the topic instead.
    description: 'Sexual harassment at work, workplace safety & maternity rights',
    icon: 'people',
    available: true,
  },
  {
    id: 'corporate',
    title: 'Corporate Employee',
    description: 'Salary, notice period, PF, gratuity & termination',
    icon: 'briefcase',
    available: true,
  },
];

// Short label for an area, e.g. for the Answer screen.
export function areaTitle(id: Area): string {
  return AREA_CARDS.find((card) => card.id === id)?.title ?? id;
}
