import { addDict, setContentTexts } from './core.ts';
import lessons from '../content/en.json';
import ui from './en.json';

addDict('en', ui as Record<string, string>);
setContentTexts('en', lessons as Record<string, string>);
