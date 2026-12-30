import { ScrollView } from 'react-native';
import { BagEditor } from '../components/sim/BagEditor';
import { useProgress } from '../lib/progress';
import { useGame } from '../sim/SimProvider';
import { useLang } from '../i18n/useLang';

export default function GolfBag() {
  useLang();
  const { bag, level, unit, setLevel, patch } = useGame();
  const { profile, setProfile } = useProgress();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, width: '100%', maxWidth: 640, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <BagEditor bag={bag} level={level} unit={unit} onLevel={(l) => {
          setLevel(l);
          if (profile) setProfile({ ...profile, level: l });
        }} onUnit={(u) => patch({ unit: u })} onBag={(b) => patch({ bag: b })} />
    </ScrollView>
  );
}
