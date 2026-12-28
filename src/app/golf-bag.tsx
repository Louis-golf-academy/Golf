import { ScrollView } from 'react-native';
import { BagEditor } from '../components/sim/BagEditor';
import { useGame } from '../sim/SimProvider';

export default function GolfBag() {
  const { bag, level, unit, setLevel, patch } = useGame();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, width: '100%', maxWidth: 640, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <BagEditor bag={bag} level={level} unit={unit} onLevel={setLevel} onUnit={(u) => patch({ unit: u })} onBag={(b) => patch({ bag: b })} />
    </ScrollView>
  );
}
