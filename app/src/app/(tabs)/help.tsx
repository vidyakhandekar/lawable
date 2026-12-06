import { ComingSoon } from '@/components/ComingSoon';

// Help: will hold emergency help and legal-aid contacts, but only once those
// contacts are verified from official sources (decision 0015, shortcut 4).
export default function HelpScreen() {
  return (
    <ComingSoon
      icon="help-buoy-outline"
      title="Help"
      description="Help and free legal-aid contacts will appear here once we have checked them against official sources."
    />
  );
}
