import {
  Wifi,
  BookOpen,
  Droplets,
  Zap,
  Bath,
  ShieldCheck,
  Wind,
  DoorOpen,
  Lock,
  Utensils,
  Shirt,
  Bike,
  Sparkles
} from 'lucide-react';

/**
 * Standard amenity presets tailored for student & exam short-stay rooms.
 */
export const PREDEFINED_AMENITIES = [
  { id: 'wifi', label: 'High-Speed Wi-Fi', icon: Wifi, essential: true },
  { id: 'study_desk', label: 'Study Desk & Chair', icon: BookOpen, essential: true },
  { id: 'ro_water', label: 'RO Drinking Water', icon: Droplets, essential: true },
  { id: 'power_backup', label: '24/7 Power Backup', icon: Zap, essential: true },
  { id: 'geyser', label: 'Hot Water Geyser', icon: Bath, essential: true },
  { id: 'cctv', label: 'CCTV & Security', icon: ShieldCheck, essential: true },
  { id: 'ac', label: 'Air Conditioning (AC)', icon: Wind, essential: false },
  { id: 'attached_bath', label: 'Attached Bathroom', icon: DoorOpen, essential: false },
  { id: 'locker', label: 'Wardrobe / Locker', icon: Lock, essential: false },
  { id: 'meals', label: 'Meals / Tiffin Service', icon: Utensils, essential: false },
  { id: 'laundry', label: 'Laundry Facility', icon: Shirt, essential: false },
  { id: 'parking', label: 'Two-Wheeler Parking', icon: Bike, essential: false }
];

const KEYWORD_ICON_RULES = [
  { keywords: ['wifi', 'wi-fi', 'internet', 'fiber'], icon: Wifi },
  { keywords: ['study', 'desk', 'table', 'lamp', 'library'], icon: BookOpen },
  { keywords: ['water', 'ro ', 'purified'], icon: Droplets },
  { keywords: ['power', 'backup', 'inverter', 'generator', 'charging'], icon: Zap },
  { keywords: ['geyser', 'hot water', 'shower'], icon: Bath },
  { keywords: ['cctv', 'security', 'biometric', 'guard', 'warden'], icon: ShieldCheck },
  { keywords: ['ac', 'air conditioning', 'cooler', 'fan'], icon: Wind },
  { keywords: ['bathroom', 'washroom', 'attached'], icon: DoorOpen },
  { keywords: ['locker', 'wardrobe', 'cupboard', 'almirah'], icon: Lock },
  { keywords: ['meal', 'tiffin', 'mess', 'food', 'breakfast', 'tea'], icon: Utensils },
  { keywords: ['laundry', 'washing'], icon: Shirt },
  { keywords: ['parking', 'bike', 'cycle'], icon: Bike }
];

/**
 * Resolve icon component and normalized display metadata for any amenity label.
 */
export function getAmenityMeta(label) {
  const clean = typeof label === 'string' ? label.trim() : '';
  const lower = clean.toLowerCase();

  const exact = PREDEFINED_AMENITIES.find((a) => a.label.toLowerCase() === lower);
  if (exact) {
    return { label: exact.label, Icon: exact.icon };
  }

  const matchedRule = KEYWORD_ICON_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );

  return {
    label: clean,
    Icon: matchedRule ? matchedRule.icon : Sparkles
  };
}
