export const PLACE_TYPE_META = {
  exam_center: {
    label: 'Exam Center',
    badgeBg: '#fee2e2',
    badgeColor: '#b91c1c',
    pinColor: '#ef4444',
    emoji: '🎯'
  },
  college: {
    label: 'College / School',
    badgeBg: '#f3e8ff',
    badgeColor: '#7e22ce',
    pinColor: '#8b5cf6',
    emoji: '🎓'
  },
  railway: {
    label: 'Railway / Transit',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    pinColor: '#f59e0b',
    emoji: '🚆'
  },
  airport: {
    label: 'Airport',
    badgeBg: '#cffafe',
    badgeColor: '#0e7490',
    pinColor: '#06b6d4',
    emoji: '✈️'
  },
  attraction: {
    label: 'Landmark',
    badgeBg: '#dcfce7',
    badgeColor: '#15803d',
    pinColor: '#10b981',
    emoji: '📍'
  }
};

export const PLACE_FILTER_TABS = [
  { id: 'all', label: 'All Places', categoryKey: null },
  { id: 'exam_center', label: 'Exam Centers', categoryKey: 'exam_centers' },
  { id: 'college', label: 'Colleges & Schools', categoryKey: 'colleges' },
  { id: 'railway', label: 'Railway & Transit', categoryKey: 'railway' },
  { id: 'airport', label: 'Airports', categoryKey: 'airports' },
  { id: 'attraction', label: 'Landmarks', categoryKey: 'attractions' }
];

export function getPlaceTypeMeta(type) {
  return PLACE_TYPE_META[type] || PLACE_TYPE_META.attraction;
}
