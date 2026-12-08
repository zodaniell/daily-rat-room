import { TRIVIA_BANK } from '../trivia-bank.js';
import { choiceKind } from './choice-kinds.js';

export const trivia = choiceKind({ id: 'trivia', bank: TRIVIA_BANK, icon: '❓', name: 'trivia lock' });
